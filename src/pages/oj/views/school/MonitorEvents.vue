<template>
  <section class="monitor-events">
    <div class="toolbar">
      <select v-model="kind" aria-label="筛选监考事件" @change="load()">
        <option value="">全部事件</option>
        <option v-for="(title, key) in eventNames" :key="key" :value="key">{{ title }}</option>
      </select>
      <small class="muted">按接收时间倒序 · 北京时间 · 已显示 {{ events.length }} 条</small>
    </div>
    <div v-if="events.length" class="table-wrap">
      <table>
        <thead><tr><th>考生</th><th>事件</th><th>详情</th><th>发生时间（客户端）</th><th>接收时间</th><th>学生确认</th></tr></thead>
        <tbody><tr v-for="e in events" :key="e.id">
          <td><button v-if="people.has(e.user_id)" class="text-action" @click="$emit('open', people.get(e.user_id))">
            {{ people.get(e.user_id).real_name || e.username }}</button><span v-else>{{ e.username }}</span>
            <small>{{ people.get(e.user_id)?.student_id }}</small>
          </td>
          <td>{{ eventNames[e.event_type] || e.event_type }}</td>
          <td class="detail">{{ e.detail || '—' }}</td>
          <td>{{ e.occurred_at || '—' }}</td>
          <td>{{ e.create_time }}</td>
          <td>{{ e.acknowledged_at || (['warn','broadcast'].includes(e.event_type) ? '未确认' : '—') }}</td>
        </tr></tbody>
      </table>
    </div>
    <div v-else-if="!busy && !error" class="empty">暂无匹配记录</div>
    <footer>
      <span v-if="busy">正在读取监考记录…</span>
      <button v-else-if="error || before" class="text-action" @click="load(before)">{{ error ? '读取失败，点击重试' : '加载更早记录' }}</button>
    </footer>
  </section>
</template>
<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import api from '@oj/api'
import { eventNames } from './liveBoard'
import { transient } from './examMonitor'

const props = defineProps({ examId: [String,Number], classId: [String,Number], rows: Array })
const emit = defineEmits(['open','denied'])
const people = computed(() => new Map(props.rows.map(r => [r.user_id, r])))
const kind = ref('')
const before = ref(null)
const events = ref([])
const busy = ref(false)
const error = ref(false)
let seq = 0
watch(() => props.rows, () => load(), { immediate: true })
onBeforeUnmount(() => { seq++ })
async function load (cursor) {
  const n = ++seq
  busy.value = true
  error.value = false
  if (!cursor) {
    events.value = []
    before.value = null
  }
  try {
    const result = await api.getMonitorEvents({ exam_id:props.examId, class_id:props.classId || undefined,
      event_type:kind.value || undefined, before:cursor || undefined })
    if (seq !== n) return
    events.value.push(...result.data.data.events)
    before.value = result.data.data.before
  } catch (err) {
    if (seq !== n) return
    if (transient(err)) error.value = true
    else emit('denied')
  } finally {
    if (seq === n) busy.value = false
  }
}
</script>
<style scoped>
.toolbar { margin:14px 0; }
select { padding:7px 12px; border:1px solid #cedae9; border-radius:6px; background:white; color:var(--ink); }
td.detail { white-space:pre-wrap; min-width:145px; max-width:330px; overflow-wrap:anywhere; }
td small { display:block; color:var(--muted); }
footer { text-align:center; margin:16px 0; }
</style>
