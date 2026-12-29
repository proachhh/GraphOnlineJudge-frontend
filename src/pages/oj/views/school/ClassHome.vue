<template>
  <section class="school-page" :class="{ embedded }">
    <div class="toolbar back-row">
      <button class="text-action" @click="goBack">← 我的班级</button>
      <el-button :loading="loading" @click="refresh">刷新</el-button>
    </div>
    <div v-if="failed" class="empty">
      <strong>暂时无法打开该班级</strong>请返回班级列表查看入班状态，或稍后重试。
    </div>
    <div v-else-if="!group" class="empty">正在加载班级…</div>
    <template v-else>
      <header class="class-header">
        <div class="toolbar">
          <h2>{{ group.name }}</h2>
          <div class="actions">
            <template v-if="archived">
              <span class="badge quiet">已归档</span>
              <el-button v-if="group.is_owner" type="primary" :disabled="busy" @click="change('restore')">恢复班级</el-button>
            </template>
            <template v-else-if="group.is_manager">
              <el-button v-if="group.is_owner" @click="editing = true">编辑班级</el-button>
              <el-button v-if="group.is_owner" :disabled="busy" @click="change('archive')">归档</el-button>
              <el-button type="primary" @click="goCreateExam()">创建考试 / 作业</el-button>
            </template>
            <el-button v-else-if="group.role === 'student'" :disabled="busy" @click="change('quit')">退出班级</el-button>
            <span v-else class="badge">助教</span>
          </div>
        </div>
        <div class="meta-row muted">
          <span>{{ group.semester || '未设置学期' }}</span>
          <span v-if="group.management" class="badge">{{ { created: '班级创建者', authorized: '授权管理', admin: '管理员视图' }[group.management] }}</span>
          <span v-if="group.is_manager">班级编号 {{ group.id }}</span>
          <span>教师 {{ group.teacher }}</span>
          <span>{{ group.member_count }} 名学生</span>
          <span>{{ group.assistant_count }} 名助教</span>
        </div>
        <p v-if="group.description" class="description">{{ group.description }}</p>
        <div v-if="group.is_manager && !archived" class="invite actions">
          <span>班级邀请码</span>
          <b>{{ group.invite_code }}</b>
          <button class="text-action" @click="copyCode">复制</button>
          <button v-if="group.is_owner" class="text-action" :disabled="busy" @click="change('reset')">重置</button>
          <span class="muted">{{ group.join_method === 'approval' ? '入班需审核' : '凭邀请码直接加入' }}</span>
        </div>
      </header>
      <p v-if="archived" class="archive-note">班级已归档，成员和历史记录已保留。恢复班级后可继续使用。</p>
      <nav v-if="tabs.length" class="tabs" aria-label="班级栏目">
        <button v-for="item in tabs" :key="item.key" :class="{ selected: tab === item.key }"
                :aria-pressed="tab === item.key" @click="selectTab(item.key)">
          {{ item.label }}
          <span v-if="item.key === 'members' && group.pending_count && !archived" class="badge pending">{{ group.pending_count }} 待审核</span>
        </button>
      </nav>

      <ClassMembers v-if="tab === 'members' && group.can_review" ref="members" :key="group.id"
                    :group="group" @changed="loadGroup" />
      <HomeworkPanel v-else-if="tab === 'homework' && group.is_manager && !archived"
                     :key="cid" :class-id="cid" @score="goScore" @create="createHomework" />
      <div v-else-if="tab && !archived">
        <div v-if="panelLoading" class="empty">正在加载…</div>
        <div v-else-if="panelFailed" class="empty">加载失败，<button class="text-action" @click="selectTab(tab)">重试</button></div>
        <template v-else-if="tab === 'dashboard'">
          <div class="stats">
            <span>学生人数 <b>{{ dashboard.member_count }}</b></span>
            <span>人均通过题数 <b>{{ dashboard.avg_accepted }}</b></span>
            <span>人均提交次数 <b>{{ dashboard.avg_submission }}</b></span>
            <span>考试与作业 <b>{{ dashboard.exam_count }}</b></span>
          </div>
          <div v-if="dashboard.members && dashboard.members.length" class="table-wrap">
            <table>
              <thead><tr><th>姓名</th><th>学号</th><th>用户名</th><th>通过题数</th><th>提交次数</th><th>OI 总分</th></tr></thead>
              <tbody>
                <tr v-for="row in dashboard.members" :key="row.member_id">
                  <td>{{ row.real_name || '—' }}</td><td>{{ row.student_id || '—' }}</td><td>{{ row.username }}</td>
                  <td>{{ row.accepted_number }}</td><td>{{ row.submission_number }}</td><td>{{ row.total_score }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="empty">暂无学生学情数据</div>
        </template>
        <div v-else-if="!examRows.length" class="empty">{{ tab === 'scores' ? '暂无成绩记录' : '暂无考试或作业' }}</div>
        <div v-else class="table-wrap">
          <table>
            <thead><tr><th>名称</th><th>类型</th><th>状态</th><th>开始时间</th><th>结束时间</th>
              <th v-if="group.role !== 'assistant'">{{ group.is_manager ? '本班参与' : '我的得分' }}</th><th>操作</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in examRows" :key="row.plan_id ? 'p' + row.plan_id : row.id">
                <td>{{ row.title }}</td><td>{{ row.exam_type === 'exam' ? '考试' : '作业' }}</td>
                <td><span class="badge" :class="{ running: row.status === '0', quiet: row.status === '-1' }">
                  {{ row.visible === false ? '已隐藏' : row.score_state === 'withdrawn' ? '成绩已撤回' : phases[row.phase] || statusText[row.status] }}
                </span></td>
                <td>{{ row.start_time?.slice(0, 16) || '待定' }}</td><td>{{ row.end_time?.slice(0, 16) || '待定' }}
                  <div v-if="row.personal_end" class="muted">个人延至 {{ row.personal_end.slice(0, 16) }}</div>
                  <div v-if="row.late_deadline" class="muted">迟交至 {{ row.late_deadline.slice(0, 16) }}</div></td>
                <td v-if="group.is_manager">{{ row.phase === 'draft' ? '—' : row.participant_count + (row.candidate_count != null ? ' / ' + row.candidate_count : '') + ' 人' }}</td>
                <td v-else-if="group.role === 'student'">{{ row.my_score == null ? '—' : row.my_score }}</td>
                <td>
                  <div v-if="group.is_manager" class="actions">
                    <button v-if="row.plan_id" class="text-action" @click="goCreateExam(row.plan_id)">
                      {{ row.phase === 'draft' ? '继续编辑' : row.phase === 'published' ? '考生名单' : '查看试卷' }}
                    </button>
                    <button v-if="row.phase === 'draft'" class="text-action danger" :disabled="busy" @click="change('discard', row)">删除草稿</button>
                    <button v-else-if="row.status !== '1'" class="text-action" @click="goScore(row)">阅卷与成绩</button>
                    <button v-if="row.phase === 'running' && row.exam_type === 'exam'" class="text-action" @click="goScore(row, true)">实时监考</button>
                    <button v-if="row.can_delete && row.status === '1'" class="text-action danger" :disabled="busy" @click="change('deleteExam', row)">删除</button>
                  </div>
                  <div v-else-if="group.role === 'student'" class="actions">
                    <button v-if="row.can_enter"
                            class="text-action" @click="enterExam(row)">进入</button>
                    <button v-if="row.score_public" class="text-action" @click="goScore(row)">查看成绩</button>
                    <span v-else-if="row.finished" class="muted">已结束作答</span>
                    <span v-else-if="!row.can_enter && row.status === '-1'" class="muted">成绩待公布</span>
                    <span v-else-if="row.status === '1'" class="muted">未开放</span>
                  </div>
                  <span v-else class="muted">仅查看</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <ClassForm v-if="editing" :group="group" @close="editing = false" @saved="saved" />
    </template>
  </section>
</template>

<script>
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'
import ClassForm from './ClassForm.vue'
import HomeworkPanel from './HomeworkPanel.vue'
import ClassMembers from './ClassMembers.vue'
import { phases } from './examPlan'
import './classroom.less'

export default {
  name: 'ClassHome',
  components: { HomeworkPanel, ClassForm, ClassMembers },
  props: { initialTab: String, embedded: Boolean, classId: { type: [String, Number], default: '' } },
  emits: ['back', 'create-exam', 'create-homework', 'open-score'],
  data () {
    return {
      group: null, loading: false, failed: false, editing: false, busy: false, tab: '',
      dashboard: {}, exams: [], panelLoading: false, panelFailed: false, panelRequest: 0, detailRequest: 0,
      phases,
      statusText: { '0': '进行中', '1': '未开始', '-1': '已结束' }
    }
  },
  computed: {
    cid () { return this.classId || this.$route.params.classId },
    archived () { return this.group.status === 'archived' },
    tabs () {
      const result = []
      if (this.group.can_review) result.push({ key: 'members', label: '成员管理' })
      if (!this.archived) {
        result.push({ key: 'exams', label: '考试与作业' })
        if (this.group.is_manager) result.push({ key: 'homework', label: '作业跟踪' })
        if (this.group.role !== 'assistant') result.push({ key: 'scores', label: '成绩' })
        if (this.group.is_manager) result.push({ key: 'dashboard', label: '班级看板' })
      }
      return result
    },
    examRows () {
      if (this.tab !== 'scores') return this.exams
      return this.exams.filter(e => e.status === '-1' || e.score_public || (this.group.is_manager && e.status === '0'))
    }
  },
  watch: {
    cid: {
      immediate: true,
      handler () {
        this.group = null
        this.editing = false
        this.tab = this.initialTab || (this.$route.query.tab === 'exams' ? 'exams' : '')
        this.refresh()
      }
    }
  },
  methods: {
    goBack () {
      if (this.embedded) this.$emit('back')
      else this.$router.push({ name: 'class-list', query: { list: '1', scope: this.$route.query.scope } })
    },
    async loadGroup () {
      const request = ++this.detailRequest
      this.loading = true
      this.failed = false
      try {
        const res = await api.getClassDetail(this.cid)
        if (request !== this.detailRequest) return false
        this.group = res.data.data
        return true
      } catch {
        if (request === this.detailRequest) {
          this.failed = true
          this.editing = false
          this.group = this.dashboard = null
          this.exams = []
          this.panelRequest++
        }
        return false
      } finally {
        if (request === this.detailRequest) this.loading = false
      }
    },
    async refresh () {
      if (!await this.loadGroup()) return
      const current = this.tabs.some(item => item.key === this.tab) ? this.tab : this.tabs[0]?.key
      if (current === 'members' && this.tab === current) this.$refs.members?.load()
      await this.selectTab(current || '')
    },
    async selectTab (tab) {
      const request = ++this.panelRequest
      this.tab = tab
      if (!tab || tab === 'members' || tab === 'homework') return
      this.panelLoading = true
      this.panelFailed = false
      try {
        const dashboard = tab === 'dashboard'
        const res = await (dashboard ? api.getClassDashboard(this.cid) : api.getExams(this.cid))
        if (request !== this.panelRequest) return
        if (dashboard) this.dashboard = res.data.data
        else this.exams = res.data.data
      } catch {
        if (request === this.panelRequest) this.panelFailed = true
      } finally {
        if (request === this.panelRequest) this.panelLoading = false
      }
    },
    async copyCode () {
      try {
        await navigator.clipboard.writeText(this.group.invite_code)
        this.$Message.success('邀请码已复制')
      } catch {
        this.$Message.info('请选中邀请码手动复制')
      }
    },
    saved () {
      this.editing = false
      this.refresh()
    },
    async change (action, row) {
      if (this.busy) return
      const id = this.group.id
      const actions = {
        archive: ['归档班级', '归档后暂停入班和成员变更，保留历史记录，可随时恢复。', () => api.archiveClass(id)],
        restore: ['恢复班级', '恢复后可继续使用原邀请码加入班级。', () => api.editClass({ id, restore: true })],
        reset: ['重置邀请码', '原邀请码将立即失效，已加入的成员不受影响。', () => api.editClass({ id, reset_invite_code: true })],
        quit: ['退出班级', '退出后将无法进入本班的考试，重新加入需要邀请码。', () => api.quitClass(id, 'active')],
        discard: ['删除草稿', `确认删除「${row?.title}」的草稿？`, () => api.updateExamPlan({ action: 'discard', plan_id: row.plan_id, revision: row.revision })],
        deleteExam: ['删除考试', `确认删除「${row?.title}」？`, () => api.deleteExam(row.id)]
      }
      const [title, message, perform] = actions[action]
      try { await ElMessageBox.confirm(message, title, { confirmButtonText: title, cancelButtonText: '取消' }) } catch { return }
      this.busy = true
      try {
        await perform()
        this.$Message.success('操作成功')
        if (action === 'quit') return this.goBack()
        await this.refresh()
      } catch {
        // 请求错误由接口层提示。
      } finally {
        this.busy = false
      }
    },
    createHomework () {
      if (this.embedded) this.$emit('create-homework')
      else this.$router.push({ name: 'exam-create', params: { classId: this.cid }, query: { type: 'homework' } })
    },
    goCreateExam (id) {
      if (this.embedded) this.$emit('create-exam', id)
      else this.$router.push({ name: 'exam-create', params: { classId: this.cid }, query: id ? { plan: id } : {} })
    },
    enterExam (row) {
      this.$router.push({ name: 'exam-page', params: { examId: String(row.id) }, query: { class_id: this.cid } })
    },
    goScore (row, live = false) {
      if (this.embedded) this.$emit('open-score', row.id, live)
      else this.$router.push({ name: 'exam-score', params: { examId: String(row.id) }, query: { class_id: this.cid, tab: live ? 'live' : undefined } })
    }
  }
}
</script>

<style lang="less" scoped>
.back-row { margin-bottom: 16px; }
.class-header {
  background: #fff; border: 1px solid var(--line); padding: 22px 24px 18px; border-radius: 12px;
  .meta-row { gap: 6px 22px; margin-top: 10px; }
  .description { white-space: pre-wrap; overflow-wrap: anywhere; margin-top: 12px; }
}
.invite {
  border-top: 1px solid var(--line); margin-top: 17px; padding-top: 14px;
  b { font-size: 17px; letter-spacing: 1.5px; font-family: monospace; user-select: all; }
  .muted { margin-left: auto; }
}
.archive-note { margin-top: 16px; color: var(--muted); }
.stats {
  display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); margin-bottom: 18px;
  span { padding: 14px 16px; color: var(--muted); border-radius: 8px; background: #f4f7fc; }
  b { display: block; font-size: 22px; color: var(--ink); }
}
@media (max-width: 600px) {
  .class-header { padding: 16px; }
  .invite .muted { margin-left: 0; }
}
</style>
