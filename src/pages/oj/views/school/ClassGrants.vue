<template>
  <el-dialog :model-value="true" :title="admin ? '教师授权管理' : '申请管理班级'" width="min(780px, 94vw)"
             append-to-body :close-on-click-modal="false" @close="$emit('close')">
    <form v-if="!admin" @submit.prevent="apply">
      <p>向管理员申请指定班级的成员管理、考试发布和本班成绩权限。有效期至所选日期结束（北京时间）。</p>
      <div class="fields">
        <label>班级编号<input v-model.trim="form.class_id" required type="number" min="1" max="2147483647" placeholder="向班级创建者获取" /></label>
        <label>授权截止日期<input v-model="form.until" required type="date" :min="today" /></label>
      </div>
      <label>申请理由<textarea v-model.trim="form.reason" required maxlength="500" rows="2" placeholder="请说明授课或代课安排" /></label>
      <button class="class-submit" type="submit" :disabled="busy || !form.reason">提交申请</button>
    </form>
    <div class="filters">
      <strong>{{ admin ? '申请与授权记录' : '我的申请' }}</strong>
      <select v-model="filter" aria-label="按申请状态筛选">
        <option value="">全部状态</option>
        <option v-for="(label, value) in labels" :key="value" :value="value">{{ label }}</option>
      </select>
      <button :disabled="busy" @click="load">刷新</button>
    </div>
    <div class="records">
      <p v-if="failed">加载失败，请刷新重试。</p>
      <p v-else-if="!filtered.length">{{ busy ? '正在加载…' : '暂无对应记录' }}</p>
      <article v-for="row in filtered" :key="row.id">
        <strong>#{{ row.class_id }} {{ row.name }} · {{ row.teacher }}</strong>
        <span :class="row.status">{{ labels[row.status] }}</span>
        <p>{{ row.reason }}</p>
        <small>申请于 {{ row.requested_at }}　授权截止 {{ row.until }}</small>
        <small v-if="row.reviewed_at">{{ row.reviewed_at }}　{{ row.reviewer }} {{ row.status === 'rejected' ? '拒绝' : '批准' }}　{{ row.review_note }}</small>
        <small v-if="row.revoked_at">{{ row.revoked_at }}　{{ row.revoker }} 撤销　{{ row.revoke_note }}</small>
        <div v-if="admin && row.status === 'pending'">
          <button :disabled="busy" @click="decide(row, 'approve')">批准</button>
          <button :disabled="busy" @click="decide(row, 'reject')">拒绝</button>
        </div>
        <button v-if="admin && row.status === 'approved'" :disabled="busy" @click="decide(row, 'revoke')">撤销授权</button>
      </article>
    </div>
  </el-dialog>
</template>

<script>
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'

export default {
  name: 'ClassGrants',
  props: { admin: Boolean },
  emits: ['close', 'changed'],
  data () {
    return {
      form: { class_id: '', reason: '', until: '' },
      today: new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10),
      filter: '', records: [], busy: false, failed: false,
      labels: { pending: '待审核', approved: '已授权', rejected: '已拒绝', expired: '已过期', revoked: '已撤销' }
    }
  },
  computed: {
    filtered () { return this.records.filter(r => !this.filter || this.filter === r.status) }
  },
  mounted () { this.load() },
  methods: {
    async load () {
      this.busy = true
      this.failed = false
      try { this.records = (await api.getGrants()).data.data } catch { this.failed = true } finally { this.busy = false }
    },
    async apply () {
      if (this.busy || !this.form.reason) return
      this.busy = true
      try {
        await api.requestGrant(this.form)
        this.$Message.success('已提交，等待管理员审核')
        this.form = { class_id: '', reason: '', until: '' }
        this.filter = ''
        await this.load()
      } catch { /* 接口提示 */ } finally { this.busy = false }
    },
    async decide (row, action) {
      if (this.busy) return
      const label = { approve: '批准', reject: '拒绝', revoke: '撤销授权' }[action]
      let note = ''
      try {
        const title = row.teacher + ' · ' + row.name + '（#' + row.class_id + '）'
        if (action === 'approve') {
          await ElMessageBox.confirm('允许该教师管理成员、发布考试、查看及导出本班成绩，至 ' + row.until + ' 日终。', title, { confirmButtonText: label })
        } else {
          const value = await ElMessageBox.prompt('请填写' + label + '的原因', title, {
            confirmButtonText: label, inputValidator: v => !!v?.trim() && v.trim().length <= 500 || '请填写 1 至 500 字'
          })
          note = value.value.trim()
        }
        this.busy = true
        await api.decideGrant({ id: row.id, action, note })
        this.$emit('changed')
        await this.load()
      } catch { /* 已取消或接口提示 */ } finally { this.busy = false }
    }
  }
}
</script>

<style scoped lang="less">
form { border-bottom: 1px solid #e1e7ef; padding-bottom: 16px; }
.fields, .filters { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; }
.filters { margin: 14px 0; strong { margin-right: auto; } }
label { display: block; flex: 1; margin: 10px 0; }
input, textarea, select, button:not(.class-submit) {
  border: 1px solid #ccd6e3; border-radius: 5px; background: white;
  padding: 7px 10px; color: #193c74; font: inherit;
}
input, textarea { display: block; width: 100%; margin-top: 4px; }
button { cursor: pointer; margin-right: 6px; }
.records { max-height: 42vh; overflow-y: auto; line-height: 1.8; }
article { padding: 12px 0; overflow-wrap: anywhere; border-top: 1px solid #edf0f4; }
small { display: block; color: #63728a; font-size: 13px; }
span { float: right; color: #687487; }
.approved { color: #087456; }
.pending { color: #a0610c; }
</style>
