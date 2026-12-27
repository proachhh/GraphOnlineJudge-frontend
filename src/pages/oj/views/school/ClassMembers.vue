<template>
  <section>
    <div class="toolbar member-filters">
      <div class="actions">
        <button v-for="filter in filters" :key="filter.value" class="filter" :class="{ selected: status === filter.value }"
                :aria-pressed="status === filter.value" :disabled="busy" @click="select(filter.value)">
          {{ filter.label }}<span v-if="filter.value === 'pending' && group.pending_count"> ({{ group.pending_count }})</span>
        </button>
      </div>
      <el-input v-model="query" class="search" clearable placeholder="搜索姓名、学号或用户名" />
    </div>
    <div v-if="loading" class="empty">正在加载成员…</div>
    <div v-else-if="failed" class="empty">名单加载失败，<button class="text-action" @click="load">重试</button></div>
    <div v-else-if="!rows.length" class="empty">{{ query.trim() ? '未找到匹配的成员' : emptyText }}</div>
    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr><th>姓名</th><th>学号</th><th>用户名</th><th>角色</th><th>申请 / 加入时间</th><th v-if="canAct">操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <td>{{ row.real_name || '—' }}</td>
            <td>{{ row.student_id || '—' }}</td>
            <td>{{ row.username }}</td>
            <td><span class="badge" :class="{ quiet: row.role === 'student' }">{{ row.role === 'assistant' ? '助教' : '学生' }}</span></td>
            <td class="muted">{{ row.join_time.slice(0, 16) }}</td>
            <td v-if="canAct">
              <div v-if="status === 'pending'" class="actions">
                <button class="text-action" :disabled="busy" @click="act(row, 'approve')">通过</button>
                <button class="text-action danger" :disabled="busy" @click="act(row, 'reject')">拒绝</button>
              </div>
              <div v-else class="actions">
                <button class="text-action" :disabled="busy" @click="edit(row)">编辑</button>
                <button v-if="group.is_owner && row.role === 'assistant'" class="text-action" :disabled="busy" @click="act(row, 'set_student')">撤销助教</button>
                <button v-else-if="group.is_owner" class="text-action" :disabled="busy" @click="act(row, 'set_assistant')">设为助教</button>
                <button v-if="group.is_owner || row.role !== 'assistant'" class="text-action danger" :disabled="busy" @click="act(row, 'remove')">移出</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <el-dialog v-model="editing" title="编辑班内资料" width="min(420px, 92vw)" append-to-body :close-on-click-modal="false">
      <form class="member-edit" @submit.prevent="act(draft, 'update_info')">
        <p>仅修改 {{ draft.username }} 在本班的资料。</p>
        <label>姓名<el-input v-model="draft.real_name" maxlength="32" /></label>
        <label>学号<el-input v-model="draft.student_id" maxlength="32" /></label>
        <div><el-button @click="editing = false">取消</el-button>
          <button type="submit" class="class-submit" :disabled="busy">保存</button></div>
      </form>
    </el-dialog>
  </section>
</template>

<script>
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'

export default {
  name: 'ClassMembers',
  props: { group: { type: Object, required: true } },
  emits: ['changed'],
  data () {
    return {
      filters: [
        { value: 'active', label: '正式成员' }, { value: 'pending', label: '待审核' },
        { value: 'rejected', label: '未通过' }, { value: 'removed', label: '已移出' }
      ],
      status: 'active', members: [], query: '', busy: false, loading: true, failed: false,
      editing: false, draft: {}, requestId: 0
    }
  },
  computed: {
    rows () {
      const q = this.query.trim().toLowerCase()
      return this.members.filter(m => [m.real_name, m.username, m.student_id].some(s => (s || '').toLowerCase().includes(q)))
    },
    canAct () {
      return this.group.status === 'active' &&
        (this.status === 'pending' || (this.status === 'active' && this.group.is_manager))
    },
    emptyText () {
      return { active: '暂无正式成员', pending: '暂无待审核申请', rejected: '没有未通过的申请', removed: '暂无移出记录' }[this.status]
    }
  },
  mounted () { this.load() },
  methods: {
    select (status) {
      this.status = status
      this.query = ''
      this.load()
    },
    async load () {
      const id = ++this.requestId
      this.loading = true
      this.failed = false
      try {
        const res = await api.getClassMembers(this.group.id, this.status)
        if (id === this.requestId) this.members = res.data.data
      } catch {
        if (id === this.requestId) this.failed = true
      } finally {
        if (id === this.requestId) this.loading = false
      }
    },
    edit (row) {
      this.draft = { ...row, real_name: row.real_name || '', student_id: row.student_id || '' }
      this.editing = true
    },
    async act (row, action) {
      if (this.busy || !this.canAct) return
      const name = row.real_name || row.username
      const confirmations = {
        set_assistant: `将「${name}」设为助教？助教可查看成员名单、审核入班申请。`,
        set_student: `确认撤销「${name}」的助教身份？`,
        reject: `确认拒绝「${name}」的入班申请？`,
        remove: `确认将「${name}」移出本班？重新加入需审核。`
      }
      if (confirmations[action]) {
        try { await ElMessageBox.confirm(confirmations[action], '确认成员操作') } catch { return }
      }
      this.busy = true
      try {
        const payload = { class_id: this.group.id, member_id: row.id, action }
        if (action === 'update_info') Object.assign(payload, { real_name: row.real_name, student_id: row.student_id })
        await api.classMemberAction(payload)
        this.editing = false
        this.$Message.success('成员信息已更新')
      } catch {
        // 其他教师可能已处理申请，仍需刷新列表。
      } finally {
        this.$emit('changed')
        await this.load()
        this.busy = false
      }
    }
  }
}
</script>

<style lang="less" scoped>
.member-filters { margin-bottom: 15px; }
.filter {
  cursor: pointer; padding: 5px 12px; border-radius: 6px; border: 1px solid var(--line);
  font: inherit; color: var(--muted); background: #fff;
  &.selected { color: var(--accent); background: #eef4ff; border-color: #bfceef; font-weight: 600; }
}
.member-edit { display: grid; gap: 16px; }
.member-edit label { display: grid; gap: 6px; }
.member-edit > div { display: flex; gap: 10px; justify-content: flex-end; }
</style>
