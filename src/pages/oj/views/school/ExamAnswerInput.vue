<template>
  <div class="exam-answer">
    <template v-if="question.choices?.length">
      <p>{{ multi ? '可选择多项，全部选对得分。' : '请选择一项。' }}</p>
      <label v-for="c in question.choices" :key="c.key" :class="{ selected: selected(c.key) }">
        <input :type="multi ? 'checkbox' : 'radio'" name="exam-option" :checked="selected(c.key)" @change="choose(c.key)" />
        <b>{{ c.key }}.</b> <span v-katex>{{ c.text }}</span>
      </label>
      <button @click="change(multi ? [] : '')">清除选择</button>
    </template>
    <template v-else-if="question.problem_type === 'short_answer'">
      <textarea aria-label="简答题答案" placeholder="请在此作答" :value="answer || ''" maxlength="20000"
                @input="change($event.target.value)"></textarea>
      <small>{{ answer?.length || 0 }} / 20000</small>
    </template>
    <template v-else-if="question.bank_question">
      <label v-for="n in question.blank_count" :key="n">第 {{ n }} 空
        <input type="text" maxlength="3000" :value="answer?.[n - 1] || ''" @input="fill(n - 1, $event.target.value)" />
      </label>
    </template>
    <template v-else>
      <p>{{ language }} · 填写全部空位后提交判题</p>
      <pre><template v-for="(text, i) in parts" :key="i">{{ text }}<input
        v-if="i < parts.length - 1" type="text" :aria-label="'代码空位 ' + (i + 1)" :placeholder="'第 ' + (i + 1) + ' 空'"
        :value="answer?.[i] || ''" :size="Math.max(9, answer?.[i]?.length || 0)" spellcheck="false"
        maxlength="200" @input="fill(i, $event.target.value)" /></template></pre>
    </template>
  </div>
</template>

<script>
export default {
  props: { question: Object, value: String, language: String },
  emits: ['change'],
  computed: {
    answer () {
      try { return JSON.parse(this.value) } catch { return null }
    },
    multi () { return this.question.problem_type === 'multiple_choice' },
    parts () { return (this.question.template[this.language] || '').split(/_{3,}/) }
  },
  methods: {
    change (value) { this.$emit('change', JSON.stringify(value)) },
    selected (key) { return this.multi ? this.answer?.includes(key) : this.answer === key },
    choose (key) {
      if (!this.multi) return this.change(key)
      const keys = new Set(this.answer || [])
      if (keys.has(key)) keys.delete(key)
      else keys.add(key)
      this.change([...keys].sort())
    },
    fill (i, value) {
      const count = this.question.bank_question ? this.question.blank_count : this.parts.length - 1
      this.change(Array.from({ length: count }, (_, j) => i === j ? value : this.answer?.[j] || ''))
    }
  }
}
</script>

<style scoped lang="less">
.exam-answer {
  padding: 16px; line-height: 1.65; height: 100%; box-sizing: border-box;
  button { color: #245db4; background: white; border: 1px solid #cfdaeb; padding: 5px 10px;
    border-radius: 5px; cursor: pointer; font: inherit; font-size: .88em; }
  button:hover { background: #f1f6ff; }
  p { color: #576879; margin-bottom: 14px; }
  label { display: flex; align-items: baseline; gap: 10px; border: 1px solid #d8e0eb; border-radius: 7px;
    margin-bottom: 12px; padding: 12px; cursor: pointer; overflow-wrap: anywhere; white-space: pre-wrap; }
  input { accent-color: #2465be; flex-shrink: 0; }
  label.selected { border-color: #578cdb; background: #f0f6ff; }
  textarea, input[type=text] { padding: 8px; line-height: 1.6; font: inherit; border: 1px solid #bbcadd;
    border-radius: 5px; color: inherit; box-sizing: border-box; }
  label input[type=text] { flex: 1; min-width: 0; }
  textarea { display: block; width: 100%; min-height: 120px; height: calc(100% - 30px); resize: vertical; }
  pre { font: 15px/2.5 monospace; tab-size: 4; }
  pre input[type=text] { padding: 3px 6px; line-height: 1.45; background: #eff6ff; color: #154c91; }
}
</style>
