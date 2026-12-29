<template>
  <aside class="history" aria-label="个人监考时间线">
    <header>
      <div><h3>{{ row.real_name || row.username }}</h3><small>{{ row.student_id || row.username }} · 第 {{ row.paper || '—' }} 套卷</small></div>
      <button class="text-action" @click="$emit('close')">关闭</button>
    </header>
    <div class="facts">
      <span>入场 {{ time(row.entered_at) }}</span><span>截止 {{ time(row.deadline) }}</span>
      <span>心跳 {{ time(row.last_seen) }}</span><span>交卷 {{ time(row.submitted_at) }}</span>
    </div>
    <slot />
    <div class="actions"><strong>监考时间线</strong><button class="text-action" :disabled="busy" @click="load()">刷新记录</button></div>
    <small>按接收时间倒序，时间均为北京时间</small>
    <p v-if="error" role="status">暂时无法读取，请重试。</p>
    <p v-else-if="!busy && !logs.length">暂无监考事件</p>
    <ol>
      <li v-for="e in logs" :key="e.id" :class="{ flag: ['switch_screen','fullscreen_exit'].includes(e.event_type) }">
        <time>{{ e.create_time.slice(5) }}</time><b>{{ eventNames[e.event_type] || e.event_type }}</b>
        <small v-if="e.occurred_at && e.occurred_at !== e.create_time">客户端发生于 {{ e.occurred_at.slice(5) }}</small>
        <div v-if="e.detail">{{ e.detail }}</div>
        <small v-if="['warn','broadcast'].includes(e.event_type)">
          {{ e.acknowledged_at ? '学生已确认 · ' + e.acknowledged_at.slice(5) : '学生尚未确认' }}
        </small>
      </li>
    </ol>
    <span v-if="busy">读取中…</span>
    <button v-else-if="before" class="text-action" @click="load(before)">更早的记录</button>
  </aside>
</template>
<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import api from '@oj/api'
import { eventNames } from './liveBoard'
import { transient } from './examMonitor'

const props = defineProps({ row: Object, examId: [Number,String], classId: [Number,String] })
const emit = defineEmits(['close','denied'])
const logs = ref([])
const busy = ref(false)
const error = ref(false)
const before = ref(null)
const time = value => value?.slice(11) || '—'
let seq = 0
onBeforeUnmount(() => { seq++ })
watch(() => JSON.stringify([props.row.events, props.row.pending_notices]), () => load(), { immediate:true })
async function load (cursor) {
  const id = ++seq
  busy.value = true
  error.value = false
  try {
    const res = await api.getStudentMonitor(props.examId, props.classId, props.row.user_id, cursor)
    if (id !== seq) return
    const result = res.data.data
    logs.value = cursor ? logs.value.concat(result.events) : result.events
    before.value = result.before
  } catch (err) {
    if (id !== seq) return
    if (!transient(err)) emit('denied')
    else error.value = true
  } finally {
    if (id === seq) busy.value = false
  }
}
</script>
<style scoped>
.history { overflow-wrap: anywhere; font-size: 13px; padding: 18px; background: white; border: 1px solid var(--line); border-radius: 12px; }
header, .history .actions { display: flex; justify-content: space-between; align-items: center; }
button { flex-shrink: 0; }
.facts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 14px 0; background: #f2f6fb; padding: 10px; border-radius: 6px; font-variant-numeric: tabular-nums; }
small { display: block; color: var(--muted); }
ol { list-style: none; padding: 0; margin: 16px 0 0 4px; }
li { padding: 0 0 18px 16px; border-left: 1px solid #cdd9e9; position: relative; }
li:before { content:''; position: absolute; top: 6px; left:-4px; width:7px; height:7px; background: #6789ba; border-radius:50%; }
.flag:before { background: #ce7013; }
time { color: var(--muted); margin-right: 10px; font-variant-numeric: tabular-nums; }
p { margin-top: 18px; }
</style>
