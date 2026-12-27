<template>
  <section class="insights">
    <h3 v-if="!teacher">错题与推荐练习</h3>
    <div v-if="!ready" class="empty">考试或作业最终截止并完成阅卷后，可查看知识点分析。</div>
    <div v-else-if="!data" class="empty">
      <span v-if="loading">正在汇总知识点…</span>
      <button v-else class="text-action" @click="load">重新加载分析</button>
    </div>
    <div v-else-if="!data.graded" class="empty">当前范围内暂无已评阅的答卷</div>
    <template v-else>
      <template v-if="!teacher">
        <p v-if="!data.wrong.length" class="muted">本次所有题目均已得满分。</p>
        <template v-else>
          <div class="table-wrap">
            <table><thead><tr><th>失分题目</th><th>知识点</th><th>得分</th></tr></thead>
              <tbody><tr v-for="q in data.wrong" :key="q.problem_id">
                <td>{{ q.title }} <span v-if="!q.attempted" class="badge pending">未作答</span></td>
                <td>{{ q.tags.join('、') || '未标注' }}</td><td>{{ q.score }} / {{ q.max_score }}</td>
              </tr></tbody>
            </table>
          </div>
          <h4>建议练习</h4>
          <p v-if="!data.suggestions.length" class="muted">暂无符合条件的公开练习，建议先复习本次失分题目。</p>
          <div v-for="p in data.suggestions" :key="p.id" class="actions practice">
            <router-link :to="{ name: 'problem-details', params: { problemID: p._id } }">{{ p._id }} · {{ p.title }}</router-link>
            <span class="badge">{{ difficulties[p.difficulty] || p.difficulty }}</span><span class="muted">{{ p.reason }}</span>
          </div>
        </template>
      </template>
      <div class="toolbar">
        <h3>知识点得分率</h3>
        <div class="actions">
          <span v-if="teacher">有效答卷 <b>{{ data.graded }} / {{ data.enrolled }}</b></span>
          <span>整体得分率 <b>{{ data.average }}%</b></span>
          <span>标注题目 <b>{{ data.covered }} / {{ data.questions }}</b></span>
        </div>
      </div>
      <p class="muted">按实际分配的试题汇总得分与满分。多标签题分别计入各知识点。低于 60% 的知识点优先复习。</p>
      <div v-if="data.topics.length" class="table-wrap">
        <table><thead><tr><th>知识点</th><th>{{ teacher ? '题数 / 应答人次' : '题数' }}</th><th>得分 / 满分</th><th>得分率</th><th>建议回顾的先修知识点</th></tr></thead>
          <tbody><tr v-for="t in data.topics" :key="t.topic">
            <td>{{ t.topic }}</td><td>{{ t.questions }}{{ teacher ? ' / ' + t.count : '' }}</td>
            <td>{{ t.earned }} / {{ t.possible }}</td>
            <td><div class="meter" :class="{ weak: t.rate < 60 }"><span><i :style="{width: t.rate + '%'}" /></span>{{ t.rate }}%</div></td>
            <td><template v-if="t.prerequisites.length"><span v-for="pre in t.prerequisites" :key="pre.topic" class="prior">
              {{ pre.topic }}（{{ pre.rate == null ? '本次未考查' : pre.rate + '%' }}）</span></template>
              <span v-else class="muted">—</span></td>
          </tr></tbody>
        </table>
      </div>
      <p v-else class="muted">本次试题缺少知识点标注，暂无法分析。</p>
      <p v-if="data.graph === 'unavailable'" class="muted">知识图谱暂不可用，本次仅展示试题标签统计。</p>
      <p v-if="data.graph === 'empty'" class="muted">图谱中未查到相关的先修关系。</p>
      <section v-if="teacher" class="report">
        <div class="toolbar">
          <h3>教学分析报告</h3>
          <div class="actions"><button v-if="report" class="text-action" @click="download">下载文本</button>
            <button class="class-submit" :disabled="generating" @click="generate">{{ generating ? '正在生成…' : '生成 AI 报告' }}</button>
          </div>
        </div>
        <p class="muted">点击后仅向 DeepSeek 发送当前范围的汇总指标和知识点，不含学生身份、题干与代码。报告仅供教师参考。</p>
        <template v-if="report">
          <strong>{{ source }}</strong><div class="copy">{{ report.report }}</div>
        </template>
        <p v-if="failed" role="alert">报告生成失败，请稍后重试。</p>
      </section>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import api from '@oj/api'
import { difficulties } from './examPlan'

const props = defineProps({ teacher: Boolean, examId: [Number, String], classId: [Number, String], phase: String })
const ready = computed(() => !props.teacher || ['ended', 'scored', 'archived'].includes(props.phase))
const loading = ref(false)
const data = ref(null)
const generating = ref(false)
const report = ref(null)
const failed = ref(false)
const source = computed(() => report.value?.source === 'ai' ? 'AI 生成 · 请核对后使用' : '本地统计摘要 · AI 服务暂不可用')
watch(ready, value => { if (value) load() }, { immediate: true })

async function load () {
  loading.value = true
  try { data.value = (await api.examInsights(props.examId, props.classId)).data.data } catch { data.value = null } finally { loading.value = false }
}
async function generate () {
  if (generating.value) return
  generating.value = true
  failed.value = false
  try {
    report.value = (await api.examInsights(props.examId, props.classId, true)).data.data
  } catch { failed.value = true } finally { generating.value = false }
}
function download () {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\uFEFF', source.value, '\n', report.value.report], { type: 'text/plain;charset=utf-8' }))
  link.download = '教学分析-' + props.examId + (props.classId ? '-班级' + props.classId : '') + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
</script>

<style scoped>
.insights, .insights > .toolbar, .report { margin-top: 22px; }
.insights h3 { margin: 0; font-size: 17px; }
.insights p, .insights h4, .insights > h3 { margin: 12px 0; }
.meter { display: flex; align-items: center; gap: 10px; font-variant-numeric: tabular-nums; color: #197661; }
.meter.weak { color: #ae4913; }
.meter span { width: 90px; height: 7px; background: #e5ebf1; border-radius: 4px; }
.meter i { display: block; background: currentColor; height: 100%; border-radius: 4px; }
.prior { display: block; }
.report { padding: 18px; background: #f4f8ff; border-radius: 7px; }
.copy { margin-top: 8px; line-height: 1.85; white-space: pre-wrap; overflow-wrap: anywhere; }
.practice { border-bottom: 1px solid var(--line); padding: 10px 0; }
.practice a { color: var(--accent); font-weight: 600; }
</style>
