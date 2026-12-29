<template>
  <section class="school-page" :class="{ embedded }">
    <header class="toolbar">
      <div>
        <h2>{{ all ? '全校班级' : '我的班级' }}</h2>
        <p v-if="isTeacherView" class="scope-description">
          {{ all ? '管理员视图 · 可管理全校班级，请核对任课教师和班级编号。' :
            isAdminRole ? '当前仅显示你创建的班级。' : '仅显示自己创建或授权有效的班级。代课前请先申请管理权限。' }}
        </p>
      </div>
      <div class="actions">
        <el-button v-if="isAdminRole" :disabled="loading" @click="switchScope">{{ all ? '返回我的班级' : '查看全校班级' }}</el-button>
        <el-button :loading="loading" @click="load">刷新</el-button>
        <el-button v-if="isTeacherView" @click="grants = true">{{ isAdminRole ? '教师授权管理' : '申请管理班级' }}</el-button>
        <el-button v-if="isTeacherView" type="primary" @click="creating = true">创建班级</el-button>
        <el-button v-else type="primary" @click="openJoin">加入班级</el-button>
      </div>
    </header>
    <nav class="tabs" aria-label="班级状态">
      <button v-for="item in tabs" :key="item.key" :class="{ selected: tab === item.key }"
              :aria-pressed="tab === item.key" @click="tab = item.key; keyword = ''">
        {{ item.label }} <span>{{ item.count }}</span>
      </button>
      <el-input class="search" v-model="keyword" clearable placeholder="搜索班级、教师或学期" />
    </nav>

    <div v-if="failed" class="empty">班级加载失败，<button class="text-action" @click="load">重新加载</button></div>
    <div v-else-if="loading && !classes.length" class="empty">正在加载班级…</div>
    <div v-else-if="!filtered.length" class="empty">
      <strong>{{ keyword.trim() ? '未找到匹配的班级' : emptyText }}</strong>
      <span v-if="!keyword.trim() && tab === 'active'">
        {{ isTeacherView ? '创建班级后，复制邀请码发给学生。' : '使用任课教师提供的邀请码加入班级。' }}
      </span>
    </div>
    <div v-else class="class-grid">
      <article v-for="group in filtered" :key="group.id" class="group-card">
        <div class="toolbar">
          <span class="badge" :class="{ quiet: group.status === 'archived' }">{{ group.semester || '未设置学期' }}</span>
          <span v-if="group.membership_status === 'active'" class="muted">{{ group.is_manager ? managementName[group.management] || (group.is_owner ? '我创建的' : '授权管理') : roleName[group.role] }}</span>
          <span v-else class="badge pending">{{ stateName[group.membership_status] }}</span>
        </div>
        <h3>{{ group.name }}</h3>
        <div class="meta-row muted">
          <span v-if="isTeacherView">班级编号 {{ group.id }}</span>
          <span>教师 {{ group.teacher }}</span>
          <span v-if="group.member_count != null">{{ group.member_count }} 名学生</span>
          <span v-if="group.assistant_count">{{ group.assistant_count }} 名助教</span>
        </div>
        <footer class="toolbar">
          <template v-if="group.membership_status === 'active'">
            <span v-if="group.status === 'archived'" class="muted">已归档</span>
            <span v-else-if="group.pending_count" class="badge pending">{{ group.pending_count }} 人待审核</span>
            <span v-else-if="group.is_manager" class="muted">{{ group.join_method === 'approval' ? '入班需审核' : '邀请码入班' }}</span>
            <span v-else class="muted">{{ group.join_method === 'approval' ? '审核入班' : '邀请码入班' }}</span>
            <button class="text-action" @click="goClass(group.id)">{{ group.status === 'archived' ? '查看归档' : '进入班级' }} →</button>
          </template>
          <template v-else-if="group.membership_status === 'pending'">
            <span class="muted">等待教师或助教审核</span>
            <button class="text-action" :disabled="busy" @click="withdraw(group)">撤回申请</button>
          </template>
          <template v-else>
            <span class="muted">可使用邀请码重新申请</span>
            <button class="text-action" @click="openJoin">重新申请</button>
          </template>
        </footer>
      </article>
    </div>

    <ClassGrants v-if="grants" :admin="isAdminRole" @close="grants = false; load()" @changed="load" />
    <ClassForm v-if="creating" @close="creating = false" @saved="created" />
    <el-dialog v-model="joining" title="加入班级" width="min(420px, 92vw)" append-to-body :close-on-click-modal="false">
      <form class="join-form" @submit.prevent="join">
        <label>邀请码<el-input v-model="form.invite_code" placeholder="输入教师提供的邀请码" maxlength="16" /></label>
        <label>学号<el-input v-model="form.student_id" placeholder="选填，留空使用个人资料" maxlength="32" /></label>
        <label>真实姓名<el-input v-model="form.real_name" placeholder="选填，留空使用个人资料" maxlength="32" /></label>
        <div>
          <el-button :disabled="busy" @click="joining = false">取消</el-button>
          <button type="submit" class="class-submit" :disabled="busy || !form.invite_code.trim()">确认加入</button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>

<script>
import { mapGetters } from 'vuex'
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'
import './classroom.less'
import ClassGrants from './ClassGrants.vue'
import ClassForm from './ClassForm.vue'

function category (group) {
  if (group.status === 'archived') return 'archived'
  if (group.is_manager && !group.is_owner) return 'authorized'
  return group.membership_status === 'active' ? 'active' : 'applications'
}

export default {
  name: 'ClassList',
  components: { ClassForm, ClassGrants },
  props: { embedded: Boolean, initialAll: Boolean },
  emits: ['open-class'],
  data () {
    return {
      all: this.$store.getters.isAdminRole && (this.embedded ? this.initialAll : this.$route.query.scope === 'all'),
      managementName: { created: '我创建的', authorized: '授权管理', admin: '管理员' },
      request: 0, classes: [], loading: false, failed: false, busy: false,
      grants: false, creating: false, joining: false, tab: 'active', keyword: '',
      form: { invite_code: '', student_id: '', real_name: '' },
      roleName: { teacher: '任课教师', assistant: '助教', student: '学生' },
      stateName: { rejected: '未通过', pending: '待审核', removed: '已移出' }
    }
  },
  computed: {
    ...mapGetters(['isTeacher', 'isAdminRole']),
    isTeacherView () { return this.isTeacher || this.isAdminRole },
    tabs () {
      const tabs = [
        { key: 'active', label: this.isTeacherView && !this.all ? '我创建的班级' : '当前班级' },
        ...(this.isTeacher && !this.isAdminRole ? [{ key: 'authorized', label: '授权管理' }] : []),
        { key: 'applications', label: '入班申请' },
        { key: 'archived', label: '已归档' }
      ]
      return tabs.map(tab => ({ ...tab, count: this.classes.filter(c => category(c) === tab.key).length }))
        .filter(tab => tab.key !== 'applications' || !this.isTeacherView || tab.count)
    },
    filtered () {
      const query = this.keyword.trim().toLowerCase()
      return this.classes.filter(c => category(c) === this.tab &&
        [c.name, c.teacher, c.semester].some(v => (v || '').toLowerCase().includes(query)))
    },
    emptyText () {
      return { active: this.isTeacherView && !this.all ? '暂无自建班级' : '暂无班级', authorized: '暂无授权管理的班级', applications: '暂无入班申请', archived: '暂无归档班级' }[this.tab]
    }
  },
  mounted () { this.load(true) },
  methods: {
    switchScope () {
      this.all = !this.all
      this.tab = 'active'
      this.keyword = ''
      this.classes = []
      this.load()
    },
    async load (initial = false) {
      const id = ++this.request
      this.loading = true
      this.failed = false
      try {
        const res = await api.getMyClasses(this.all ? 'all' : 'mine')
        if (id !== this.request) return
        this.classes = res.data.data
        if (this.tab === 'active' && this.isTeacher && !this.classes.some(c => category(c) === 'active') &&
          this.classes.some(c => category(c) === 'authorized')) this.tab = 'authorized'
        if (initial === true && !this.isAdminRole && !this.embedded && this.$route.name === 'class-list' && !this.$route.query.list) {
          const active = this.classes.filter(c => ['active', 'authorized'].includes(category(c)))
          if (active.length === 1) this.$router.replace({ name: 'class-home', params: { classId: String(active[0].id) } })
        }
      } catch {
        if (id !== this.request) return
        this.classes = []
        this.failed = true
      } finally {
        if (id === this.request) this.loading = false
      }
    },
    openJoin () {
      this.form = { invite_code: '', student_id: '', real_name: '' }
      this.joining = true
    },
    async join () {
      if (this.busy || !this.form.invite_code.trim()) return
      this.busy = true
      try {
        const { status } = (await api.joinClass(this.form)).data.data
        this.$Message.success(status === 'active' ? '加入成功' : '申请已提交，等待审核')
        this.joining = false
        this.tab = status === 'active' ? 'active' : 'applications'
        this.keyword = ''
        await this.load()
      } catch {
        // 由 API 层显示错误，保留邀请码和申请资料。
      } finally {
        this.busy = false
      }
    },
    async withdraw (group) {
      if (this.busy) return
      try {
        await ElMessageBox.confirm(`确认撤回「${group.name}」的入班申请？`, '撤回申请')
        this.busy = true
        await api.quitClass(group.id, 'pending')
        this.$Message.success('申请已撤回')
        await this.load()
      } catch {
        // 用户取消或请求失败时保持当前页面。
      } finally {
        this.busy = false
      }
    },
    created ({ id }) {
      this.creating = false
      this.goClass(id)
    },
    goClass (id) {
      if (this.embedded) this.$emit('open-class', id, this.all)
      else this.$router.push({ name: 'class-home', params: { classId: String(id) }, query: this.all ? { scope: 'all' } : {} })
    }
  }
}
</script>

<style lang="less" scoped>

.scope-description { margin: 7px 0 0; color: var(--muted); font-size: 13px; line-height: 1.65; }
.tabs .search { margin-left: auto; }
.tabs span { font-size: 12px; margin-left: 3px; }
.class-grid { display: grid; gap: 18px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 310px), 1fr)); }
.group-card {
  display: flex; flex-direction: column; min-width: 0;
  padding: 19px 20px 15px; background: white; border-radius: 12px; border: 1px solid var(--line);
  box-shadow: 0 3px 12px rgba(30, 58, 110, .035);
  h3 { margin: 18px 0 7px; }
  .meta-row { margin-bottom: 20px; font-size: 13px; overflow-wrap: anywhere; }
  footer { margin-top: auto; border-top: 1px solid var(--line); padding-top: 13px; font-size: 13px; }
  b { color: var(--ink); letter-spacing: 1px; }
  .badge { overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
}
.join-form { display: grid; gap: 16px; }
.join-form label { display: grid; gap: 6px; }
.join-form > div { display: flex; gap: 10px; justify-content: flex-end; }
@media (max-width: 650px) { .tabs .search { margin: 8px 0 12px; width: 100%; } }
</style>
