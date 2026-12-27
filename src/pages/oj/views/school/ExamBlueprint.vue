<template>
  <section class="blueprint">
    <div class="toolbar">
      <div>
        <h3>按规则组卷</h3>
        <span class="muted">从两类题库随机抽题，生成后仍可手动调整。</span>
      </div>
      <button class="text-action" :aria-expanded="open" @click="toggle">{{ open ? '收起规则' : '设置抽题规则' }}</button>
    </div>
    <form v-if="open" @submit.prevent="generate">
      <datalist id="assembly-topics"><option v-for="tag in topics" :key="tag" :value="tag" /></datalist>
      <div v-for="(q, i) in rules" :key="i" class="quota">
        <label>题型<select v-model="q.kind"><option v-for="(label, k) in kinds" :key="k" :value="k">{{ label }}</option></select></label>
        <label>知识点<input v-model.trim="q.topic" list="assembly-topics" placeholder="不限" maxlength="128" /></label>
        <label>难度<select v-model="q.difficulty"><option value="">不限</option>
          <option v-for="(name, k) in difficulties" :key="k" :value="k">{{ name }}</option></select></label>
        <label>每套题数<input v-model.number="q.count" type="number" required min="1" max="200" /></label>
        <label>每题分值<input v-model.number="q.score" type="number" required min="1" max="10000" /></label>
        <button type="button" class="text-action danger" :disabled="rules.length === 1" @click="rules.splice(i, 1)">移除</button>
      </div>
      <div class="actions">
        <button type="button" class="text-action" @click="rules.push(quota())">＋ 添加规则</button>
        <label v-if="form.paper_count > 1"><input v-model="distinct" type="checkbox" /> 不同套卷之间也不重复抽题</label>
      </div>
      <div class="toolbar summary">
        <div>每套 <b>{{ count }}</b> 题 · <b>{{ score }}</b> 分
          <span class="muted">　共 {{ form.paper_count }} 套，合计 {{ count * form.paper_count }} / 200 题</span>
        </div>
        <button type="submit" class="class-submit" :disabled="busy || count * form.paper_count > 200">{{ busy ? '抽题中…' : '生成试卷' }}</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </form>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import api from '@oj/api'
import { types, difficulties } from './examPlan'

const props = defineProps({ form: { type: Object, required: true } })
const emit = defineEmits(['generated'])
const kinds = { ...types.oj, code_blank: '编程填空题', ...types.bank }
const quota = () => ({ kind: 'choice', topic: '', difficulty: '', count: 1, score: 5 })
const rules = ref([quota()])
const count = computed(() => rules.value.reduce((n, q) => n + Number(q.count), 0))
const score = computed(() => rules.value.reduce((n, q) => n + q.score * q.count, 0))
const open = ref(false)
const busy = ref(false)
const distinct = ref(false)
const topics = ref([])
const error = ref('')

async function toggle () {
  open.value = !open.value
  if (open.value && !topics.value.length) {
    try { topics.value = (await api.getAssemblyTopics()).data.data } catch { /* 仍可手填知识点 */ }
  }
}

async function generate () {
  if (busy.value) return
  error.value = ''
  busy.value = true
  const form = props.form
  try {
    const result = await api.assembleExam({ class_ids: form.class_ids, paper_count: form.paper_count,
      distinct: distinct.value && form.paper_count > 1, quotas: rules.value })
    if (form.problems.length) {
      try {
        await ElMessageBox.confirm('将替换全部套卷中的题目、分值和解析，是否继续？', '替换当前试卷', {
          confirmButtonText: '替换全部', cancelButtonText: '保留原卷', type: 'warning'
        })
      } catch { return }
    }
    emit('generated', result.data.data)
    ElMessage.success('已生成 ' + form.paper_count + ' 套试卷，请核对后保存')
  } catch (e) {
    error.value = typeof e?.data?.data === 'string' ? e.data.data : '抽题失败，原试卷已保留。'
  } finally { busy.value = false }
}
</script>

<style scoped>
.blueprint { margin-bottom: 16px; border: 1px solid #ceddf5; border-radius: 8px; background: #f6f9ff; padding: 15px 18px; }
.blueprint h3 { margin: 0 0 3px; font-size: 16px; }
.quota { display: grid; grid-template-columns: 1.25fr 2fr 1fr 1fr 1fr auto; align-items: end; gap: 10px; margin: 14px 0; }
.quota input, .quota select { display: block; margin-top: 5px; color: var(--ink); border: 1px solid #ced7e5; border-radius: 5px; width: 100%; height: 34px; padding: 0 8px; background: white; }
.quota label { min-width: 0; }
.quota button { height: 34px; }
.summary { border-top: 1px solid #dce5f5; padding-top: 12px; margin-top: 14px; }
[role=alert] { color: #a53b20; }
@media (max-width: 780px) { .quota { grid-template-columns: repeat(2,minmax(0,1fr)); } }
</style>
