<template>
  <div class="paper-work">
    <div class="work-panel">
      <div class="toolbar">
        <h3><select :value="filters.source" aria-label="试题来源" @change="reset($event.target.value)">
          <option value="oj">编程题库</option><option value="bank">独立试题库</option>
        </select> <small class="muted">{{ total }} 道</small></h3>
        <button class="text-action" @click="reset()">重置筛选</button>
      </div>
      <form class="filters" @submit.prevent="search(1)">
        <input v-model.trim="filters.keyword" placeholder="搜索题号或题干" aria-label="题号或标题" />
        <select v-model="filters.kind" aria-label="题型" @change="search(1)">
          <option value="">全部题型</option>
          <option v-for="(name, kind) in types[filters.source]" :key="kind" :value="kind">{{ name }}</option>
        </select>
        <select v-model="filters.difficulty" aria-label="难度" @change="search(1)">
          <option value="">全部难度</option>
          <option v-for="(name, key) in difficulties" :key="key" :value="key">{{ name }}</option>
        </select>
        <select v-model="filters.tag" aria-label="标签" @change="search(1)">
          <option value="">全部标签</option>
          <option v-for="tag in tags" :key="tag" :value="tag">{{ tag }}</option>
        </select>
        <button class="secondary" type="submit">查询</button>
      </form>
      <div class="actions sampling">
        <span>按筛选条件抽取</span>
        <input v-model.number="sampleCount" type="number" min="1" max="100" aria-label="抽题数量" />
        <span>道</span>
        <button class="text-action" :disabled="loading" @click="sample">加入当前卷</button>
      </div>
      <div v-if="loading || !results.length" class="empty">{{ loading ? '正在查询…' : '没有符合筛选条件的试题' }}</div>
      <div v-for="q in results" v-else :key="q.id" class="question-row">
        <div class="summary">
          <button class="text-action name" @click="preview = q">{{ q._id }}　{{ q.title }}</button>
          <small class="muted">{{ typeName(q) }} · {{ difficulties[q.difficulty] || q.difficulty }}　{{ q.tags.join(' · ') }}</small>
          <small v-if="q.invalid" class="warning">{{ q.invalid }}</small>
        </div>
        <button class="secondary" :disabled="!!q.invalid || selected.has(q.id)" @click="add([q])">{{ selected.has(q.id) ? '已选' : '＋ 加入' }}</button>
      </div>
      <div class="actions pages">
        <button class="text-action" :disabled="page === 1 || loading" @click="search(page - 1)">上一页</button>
        <span>{{ page }} / {{ Math.max(1, Math.ceil(total / 10)) }}</span>
        <button class="text-action" :disabled="page * 10 >= total || loading" @click="search(page + 1)">下一页</button>
      </div>
    </div>
    <section class="work-panel">
      <div class="toolbar">
        <h3>已选试题</h3>
        <strong>{{ items.length }} 题 · {{ score }} 分</strong>
      </div>
      <div v-if="kinds.length" class="actions sampling">
        <select v-model="bulkKind" aria-label="批量赋分题型">
          <option value="">按题型赋分</option>
          <option v-for="kind in kinds" :value="kind" :key="kind">{{ kind }}</option>
        </select>
        <input v-model.number="bulkScore" aria-label="每题分值" type="number" min="1" max="10000" /> 分 / 题
        <button class="text-action" :disabled="!kinds.includes(bulkKind)" @click="applyScores">应用到本卷</button>
      </div>
      <p class="muted note">拖动题目或用箭头调整顺序。点击标题预览题面。</p>
      <div v-if="!items.length" class="empty">从两个题库选择试题，可混合组卷</div>
      <div v-for="(item, i) in items" :key="item.problem_id" class="question-row"
           draggable="true" :class="{ over: over === i }"
           @dragstart="dragStart($event, i)" @dragover.prevent="over = i" @drop.prevent="move(drag, i)" @dragend="stopDrag">
        <span class="order">{{ i + 1 }}</span>
        <div class="summary">
          <button v-if="item.question" class="text-action name" @click="preview = item.question">{{ typeName(item.question) }} · {{ item.question.title }}</button>
          <strong v-else class="warning">试题已失效，请移除</strong>
          <details v-if="item.problem_id > 0" draggable="false"><summary>编程题解析（选填）</summary>
            <textarea v-model="item.explanation" maxlength="5000" rows="3" placeholder="成绩公布后可选展示"></textarea>
          </details>
          <small v-if="item.changed" class="warning">题库有更新，请确认新题面</small>
          <div class="actions">
            <button class="text-action" :disabled="!i" @click="move(i, i - 1)">↑ 上移</button>
            <button class="text-action" :disabled="i === items.length - 1" @click="move(i, i + 1)">↓ 下移</button>
            <button class="text-action danger" @click="replace(items.filter(q => q !== item))">移除</button>
          </div>
        </div>
        <label><input v-model.number="item.score" :aria-label="'第' + (i + 1) + '题分值'" type="number" min="1" max="10000" /> 分</label>
      </div>
    </section>
    <el-dialog v-model="showPreview" title="题目预览" width="min(760px, 94vw)" append-to-body>
      <ExamQuestion v-if="preview" :question="preview" :solution="preview.solution" />
    </el-dialog>
  </div>
</template>

<script>
import api from '@oj/api'
import ExamQuestion from './ExamQuestion.vue'
import { types, typeName, difficulties, paperItems, totalScore } from './examPlan'

const emptyFilters = (source = 'oj') => ({ source, kind: '', keyword: '', difficulty: '', tag: '' })
export default {
  components: { ExamQuestion },
  props: { form: Object, paper: Number },
  emits: ['replace'],
  data: () => ({
    types, bulkKind: '', bulkScore: 5, difficulties, filters: emptyFilters(), sampleCount: 3, page: 1, total: 0, tags: [], results: [],
    loading: false, requestNo: 0, preview: null, drag: null, over: null
  }),
  computed: {
    items () { return paperItems(this.form, this.paper) },
    kinds () { return [...new Set(this.items.filter(i => i.question).map(i => typeName(i.question)))] },
    selected () { return new Set(this.items.map(q => q.problem_id)) },
    score () { return totalScore(this.items) },
    showPreview: {
      get () { return !!this.preview },
      set (value) { if (!value) this.preview = null }
    }
  },
  mounted () { this.search(1) },
  methods: {
    typeName,
    applyScores () {
      if (!Number.isInteger(this.bulkScore) || this.bulkScore < 1 || this.bulkScore > 10000) return this.$Message.warning('每题分值应为 1 至 10000 的整数')
      this.items.filter(i => i.question && typeName(i.question) === this.bulkKind).forEach(i => { i.score = this.bulkScore })
    },
    reset (source = this.filters.source) { this.filters = emptyFilters(source); this.tags = []; this.search(1) },
    async search (page) {
      const request = ++this.requestNo
      this.loading = true
      try {
        const { data } = await api.getExamBank({ ...this.filters, page })
        if (request !== this.requestNo) return
        Object.assign(this, { page, results: data.data.results, total: data.data.total, tags: data.data.tags })
      } catch {
        if (request === this.requestNo) this.results = []
      } finally { if (request === this.requestNo) this.loading = false }
    },
    async sample () {
      const paper = this.paper
      const request = ++this.requestNo
      if (!Number.isInteger(this.sampleCount) || this.sampleCount < 1 || this.sampleCount > 100) {
        this.loading = false
        return this.$Message.warning('抽题数量应为 1 至 100 的整数')
      }
      this.loading = true
      try {
        const { data } = await api.getExamBank({ ...this.filters, sample: this.sampleCount, exclude: [...this.selected].join(',') })
        if (request === this.requestNo && paper === this.paper) this.add(data.data.results)
      } catch { /* 接口层提示 */ } finally { if (request === this.requestNo) this.loading = false }
    },
    add (questions) {
      if (questions.some(q => q.invalid)) return this.$Message.warning('抽到未完整配置的题目，请先修订试题库或重新选题')
      if (this.form.problems.length + questions.length > 200) return this.$Message.warning('所有套卷合计最多 200 道题')
      this.replace([...this.items, ...questions.filter(q => !this.selected.has(q.id)).map(question => ({
        problem_id: question.id, question, score: question.default_score || 100, paper_index: this.form.paper_count === 1 ? 0 : this.paper
      }))])
    },
    replace (items) {
      const other = this.form.problems.filter(q => !this.items.includes(q))
      this.$emit('replace', [...other, ...items])
    },
    dragStart (event, index) {
      this.drag = index
      event.dataTransfer.setData('text/plain', String(index))
    },
    stopDrag () { this.drag = this.over = null },
    move (from, to) {
      if (from === null || from === to) return
      const items = [...this.items]
      items.splice(to, 0, items.splice(from, 1)[0])
      this.replace(items)
      this.stopDrag()
    }
  }
}
</script>

<style scoped lang="less">
.paper-work {
  display: grid; grid-template-columns: 1.15fr 1fr; gap: 16px; align-items: start;
  .filters { display: grid; grid-template-columns: minmax(120px, 1.6fr) repeat(3, minmax(0, 1fr)) auto; gap: 6px; margin: 18px 0 10px; }
  .filters select, .filters input { min-width: 0; width: 100%; }
  .summary summary { color: #52647c; font-size: 13px; cursor: pointer; margin: 5px 0; }
  .summary textarea { width: 100%; resize: vertical; }
  .sampling { background: #f5f8fd; padding: 8px 12px; border-radius: 6px; font-size: 13px; }
  input[type=number] { width: 76px; padding: 5px 7px; }
  .question-row { display: flex; align-items: center; gap: 10px; padding: 13px 0; border-bottom: 1px solid #e1e7ef; }
  .question-row[draggable] { cursor: grab; }
  .question-row.over { box-shadow: inset 0 2px #2455af; }
  .order { font-size: 16px; font-weight: 600; min-width: 22px; }
  .summary { min-width: 0; flex: 1; }
  .name { display: block; text-align: left; overflow-wrap: anywhere; font-weight: 600; margin-bottom: 3px; }
  .summary .actions { font-size: 12px; }
  .note { margin: 10px 0; font-size: 13px; }
  .pages { justify-content: center; margin-top: 18px; }
  @media (max-width: 950px) { grid-template-columns: 1fr; }
  @media (max-width: 600px), (min-width: 951px) and (max-width: 1120px) { .filters { grid-template-columns: 1fr 1fr; } }
}
</style>
