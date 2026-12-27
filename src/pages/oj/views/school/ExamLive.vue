<template>
  <section class="live">
    <div class="toolbar">
      <div class="actions">
        <input v-model.trim="query" type="search" aria-label="搜索监考名单" placeholder="姓名、学号或用户名" />
        <select v-model="filter" aria-label="筛选监考状态">
          <option value="">全部考生 · {{ rows.length }}</option>
          <option v-for="(name, key) in states" :key="key" :value="key">{{ name }} · {{ totals[key] }}</option>
          <option value="alerts">有切屏或退出全屏记录</option>
        </select>
      </div>
      <div class="actions">
        <span v-if="data" class="muted">{{ data.updated.slice(11) }} 更新{{ active ? ' · 每 10 秒刷新' : '' }}</span>
        <button class="text-action" :disabled="loading" @click="load">立即刷新</button>
      </div>
    </div>
    <div v-if="!data" class="empty">{{ loading ? '正在读取考场…' : '暂时无法获取监考信息，请刷新重试。' }}</div>
    <template v-else>
      <div class="counts">
        <span>在线 <b>{{ totals.online }}</b></span><span>离线 <b>{{ totals.offline }}</b></span>
        <span>未入场 <b>{{ totals.waiting + totals.absent }}</b></span><span>已交卷 <b>{{ totals.submitted }}</b></span>
        <span>已截止 <b>{{ totals.closed }}</b></span><span>需关注 <b>{{ rows.filter(hasAlert).length }}</b> 人</span>
      </div>
      <p class="muted">在线表示近 60 秒收到作答页心跳。进度按已同步答案和已提交编程题统计。切屏、退出全屏仅供核实。</p>
      <div v-if="!filtered.length" class="empty">没有符合条件的考生</div>
      <div v-else class="table-wrap">
        <table><thead><tr><th>考生</th><th>状态 / 最近心跳</th><th>答题进度</th><th>切屏 / 退出全屏</th><th>个人截止</th>
          <th v-if="data.can_manage && active">考务处理</th></tr></thead>
          <tbody><tr v-for="row in filtered" :key="row.user_id">
            <td>{{ row.real_name || row.username }}<small>{{ row.student_id || row.username }}</small></td>
            <td><span class="badge" :class="{ running: row.state === 'online', pending: row.state === 'offline' }">{{ states[row.state] }}</span>
              <small>{{ row.last_seen?.slice(11) || '—' }}</small></td>
            <td><template v-if="row.total">{{ row.answered }} / {{ row.total }} <small v-if="row.paper">第 {{ row.paper }} 套</small>
              <progress :value="row.answered" :max="row.total" /></template><span v-else>—</span></td>
            <td :class="{ alert: hasAlert(row) }">{{ row.events.switch_screen || 0 }} / {{ row.events.fullscreen_exit || 0 }}</td>
            <td>{{ row.deadline.slice(5) }}<small v-if="row.extended">已延时</small></td>
            <td v-if="data.can_manage && active">
              <button v-if="row.revision != null" class="text-action" @click="handle(row)">处理</button><span v-else>—</span>
              <small v-if="row.revision">已处理 {{ row.revision }} 次</small>
            </td>
          </tr></tbody>
        </table>
      </div>
    </template>
    <el-dialog v-model="dialog" title="考务处理" width="min(440px, 92vw)" append-to-body :close-on-click-modal="false" :show-close="!saving" :close-on-press-escape="!saving">
      <form v-if="target" class="school-page embedded intervention" @submit.prevent="save">
        <strong>{{ target.real_name || target.username }} · {{ target.student_id || target.username }}</strong>
        <p class="muted">原个人截止时间 {{ target.deadline }}</p>
        <label>处理方式<select v-model="action">
          <option value="note">记录处理意见</option>
          <option v-if="target.state !== 'submitted'" value="extend">个人延时</option>
          <option v-else value="reopen">恢复误交答卷</option>
        </select></label>
        <label v-if="action === 'extend'">延时分钟数（1 至 180）
          <input v-model.number="minutes" required type="number" min="1" max="180" />
          <small>仅该生延时。个人已到时则从现在起算，全场阅卷和公布须等最后一人截止。</small>
        </label>
        <p v-if="action === 'reopen'">仅限个人截止前恢复作答。原答案保留，提醒考生刷新后重新进入。</p>
        <label>处理原因<textarea v-model.trim="reason" rows="3" required maxlength="300" placeholder="请输入原因，将写入监考记录"></textarea></label>
        <div class="actions"><button type="button" class="text-action" :disabled="saving" @click="dialog = false">取消</button>
          <button class="class-submit" type="submit" :disabled="!reason || saving">确认处理</button></div>
      </form>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@oj/api'

const props = defineProps({ examId: [Number, String], classId: [Number, String] })
const emit = defineEmits(['changed'])
const states = { online: '在线', offline: '离线', waiting: '未入场', submitted: '已交卷', closed: '已截止', absent: '缺考' }
const data = ref(null)
const loading = ref(true)
const query = ref('')
const filter = ref('')
const rows = computed(() => data.value?.rows || [])
const active = computed(() => data.value?.phase === 'running')
const totals = computed(() => Object.fromEntries(Object.keys(states).map(k => [k, rows.value.filter(r => r.state === k).length])))
const hasAlert = r => !!(r.events.switch_screen || r.events.fullscreen_exit)
const filtered = computed(() => rows.value.filter(r =>
  (!filter.value || (filter.value === 'alerts' ? hasAlert(r) : r.state === filter.value)) &&
  [r.real_name, r.username, r.student_id].some(s => s?.toLowerCase().includes(query.value.toLowerCase()))))
const dialog = ref(false)
const saving = ref(false)
const target = ref(null)
const action = ref('note')
const minutes = ref(10)
const reason = ref('')
let timer, seq = 0, disposed = false
onMounted(load)
onBeforeUnmount(() => { disposed = true; seq++; clearTimeout(timer) })

async function load () {
  if (disposed) return
  const id = ++seq
  clearTimeout(timer)
  loading.value = true
  try {
    const res = await api.getExamLive(props.examId, props.classId)
    if (seq !== id) return
    const previous = data.value?.phase
    data.value = res.data.data
    if (previous && data.value.phase !== previous) {
      dialog.value = false
      emit('changed')
    }
    if (active.value || data.value.phase === 'published') timer = setTimeout(load, 10000)
  } catch {
    if (seq === id) { data.value = null; dialog.value = false }
  } finally {
    if (seq === id) loading.value = false
  }
}
function handle (row) {
  target.value = row
  action.value = 'note'
  minutes.value = 10
  reason.value = ''
  dialog.value = true
}
async function save () {
  if (saving.value || !reason.value) return
  saving.value = true
  try {
    const res = await api.interveneExam({ exam_id: props.examId, user_id: target.value.user_id,
      revision: target.value.revision, action: action.value, reason: reason.value,
      minutes: action.value === 'extend' ? minutes.value : undefined }, props.classId)
    ElMessage.success(action.value === 'extend' ? '个人延至 ' + res.data.data.deadline : '已写入监考记录')
    dialog.value = false
    emit('changed')
  } catch { dialog.value = false } finally { saving.value = false; load() }
}
</script>

<style scoped>
.counts { display: flex; flex-wrap: wrap; gap: 12px 30px; margin-top: 18px; padding: 12px 16px; background: #f4f8ff; }
.counts b { margin-left: 4px; font-size: 18px; }
.alert { color: #af4b13; font-weight: 600; }
.live p { margin: 12px 0; }
.live small, .intervention small { display: block; color: var(--muted); margin-top: 4px; }
.live progress { display: block; width: 90px; height: 6px; accent-color: #3370c7; margin-top: 5px; }
.live select, .live input, .intervention :is(select, input, textarea) { padding: 7px 10px; color: var(--ink); background: white; border: 1px solid #cbd6e6; border-radius: 5px; }
.intervention label { display: block; margin: 16px 0; }
.intervention :is(select, input, textarea) { display: block; width: 100%; margin-top: 5px; }
.intervention .actions { justify-content: flex-end; }
</style>
