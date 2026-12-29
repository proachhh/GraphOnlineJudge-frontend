<template>
  <section class="monitor-report">
    <div v-if="failed" class="empty" role="alert">无法读取监考记录，请检查权限后刷新。<button class="text-action" @click="load">重试</button></div>
    <div v-else-if="!report" class="empty">正在读取监考记录…</div>
    <template v-else>
      <div v-if="!homework" class="toolbar">
        <div class="actions">
          <div class="switcher">
            <button :aria-pressed="!eventsMode" @click="eventsMode=false">考生汇总</button>
            <button :aria-pressed="eventsMode" @click="eventsMode=true">事件明细</button>
          </div>
          <small class="muted">{{ scopeName }} · {{ report.updated.slice(11) }} 更新</small>
        </div>
        <div class="actions">
          <a :href="csv('summary')" download>导出全班汇总</a>
          <a :href="csv('events')" download>导出全部明细</a>
        </div>
      </div>
      <MonitorEvents v-if="eventsMode" :exam-id="examId" :class-id="classId" :rows="report.rows" @open="open" @denied="deny" />
      <template v-else>
        <div class="metrics">
          <button v-for="m in metrics" :key="m.id" :class="m.id" :aria-pressed="filter === m.id" @click="filter=filter === m.id ? '' : m.id">
            <span>{{ m.name }}</span><b>{{ m.count }}</b>
          </button>
        </div>
        <div class="toolbar">
          <div class="actions">
            <input v-model.trim="query" type="search" placeholder="姓名、学号或用户名" aria-label="搜索监考考生" />
            <select v-model="filter" aria-label="复核筛选">
              <option value="">全部考生</option>
              <option v-for="(title, id) in filters" :key="id" :value="id">{{ title }}</option>
            </select>
            <span class="muted">{{ matches.length }} 人</span>
          </div>
          <small class="muted">{{ report.can_review ? '复核仅作记录，不影响成绩' : '全场截止后、归档前可复核新版考试' }}</small>
        </div>
        <p class="explain">切屏、退出全屏或收到警告、暂停、强制交卷的考生列为待复核。断连单独记录。时长仅统计有返回记录的区间，各列可能重叠。</p>
        <div v-if="!matches.length" class="empty">没有符合条件的考生</div>
        <div v-else class="table-wrap">
          <table>
            <thead><tr><th>考生 / 学号</th><th>作答进度</th><th>切屏</th><th>退出全屏</th><th>断连</th><th>考务处置</th><th>复核状态</th><th>记录</th></tr></thead>
            <tbody>
              <tr v-for="r in pageRows" :key="r.user_id">
                <td><button class="text-action" @click="open(r)">{{ r.real_name || r.username }}</button><small>{{ r.student_id || r.username }}</small></td>
                <td>{{ r.total ? r.answered + ' / ' + r.total : '—' }}<small>{{ stateNames[r.state] }}</small></td>
                <td v-for="kind in durations" :key="kind.start">
                  <b :class="{ flag:r.events[kind.start] && kind.start !== 'connection_lost' }">{{ r.events[kind.start] || 0 }} 次</b>
                  <small v-if="r.events[kind.start] || r.durations[kind.end]">{{ spanText(r, kind) }}</small>
                </td>
                <td class="operations">{{ operations(r) || '—' }}<small v-if="r.pending_notices">通知待确认 {{ r.pending_notices }} 条</small></td>
                <td><span class="badge" :class="statusColor(r)">{{ filters[r.review_state] }}</span>
                  <small v-if="r.review">{{ r.review.time.slice(5) }}</small>
                </td>
                <td><button class="text-action" @click="open(r)">{{ report.can_review && r.entered_at ? '查看与复核' : '查看详情' }}</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="pages > 1" class="pages actions">
          <button :disabled="page===1" class="text-action" @click="page--">上一页</button>{{ page }} / {{ pages }}
          <button :disabled="page===pages" class="text-action" @click="page++">下一页</button>
        </div>
      </template>
      <el-drawer :model-value="!!selected" :with-header="false" size="min(460px,96vw)" append-to-body
                 :close-on-press-escape="!saving" :close-on-click-modal="!saving" @close="close">
        <div v-if="selected" class="school-page embedded review-panel">
          <ExamTimeline :key="selected.user_id" :exam-id="examId" :class-id="classId" :row="selected" @denied="deny" @close="close">
            <div class="review">
              <strong>{{ filters[selected.review_state] }}</strong>
              <p v-if="selected.review">{{ selected.review.detail }}<br />{{ selected.review.time }}</p>
              <p v-if="selected.attention_count">切屏与退出全屏合计 {{ selected.attention_count }} 次，请结合下方时间线核实。</p>
              <form v-if="report.can_review && selected.entered_at" @submit.prevent="save">
                <select v-model="decision" aria-label="复核结果" required :disabled="saving">
                  <option value="" disabled>请选择复核结果</option>
                  <option v-for="(title, id) in reviewLabels" :key="id" :value="id">{{ title }}</option>
                </select>
                <textarea v-model.trim="reason" aria-label="复核说明" :disabled="saving" maxlength="500" rows="3" required
                          placeholder="记录核实依据或后续处理意见，仅教师可见"></textarea>
                <div class="toolbar"><small class="muted">保留历次记录，不修改成绩</small>
                  <button class="class-submit" :disabled="saving || !decision || !reason">{{ saving ? '保存中…' : '保存复核' }}</button>
                </div>
              </form>
            </div>
          </ExamTimeline>
        </div>
      </el-drawer>
    </template>
  </section>
</template>
<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@oj/api'
import ExamTimeline from './ExamTimeline.vue'
import MonitorEvents from './MonitorEvents.vue'
import { transient } from './examMonitor'
import { eventNames, reviewLabels } from './liveBoard'

const props = defineProps({ examId: [String,Number], classId: [String,Number], homework: Boolean })
const report = ref(null)
const failed = ref(false)
const eventsMode = ref(props.homework)
const selected = ref(null)
const saving = ref(false)
const decision = ref('')
const reason = ref('')
const query = ref('')
const filter = ref('')
const page = ref(1)
const filters = { pending:'待复核', ...reviewLabels, none:'无待核事项', repeated:'切屏或退出全屏 ≥ 3 次', network:'有断连记录' }
const stateNames = { paused:'已暂停', offline:'离线', online:'在线', submitted:'已交卷', absent:'缺考', closed:'已截止', waiting:'未入场' }
const durations = [
  { start:'switch_screen', end:'screen_return' },
  { start:'fullscreen_exit', end:'fullscreen_return' },
  { start:'connection_lost', end:'connection_restored' }
]
const scopeName = computed(() => report.value.classes.map(c => c.name).join('、'))
const metrics = computed(() => {
  const rows = report.value.rows
  return [
    { id:'', name:'全部考生', count:rows.length },
    ...['pending','review_follow','review_clear','review_done'].map(id => ({
      id, name:filters[id], count:rows.filter(r => r.review_state === id).length
    }))
  ]
})
function statusColor (r) {
  if (r.review_state === 'none') return 'quiet'
  return ['pending','review_follow'].includes(r.review_state) ? 'pending' : 'running'
}
function operations (row) {
  return ['warn','pause','force_submit','extend','reopen'].filter(k => row.events[k])
    .map(k => eventNames[k] + ' ×' + row.events[k]).join(' · ')
}
function spanText (row, kind) {
  const span = row.durations[kind.end]
  if (!span) return '时长未知'
  const n = span.total
  const text = n < 60 ? n + ' 秒' : Math.floor(n / 60) + ' 分 ' + n % 60 + ' 秒'
  return span.count < row.events[kind.start] ? text + '（部分）' : text
}
const matches = computed(() => {
  const rank = r => ['review_follow','pending','review_done','review_clear','none'].indexOf(r.review_state)
  return report.value.rows.filter(r => {
    if (![r.real_name,r.student_id,r.username].join(' ').toLowerCase().includes(query.value.toLowerCase())) return false
    if (filter.value === 'network') return r.events.connection_lost
    if (filter.value === 'repeated') return r.attention_count >= 3
    return !filter.value || r.review_state === filter.value
  }).sort((a,b) => rank(a) - rank(b) || b.attention_count - a.attention_count)
})
const pages = computed(() => Math.ceil(matches.value.length / 25))
const pageRows = computed(() => matches.value.slice((page.value - 1) * 25, page.value * 25))
watch([query, filter], () => { page.value = 1 })
function open (row) {
  decision.value = reason.value = ''
  selected.value = row
}
function close () {
  if (!saving.value) selected.value = null
}
function deny () {
  selected.value = report.value = null
  failed.value = true
}
function csv (kind) {
  const params = new URLSearchParams({ exam_id:props.examId, export:kind })
  if (props.classId) params.set('class_id', props.classId)
  return '/api/school/exam/monitor/report/?' + params
}
let disposed = false
onBeforeUnmount(() => { disposed = true })
onMounted(load)
async function load () {
  failed.value = false
  if (props.homework) {
    report.value = { rows:[] }
    return
  }
  try {
    const res = await api.getMonitorReport(props.examId, props.classId)
    if (disposed) return
    report.value = res.data.data
    page.value = Math.min(page.value, pages.value || 1)
  } catch { deny() }
}
async function save () {
  const row = selected.value
  if (!row || saving.value || !decision.value || !reason.value) return
  saving.value = true
  try {
    await api.reviewMonitor({ exam_id:props.examId, user_id:row.user_id, previous:row.review?.id || '',
      result:decision.value, reason:reason.value }, props.classId)
    if (!disposed) ElMessage.success('已保存复核记录')
  } catch (err) {
    if (transient(err)) {
      if (!disposed) ElMessage.warning('暂未确认保存结果，已保留填写内容。可重试或刷新核实。')
      return
    }
    // 版本冲突或权限变化时，接口已给出提示，重新读取最新记录。
  } finally {
    saving.value = false
  }
  selected.value = null
  if (!disposed) await load()
}
</script>
<style scoped>
.monitor-report, .review { font-variant-numeric: tabular-nums; }
.monitor-report a, .switcher button, .monitor-report input, .monitor-report select, .review select, .review textarea {
  font: inherit; border-radius:6px; color:var(--ink); background:white; padding:7px 12px; border:1px solid #cedae9;
}
.monitor-report a { color:#214e99; font-size:13px; }
.switcher { display:flex; padding:3px; background:#eaf0f7; border-radius:8px; }
.switcher button { color:#52647b; cursor:pointer; border:0; background:transparent; }
.switcher button[aria-pressed=true] { color:#144a9b; background:white; font-weight:600; }
.metrics { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px; margin:18px 0; }
.metrics button { padding:14px 16px; text-align:left; color:#516580; font:inherit; border:1px solid var(--line); border-radius:10px; background:white; cursor:pointer; }
.metrics button[aria-pressed=true] { border-color:#779edf; background:#f0f5ff; }
.metrics b { display:block; margin-top:3px; font-size:24px; line-height:1.3; color:#172f54; }
.metrics .pending b { color:#9c5c0f; }
.metrics .review_follow b, .flag { color:#b03b26; }
.metrics .review_clear b, .metrics .review_done b { color:#087557; }
td small { display:block; color:var(--muted); }
td.operations { white-space:normal; min-width:96px; max-width:180px; font-size:13px; }
.explain { font-size:12px; margin:12px 0; color:var(--muted); }
.pages { justify-content:center; margin:14px 0; }
.review { margin:12px 0 18px; padding:14px; background:#f3f6fa; border-radius:8px; }
.review p { margin:6px 0; overflow-wrap:anywhere; }
.review textarea, .review select { display:block; width:100%; margin:10px 0; }
@media(max-width:760px) { .metrics { grid-template-columns:repeat(3,minmax(0,1fr)); } }
</style>
