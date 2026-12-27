<template>
  <article class="paper-question">
    <h3>{{ label }}{{ typeName(question) }} · {{ question.bank_question ? question._id : question.title }}<span v-if="score" class="badge">{{ score }} 分</span></h3>
    <template v-if="question.bank_question">
      <p v-katex class="answer-text">{{ question.description }}</p>
      <p v-katex v-for="c in question.choices" :key="c.key" class="answer-text">{{ c.key }}. {{ c.text }}</p>
    </template>
    <template v-else>
      <p class="muted">{{ question.time_limit }} ms　{{ question.memory_limit }} MB　{{ question.languages.join(' / ') }}</p>
      <template v-for="part in sections" :key="part.key">
        <section v-if="question[part.key]">
          <h4>{{ part.label }}</h4>
          <div v-html="processMathContent(question[part.key])"></div>
        </section>
      </template>
      <div v-for="(sample, i) in question.samples" :key="i" class="samples">
        <div><h4>样例输入 {{ i + 1 }}</h4><pre>{{ sample.input }}</pre></div>
        <div><h4>样例输出 {{ i + 1 }}</h4><pre>{{ sample.output }}</pre></div>
      </div>
      <section v-if="question.hint"><h4>提示</h4><div v-html="processMathContent(question.hint)"></div></section>
      <template v-if="['function', 'fill_blank'].includes(question.problem_type)">
        <section v-for="lang in question.languages" :key="lang">
          <h4>{{ lang }} 模板</h4><pre>{{ (question.template_parts?.[lang]?.prepend || '') + question.template[lang] + (question.template_parts?.[lang]?.append || '') }}</pre>
        </section>
      </template>
    </template>
    <section v-if="submitted" class="response"><h4>作答内容</h4><p class="answer-text">{{ format(value) || '未作答' }}</p></section>
    <section v-if="solution && (question.bank_question || solution.explanation)" class="key">
      <h4 v-if="question.bank_question">参考答案</h4>
      <p v-if="question.bank_question" class="answer-text">{{ format(solution.answer) || '由教师评阅' }}</p>
      <template v-if="solution.explanation"><h4>解析</h4><p class="answer-text">{{ solution.explanation }}</p></template>
    </section>
  </article>
</template>

<script>
import { processMathContent } from '@oj/components/problemMath'
import { typeName } from './examPlan'
export default {
  methods: {
    typeName, processMathContent,
    format (v) {
      if (!Array.isArray(v)) return v
      return this.question.problem_type === 'fill_blank' ? v.map((s, i) => (i + 1) + '. ' + (s || '未填')).join('\n') : v.join('、')
    }
  },
  props: { solution: Object, value: [String, Array], submitted: Boolean, question: { type: Object, required: true }, label: String, score: [Number, String] },
  data: () => ({
    sections: [
      { key: 'description', label: '题目描述' },
      { key: 'input_description', label: '输入描述' },
      { key: 'output_description', label: '输出描述' }
    ]
  })
}
</script>

<style scoped lang="less">
.paper-question {
  color: #172d4e; font-size: 14px; line-height: 1.75; overflow-wrap: anywhere;
  h3 { font-size: 18px; margin: 0 0 6px; }
  .key, .response { margin: 10px 0; padding: 10px 14px; border-radius: 6px; background: #eef5ff; h4 { margin: 0; } }
  .key { background: #edf8f1; }
  .answer-text { white-space: pre-wrap; }
  .badge { margin-left: 12px; }
  h4 { margin: 18px 0 6px; }
  .samples { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px),1fr)); gap: 12px; }
  pre { background: #f5f7fb; padding: 12px; white-space: pre-wrap; border-radius: 6px; }
  :deep(img) { max-width: 100%; }
  section { overflow-x: auto; }
}
</style>
