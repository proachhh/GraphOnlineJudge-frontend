<template>
  <section class="case-panel" :style="{ '--case-size': fontSize + 'px' }">
    <div class="case-toolbar">
      <strong>测试用例</strong>
      <div class="case-tabs">
        <button v-for="(item, i) in cases" :key="i" type="button" :aria-pressed="i === index"
                @click="index = i">Case {{ i + 1 }}</button>
        <button type="button" aria-label="新增测试用例" title="新增测试用例" @click="add">＋</button>
        <button v-if="current.custom && cases.length > 1" type="button" aria-label="移除当前用例"
                @click="remove">−</button>
      </div>
      <button v-if="!externalRun" type="button" class="run" :disabled="busy || disabled" @click="run">{{ busy ? '运行中…' : '运行自测' }}</button>
    </div>
    <div class="case-grid">
      <label>输入
        <textarea v-model="current.input" spellcheck="false" :rows="Math.max(2, Math.min(5, current.input.trimEnd().split('\n').length))" placeholder="输入测试数据"
                  @input="current.result = null"></textarea>
      </label>
      <div><span>运行结果
        <small v-if="current.result?.success">{{ current.result.time_cost }} ms · {{ (current.result.memory_cost / 1048576).toFixed(2) }} MB</small></span>
        <pre :class="{ error: current.result && !current.result.success }">{{ current.result ? current.result.text : '运行后在此查看输出' }}</pre>
      </div>
    </div>
    <details class="expected" v-if="!current.custom && current.input === samples[index]?.input">
      <summary>样例输出</summary><pre>{{ samples[index].output }}</pre>
    </details>
  </section>
</template>

<script>
import api from '@oj/api'

const emptyCase = () => ({ input: '', result: null, custom: true })

export default {
  emits: ['running'],
  props: {
    externalRun: Boolean,
    problem: { type: Object, required: true },
    code: String, language: String, disabled: Boolean,
    fontSize: { type: Number, default: 16 }
  },
  data: () => ({ index: 0, cases: [], busy: false }),
  computed: {
    samples () { return this.problem.samples || [] },
    current () { return this.cases[this.index] }
  },
  watch: {
    samples: {
      immediate: true,
      handler (samples) {
        this.index = 0
        this.cases = samples.length ? samples.map(s => ({ input: s.input || '', result: null })) : [emptyCase()]
      }
    },
    code: 'invalidate',
    language: 'invalidate'
  },
  beforeUnmount () {
    if (this.busy) this.$emit('running', false)
  },
  methods: {
    invalidate () { for (const c of this.cases) c.result = null },
    add () {
      this.index = this.cases.push(emptyCase()) - 1
      this.$nextTick(() => this.$el.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    },
    remove () {
      this.cases.splice(this.index, 1)
      this.index = Math.min(this.index, this.cases.length - 1)
    },
    async run () {
      if (this.busy || this.disabled) return
      const item = this.current
      const { code, language } = this
      const input = item.input
      if (!code?.trim() || !language) {
        item.result = { text: '请先填写代码并选择语言' }
        return
      }
      const parts = this.problem.template_parts?.[language]
      const source = parts ? [parts.prepend, code, parts.append].join('\\n') : code
      this.busy = true
      this.$emit('running', true)
      item.result = null
      let result
      try {
        const { data } = await api.selfTest({ code: source, language, input })
        result = data.error ? { text: data.data || '运行失败' }
          : { ...data.data, success: true, text: data.data.output || '（无输出）' }
      } catch (err) {
        const msg = err?.data?.data || err?.response?.data?.data
        result = { text: typeof msg === 'string' ? msg : '自测失败，请稍后重试' }
      } finally {
        this.busy = false
        this.$emit('running', false)
      }
      if (item.input === input && code === this.code && language === this.language) item.result = result
    }
  }
}
</script>

<style scoped>
.case-panel { min-width: 0; flex: 1; font-size: 13px; color: #475569; text-align: left; }
.case-toolbar, .case-tabs { display: flex; align-items: center; gap: 6px; }
.case-toolbar { margin-bottom: 6px; white-space: nowrap; }
.case-tabs { flex: 1; min-width: 0; overflow-x: auto; }
.case-panel button { flex: none; font: inherit; border: 0; background: transparent; padding: 5px 10px; color: #334155; border-radius: 6px; cursor: pointer; }
.case-panel button[aria-pressed=true], .case-panel button:hover { background: #eaf2ff; color: #174bb3; }
.case-panel .run { background: #225ec8; color: white; }
.case-panel .run:hover { background: #164799; color: white; }
.case-panel button:disabled { cursor: default; opacity: .55; }
.case-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(155px,100%),1fr)); gap: 12px; }
.case-grid > * { min-width: 0; }
.case-panel textarea, .case-panel pre { display: block; box-sizing: border-box; width: 100%; min-height: 60px; margin: 3px 0; padding: 7px 10px; overflow: auto; border: 1px solid #e6ebf2; border-radius: 6px; color: #192d47; background: #f4f7fb; font: var(--case-size)/1.35 Consolas, "Liberation Mono", monospace; white-space: pre; }
.case-panel textarea { resize: vertical; }
.case-grid > * { display: flex; flex-direction: column; }
.case-grid pre, .case-grid textarea { flex: 1 0 auto; max-height: 190px; }
.case-grid small { color: #597089; }
.case-panel .expected { margin-top: 4px; color: #35609b; }
.case-panel .case-tabs button { padding: 4px 9px; }
.case-panel .case-tabs [aria-pressed=true] { font-weight: 600; }
.case-panel .case-tabs { scrollbar-width: thin; }
.case-panel .error { color: #b42318; white-space: pre-wrap; }
.case-panel summary { cursor: pointer; }
</style>
