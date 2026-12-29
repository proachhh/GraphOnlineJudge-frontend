<template>
  <section ref="board" class="live" :class="{ expanded }">
    <header class="toolbar">
      <div class="actions">
        <h3 v-if="expanded">{{ data?.title || '实时监考' }}</h3>
        <span v-if="data" class="sync" :class="{ disconnected: stale }">
          {{ stale ? '更新中断' : polling ? '监考中' : '已停止刷新' }}
        </span>
        <span v-if="data" class="muted">{{ data.updated.slice(11) }} 更新{{ polling ? ' · 每 10 秒刷新' : '' }}</span>
      </div>
      <div class="actions">
        <button class="text-action" :disabled="loading" @click="load">立即刷新</button>
        <button v-if="data?.can_manage && active" class="secondary" :disabled="stale || saving" @click="handle(null)">考场广播</button>
        <button class="class-submit" @click="fullscreen">{{ expanded ? '退出全屏' : '全屏监考' }}</button>
      </div>
    </header>
    <p v-if="stale" class="alert" role="status">连接异常，正在自动重试。{{ data ? '当前显示上次更新的数据，已暂停考务处理。' : '' }}</p>
    <div v-if="!data && !stale" class="empty">{{ loading ? '正在读取考场…' : '无法查看考场，请检查权限或刷新重试。' }}</div>
    <template v-if="data">
      <div class="counts" aria-label="按考生状态筛选">
        <button v-for="item in metrics" :key="item.key" :class="item.key" :aria-pressed="filter===item.key"
                @click="filter=filter===item.key ? '' : item.key">
          <span>{{ item.name }}</span><b>{{ item.n }}</b>
        </button>
      </div>
      <p v-if="feedback" class="feedback" role="status">{{ feedback }}<button class="text-action" @click="feedback=''">关闭</button></p>
      <section v-if="notices.length" class="notices" aria-live="polite">
        <strong>新增提醒 · {{ notices.length }} 人</strong>
        <div>
          <button v-for="r in notices" :key="r.user_id" @click="openHistory(r)">
            {{ r.real_name || r.username }}
            <span v-if="unread[r.user_id].switch_screen">切屏 +{{ unread[r.user_id].switch_screen }}</span>
            <span v-if="unread[r.user_id].fullscreen_exit">退出全屏 +{{ unread[r.user_id].fullscreen_exit }}</span>
          </button>
        </div>
        <button class="text-action" @click="acknowledge">全部已读</button>
      </section>
      <div class="toolbar tools">
        <div class="actions">
          <input v-model.trim="query" type="search" aria-label="搜索监考名单" placeholder="姓名、学号或用户名" />
          <button v-if="data.can_expand" class="text-action" :disabled="loading" @click="expandScope">跨班监考</button>
          <select v-if="data.classes?.length > 1" v-model="group" @change="selected=null" aria-label="选择班级">
            <option value="">全部管理班级</option>
            <option v-for="c in data.classes" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
          <span v-else class="muted">{{ data.classes?.[0]?.name }}</span>
          <select v-model="filter" aria-label="筛选监考状态">
            <option value="">全部状态</option>
            <option v-for="(name, key) in states" :key="key" :value="key">{{ name }} · {{ totals[key] }}</option>
            <option value="pending">通知待确认</option>
            <option value="alerts">需关注</option><option value="high">重点核实</option>
          </select>
          <label><input type="checkbox" v-model="pinned" /> 异常置顶</label>
        </div>
        <div class="actions">
          <span class="muted">{{ filtered.length }} 人</span>
          <div class="mode">
            <button :aria-pressed="cards" @click="cards=true">卡片</button>
            <button :aria-pressed="!cards" @click="cards=false">表格</button>
          </div>
        </div>
      </div>
      <div class="legend">切屏与退出全屏合计 <i></i>1–2 次需关注 <i class="red"></i>3 次及以上重点核实 · 60 秒无心跳显示离线，断网单独记录</div>
      <div class="work" :class="{ split: current }">
        <div class="roster">
          <div v-if="!filtered.length" class="empty">没有符合条件的考生</div>
          <div v-else-if="cards" class="grid">
            <article v-for="r in filtered" :key="r.user_id" :class="['student', priority(r), { chosen: current?.user_id === r.user_id }]">
              <button class="profile" @click="openHistory(r)" :aria-label="'查看监考记录 ' + (r.real_name || r.username)">
                <span class="identity">
                  <b>{{ r.real_name || r.username }}</b><span :class="['state',r.state]">{{ states[r.state] }}</span>
                </span>
                <small>{{ r.student_id || r.username }}{{ r.paper ? ' · 第 '+r.paper+' 套卷' : '' }}</small>
                <span class="summary"><span>作答进度</span><b>{{ r.total ? r.answered + ' / ' + r.total : '—' }}</b></span>
                <progress :value="r.answered" :max="r.total || 1" />
                <span class="events">
                  <span>切屏 <b>{{ r.events.switch_screen || 0 }}</b></span>
                  <span>退出全屏 <b>{{ r.events.fullscreen_exit || 0 }}</b></span>
                  <span>断连 <b>{{ r.events.connection_lost || 0 }}</b></span>
                </span>
              </button>
              <footer>
                <span :class="{ attention: attention(r) }">{{ priority(r)==='high' ? '重点核实' : attention(r) ? '需关注' : '最近心跳' }}
                  {{ (r.last_alert || r.last_seen)?.slice(11) || '—' }}</span>
                <button class="text-action" @click="openHistory(r)">记录</button>
                <button v-if="data.can_manage && active && r.revision != null" class="text-action" :disabled="stale" @click="handle(r)">处理</button>
              </footer>
              <small v-if="r.pending_notices" class="handled pending-label">通知待确认 {{ r.pending_notices }} 条</small>
              <small v-if="r.extended || r.revision" class="handled">{{ r.extended ? '已延时至 '+r.deadline.slice(11) : '已处理 '+r.revision+' 次' }}</small>
            </article>
          </div>
      <div v-else class="table-wrap">
        <table><thead><tr><th>考生</th><th>状态 / 最近心跳</th><th>答题进度</th><th>切屏 / 退出全屏</th><th>个人截止</th>
          <th v-if="data.can_manage && active">考务处理</th></tr></thead>
          <tbody><tr v-for="row in filtered" :key="row.user_id">
            <td><button class="text-action" @click="openHistory(row)">{{ row.real_name || row.username }}</button><small>{{ row.student_id || row.username }}</small></td>
            <td><span class="badge" :class="{ running: row.state === 'online', pending: row.state === 'offline' }">{{ states[row.state] }}</span>
              <small>{{ row.last_seen?.slice(11) || '—' }}</small>
              <small v-if="row.pending_notices" class="pending-label">通知待确认 {{ row.pending_notices }} 条</small>
              <small v-if="row.events.connection_lost">连接中断 {{ row.events.connection_lost }} 次</small></td>
            <td><template v-if="row.total">{{ row.answered }} / {{ row.total }} <small v-if="row.paper">第 {{ row.paper }} 套</small>
              <progress :value="row.answered" :max="row.total" /></template><span v-else>—</span></td>
            <td :class="{ alert: hasAlert(row) }">{{ row.events.switch_screen || 0 }} / {{ row.events.fullscreen_exit || 0 }}</td>
            <td>{{ row.deadline.slice(5) }}<small v-if="row.extended">已延时</small></td>
            <td v-if="data.can_manage && active">
              <button v-if="row.revision != null" class="text-action" :disabled="stale" @click="handle(row)">处理</button><span v-else>—</span>
              <small v-if="row.revision">已处理 {{ row.revision }} 次</small>
            </td>
          </tr></tbody>
        </table>
      </div>
        </div>
        <ExamTimeline v-if="current" :key="current.user_id" :row="current" :exam-id="examId" :class-id="group || scopeId"
                      @close="selected=null" @denied="clearBoard" />
      </div>
    </template>
    <el-dialog v-model="dialog" :title="broadcast ? '考场广播' : '考务处理'" width="min(460px, 92vw)"
               :append-to-body="!expanded" :close-on-click-modal="false" :show-close="!saving" :close-on-press-escape="!saving">
      <form v-if="broadcast || target" class="school-page embedded intervention" @submit.prevent="save">
        <template v-if="broadcast">
          <strong>{{ audienceName }} · 当前约 {{ audienceCount }} 人</strong>
          <p>发送给该范围内已入场、未交卷且未截止的考生，包含暂停及离线考生。搜索和状态筛选不影响广播范围。</p>
        </template>
        <template v-else>
          <strong>{{ target.real_name || target.username }} · {{ target.student_id || target.username }}</strong>
          <p class="muted">{{ states[target.state] }} · 个人截止 {{ target.deadline }}</p>
          <label>处理方式<select v-model="action" :disabled="saving" @change="reason=''; confirmed=false">
            <option value="note">记录处理意见</option>
            <template v-if="canControl(target)">
              <option value="warn">发送个人警告</option>
              <option v-if="target.state === 'paused'" value="resume">恢复作答</option>
              <option v-else value="pause">暂停作答</option>
            </template>
            <option v-if="target.state !== 'submitted'" value="extend">个人延时</option>
            <option v-else value="reopen">恢复已交答卷</option>
            <option v-if="canControl(target)" value="force_submit">强制交卷</option>
          </select></label>
        </template>
        <label v-if="action === 'extend'">延时分钟数（1 至 180）
          <input v-model.number="minutes" required type="number" min="1" max="180" />
          <small>仅该生延时。个人已到时则从现在起算，全场阅卷和公布须等最后一人截止。</small>
        </label>
        <p v-if="action === 'reopen'">仅限个人截止前恢复作答。原答案保留，提醒考生刷新后重新进入。</p>
        <p v-if="action === 'pause'">暂停后将锁定试卷，计时继续。如需补时，请另行延时。</p>
        <p v-if="action === 'resume'">解除试卷锁定，个人截止时间不变。</p>
        <label>{{ isNotice ? '发送内容（考生可见）' : '处理原因（仅教师可见）' }}
          <textarea v-model.trim="reason" rows="3" required maxlength="300" :disabled="saving" placeholder="最多 300 字，将写入监考记录"></textarea>
        </label>
        <label v-if="action === 'force_submit'" class="danger">
          <input type="checkbox" required v-model="confirmed" />
          确认对 {{ target.real_name || target.username }} 强制交卷。未同步答案和未提交的代码不计分。
        </label>
        <p v-if="dialogError" class="alert" role="alert">{{ dialogError }}</p>
        <div class="actions"><button type="button" class="text-action" :disabled="saving" @click="dialog = false">取消</button>
          <button class="class-submit" :class="{ destructive: action === 'force_submit' }" type="submit"
                  :disabled="!reason || saving || stale || (action === 'force_submit' && !confirmed) || (broadcast && !audienceCount)">
            {{ broadcast ? '发送广播' : action === 'warn' ? '发送警告' : action === 'force_submit' ? '确认强制交卷' : '确认处理' }}
          </button></div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@oj/api'
import ExamTimeline from './ExamTimeline.vue'
import { attention, priority, byAttention, newAlerts } from './liveBoard'
import { retryDelay, transient } from './examMonitor'

const props = defineProps({ examId: [Number, String], classId: [Number, String] })
const emit = defineEmits(['changed'])
const states = { online: '在线', paused: '已暂停', offline: '离线', waiting: '未入场', submitted: '已交卷', closed: '已截止', absent: '缺考' }
const data = ref(null)
const loading = ref(true)
const stale = ref(false)
let failures = 0
const query = ref('')
const filter = ref('')
const board = ref(null)
const expanded = ref(false)
const group = ref('')
const scopeId = ref(props.classId)
function expandScope () {
  selected.value = null
  scopeId.value = undefined
  load()
}
const cards = ref(true)
const pinned = ref(true)
const selected = ref(null)
const unread = ref({})
const rows = computed(() => (data.value?.rows || []).filter(r => !group.value || r.class_ids.includes(group.value)))
const current = computed(() => rows.value.find(r => r.user_id === selected.value))
const notices = computed(() => rows.value.filter(r => unread.value[r.user_id]))
const active = computed(() => data.value?.phase === 'running')
const polling = computed(() => active.value || data.value?.phase === 'published')
const totals = computed(() => Object.fromEntries(Object.keys(states).map(k => [k, rows.value.filter(r => r.state === k).length])))
const hasAlert = r => attention(r) > 0
const metrics = computed(() => [
  { key: '', name: '全部考生', n: rows.value.length },
  ...['online','offline','waiting','submitted','paused'].map(key => ({ key, name: states[key], n: totals.value[key] })),
  { key: 'alerts', name: '需关注', n: rows.value.filter(hasAlert).length }
])
const filtered = computed(() => {
  const matches = rows.value.filter(r => {
    if (filter.value === 'pending' ? !r.pending_notices : filter.value === 'alerts' ? !hasAlert(r) : filter.value === 'high' ? priority(r) !== 'high' :
        filter.value && r.state !== filter.value) return false
    return [r.real_name,r.username,r.student_id].some(s => s?.toLowerCase().includes(query.value.toLowerCase()))
  })
  return pinned.value ? matches.sort(byAttention) : matches
})
function openHistory (row) {
  selected.value = row.user_id
  delete unread.value[row.user_id]
}
function acknowledge () {
  for (const row of notices.value) delete unread.value[row.user_id]
}
function clearBoard () {
  seq++
  clearTimeout(timer)
  loading.value = stale.value = dialog.value = false
  data.value = selected.value = target.value = null
  unread.value = {}
}
function onScreen () { expanded.value = document.fullscreenElement === board.value }
async function fullscreen () {
  try {
    if (expanded.value) await document.exitFullscreen()
    else await board.value.requestFullscreen()
  } catch { ElMessage.warning('此浏览器无法切换全屏，请使用浏览器全屏模式。') }
}
const dialog = ref(false)
const saving = ref(false)
const target = ref(null)
const action = ref('note')
const minutes = ref(10)
const reason = ref('')
const confirmed = ref(false)
const dialogError = ref('')
const feedback = ref('')
const broadcast = computed(() => action.value === 'broadcast')
const isNotice = computed(() => broadcast.value || action.value === 'warn')
const canControl = r => ['online','offline','paused'].includes(r.state)
const audienceCount = computed(() => rows.value.filter(canControl).length)
const audience = computed(() => group.value || scopeId.value)
const audienceName = computed(() => audience.value
  ? data.value?.classes.find(c => String(c.id) === String(audience.value))?.name
  : '本场所有管理班级')
let timer, seq = 0, disposed = false
function reconnect () {
  if (!document.hidden && !loading.value && (stale.value || active.value || data.value?.phase === 'published')) load()
}
onMounted(() => {
  load()
  document.addEventListener('fullscreenchange', onScreen)
  window.addEventListener('online', reconnect)
  document.addEventListener('visibilitychange', reconnect)
})
onBeforeUnmount(() => {
  disposed = true
  seq++
  clearTimeout(timer)
  document.removeEventListener('fullscreenchange', onScreen)
  window.removeEventListener('online', reconnect)
  document.removeEventListener('visibilitychange', reconnect)
})

async function load () {
  if (disposed) return
  const id = ++seq
  clearTimeout(timer)
  loading.value = true
  try {
    const res = await api.getExamLive(props.examId, scopeId.value)
    if (seq !== id) return
    stale.value = false
    failures = 0
    const previous = data.value?.phase
    const next = res.data.data
    unread.value = newAlerts(data.value?.rows || [], next.rows, unread.value)
    data.value = next
    if (group.value && !next.classes.some(c => c.id === group.value)) {
      dialog.value = false
      group.value = ''
    }
    if (!current.value) selected.value = null
    if (target.value && !next.rows.some(r => r.user_id === target.value.user_id)) {
      dialog.value = false
      target.value = null
    }
    if (previous && data.value.phase !== previous) {
      dialog.value = false
      emit('changed')
    }
    if (active.value || data.value.phase === 'published') timer = setTimeout(load, 10000)
  } catch (err) {
    if (seq !== id) return
    stale.value = transient(err)
    if (stale.value) timer = setTimeout(load, retryDelay(++failures))
    else clearBoard()
  } finally {
    if (seq === id) loading.value = false
  }
}
function handle (row) {
  feedback.value = ''
  target.value = row
  action.value = row ? 'note' : 'broadcast'
  confirmed.value = false
  dialogError.value = ''
  minutes.value = 10
  reason.value = ''
  dialog.value = true
}
async function save () {
  if (stale.value || saving.value || !reason.value) return
  if (action.value === 'force_submit' && !confirmed.value) return
  saving.value = true
  dialogError.value = ''
  const payload = { exam_id: props.examId, action: action.value, reason: reason.value }
  if (broadcast.value) payload.audience = String(audience.value || 'all')
  else Object.assign(payload, { user_id: target.value.user_id, revision: target.value.revision,
    minutes: action.value === 'extend' ? minutes.value : undefined,
    confirm: action.value === 'force_submit' ? confirmed.value : undefined })
  try {
    const res = await api.interveneExam(payload, audience.value)
    const result = res.data.data
    feedback.value = broadcast.value ? '已向 ' + result.sent + ' 名考生发送广播' :
      action.value === 'extend' ? '个人延至 ' + result.deadline : '已写入监考记录'
    if (!expanded.value) {
      ElMessage.success(feedback.value)
      feedback.value = ''
    }
    dialog.value = false
    emit('changed')
  } catch (err) {
    dialogError.value = err?.data?.data || '操作结果未确认，请先核对监考记录。'
  } finally {
    saving.value = false
    load()
  }
}
</script>

<style scoped>
.alert { color: #af4b13; font-weight: 600; }
.live p { margin: 12px 0; }
.live small, .intervention small { display: block; color: var(--muted); margin-top: 4px; }
.live progress { display: block; width: 90px; height: 6px; accent-color: #3370c7; margin-top: 5px; }
.live select, .live input, .intervention :is(select, input, textarea) { padding: 7px 10px; color: var(--ink); background: white; border: 1px solid #cbd6e6; border-radius: 5px; }
.intervention label { display: block; margin: 16px 0; }
.intervention :is(select, input, textarea) { display: block; width: 100%; margin-top: 5px; }
.intervention .actions { justify-content: flex-end; }
.live { font-variant-numeric: tabular-nums; }
.live:fullscreen { background: #f5f7fb; padding: 20px 28px; overflow: auto; }
.live:fullscreen > header { position: sticky; top: -20px; z-index: 2; padding: 12px 0; background: #f5f7fb; }
.sync, .state { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-size: 12px; font-weight: 600; color: #596b81; }
.sync:before, .state:before, .legend i { content:''; display:inline-block; width:7px; height:7px; border-radius:50%; background:currentColor; }
.live .feedback { display:flex; justify-content:space-between; padding:10px 14px; border-radius:6px; color:#086850; background:#e4f6ee; }
.live .secondary { font: inherit; font-size: 13px; padding: 6px 14px; border: 1px solid #b9cde9; border-radius: 6px; color: #2154a4; background: white; cursor: pointer; }
.live .secondary:hover:not(:disabled) { background: #edf4ff; }
.live .secondary:disabled { opacity: .6; cursor: not-allowed; }
.live .pending-label, .state.paused, .counts .paused b { color: #9b510c; }
.intervention .danger { color: #a42e26; }
.intervention .danger input { display: inline-block; width: auto; }
.intervention .destructive { background: #b5342e; border-color: #b5342e; }
.sync, .state.online { color: #087659; }
.disconnected { color: #945214; }
.state.offline { color: #586477; }
.submitted { color: #2455af; }
.counts { display:grid; grid-template-columns: repeat(7,minmax(0,1fr)); gap: 8px; margin: 16px 0; }
.counts button, .mode button, .profile, .notices button { font: inherit; cursor: pointer; border:0; color:inherit; background:transparent; }
.counts button { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; padding: 10px 14px; border:1px solid var(--line); border-radius: 9px; background:#fff; }
.counts b { font-size: 22px; font-weight:650; }
.counts .online b { color:#087659; }
.counts .submitted b { color:#2455af; }
.counts .alerts b { color:#b34320; }
.counts button[aria-pressed=true] { background:#edf4ff; border-color:#7fa6e1; color:var(--accent); }
.notices { display:flex; align-items:center; gap:14px; margin: 12px 0; padding: 10px 14px; border-radius: 8px; background:#fff4df; color:#89440b; }
.live:fullscreen .notices { position:sticky; top:38px; z-index:1; }
.live:fullscreen:has(.notices) .history { top:100px; max-height:calc(100vh - 130px); }
.notices div { display:flex; gap:8px; flex:1; min-width:0; overflow:auto; }
.notices div button { white-space:nowrap; padding: 4px 8px; border-radius: 5px; background:#fff; font-size:13px; }
.notices span { margin-left:4px; }
.tools label { display:flex; align-items:center; gap:5px; cursor:pointer; }
.tools select { max-width: 200px; }
.tools input[type=search] { width:205px; }
.mode { display:flex; background:#e9eef5; padding:3px; border-radius:7px; }
.mode button { padding:4px 12px; font-size:13px; color:#52677f; border-radius:5px; }
.mode button[aria-pressed=true] { background:white; color:#194c9d; font-weight:600; }
.legend { color:#596b81; font-size:12px; margin:12px 0; }
.legend i { color:#d98b14; margin:0 5px 1px 8px; }
.legend i.red { color:#c53d39; }
.work, .grid { display:grid; gap:12px; min-width:0; }
.work.split { grid-template-columns:minmax(0,1fr) 310px; align-items:start; }
.history { position:sticky; top:86px; max-height:calc(100vh - 112px); overflow:auto; }
.roster { min-width:0; }
.grid { grid-template-columns:repeat(auto-fill,minmax(min(100%,242px),1fr)); align-items:start; }
.student { --mark:#687e97; border:1px solid #dbe3ed; border-radius:10px; background:white; overflow:hidden; }
.student.check { --mark:#aa5e08; border-color:#edc383; }
.student.high { --mark:#b73232; border-color:#eda6a6; }
.student:hover, .student.chosen { border-color:#487ac4; box-shadow:0 0 0 1px #487ac4; }
.profile { width:100%; display:block; text-align:left; padding:15px 16px 12px; }
.profile:focus-visible { outline: 2px solid #2455af; outline-offset:-3px; }
.identity, .summary, .events, .student footer { display:flex; justify-content:space-between; align-items:center; gap:8px; }
.identity b { font-size:16px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.live .profile small { margin-top:0; overflow-wrap:anywhere; }
.summary, .events, .student footer { font-size:12px; color:#53677f; }
.summary { margin-top:13px; }
.summary b, .events b { color:var(--ink); font-size:13px; }
.live .student progress { display:block; margin:6px 0 12px; width:100%; border:0; border-radius:6px; overflow:hidden; appearance:none; }
.student progress::-webkit-progress-bar { background:#e9eef5; }
.student progress::-webkit-progress-value { background:#4477c5; border-radius:6px; }
.student footer { background:#f7f9fc; padding:9px 16px; min-height:38px; }
.student.check footer { background:#fff7e8; }
.student.high footer { background:#fff0ef; }
.student footer span { flex:1; }
.student .attention { color:var(--mark); font-weight:600; }
.live .handled { padding:0 16px 6px; }
@media (max-width: 930px) {
  .counts { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .work.split { grid-template-columns:minmax(0,1fr); }
  .history { position:fixed; top:auto; bottom:12px; right:12px; width:min(370px,94vw); box-shadow:0 8px 42px #142b4f33; z-index:4; }
}
</style>
