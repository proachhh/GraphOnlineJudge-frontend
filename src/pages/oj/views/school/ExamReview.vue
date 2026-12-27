<template>
  <el-dialog :model-value="true" title="批阅答卷" width="min(980px, 96vw)" top="5vh" append-to-body
             :close-on-click-modal="false" :show-close="!busy" :close-on-press-escape="!busy" @close="$emit('close')">
    <div class="school-page embedded review">
      <div class="toolbar">
        <div>
          <h3>{{ row.real_name || row.username }} <span class="muted">{{ row.student_id }}</span></h3>
          <span class="muted">卷 {{ row.paper_index }} · 总分 {{ row.total_score }} / {{ row.max_score }}</span>
        </div>
        <select v-model="pid" aria-label="选择题目" :disabled="busy" @change="load()">
          <option v-for="q in questions" :key="q.problem_id" :value="q.problem_id">{{ q._id }} · {{ q.title }}（{{ q.score }} 分）</option>
        </select>
      </div>
      <div v-if="loading" class="empty">正在加载提交…</div>
      <div v-else-if="!detail" class="empty">加载失败，<button class="text-action" @click="load()">重试</button></div>
      <div v-else class="layout">
        <section>
          <template v-if="detail.written">
            <ExamQuestion v-bind="detail.written" submitted />
            <small class="muted" v-if="detail.written.saved_at">最后作答 {{ detail.written.saved_at }}</small>
          </template>
          <div v-else-if="detail.answer">
            <select :value="detail.answer.id" aria-label="选择提交" :disabled="busy" @change="load($event.target.value)">
              <option v-for="(a, i) in detail.attempts" :key="a.id" :value="a.id">
                第 {{ detail.attempts.length - i }} 次 · {{ a.time }} · {{ verdict(a.result) }} {{ a.is_late ? ' · 迟交' : '' }}
              </option>
            </select>
            <div class="toolbar code-tools">
              <strong>{{ detail.answer.language }}</strong>
              <span>{{ verdict(current.result) }} · 本次机判 {{ current.score }} / {{ question.score }}</span>
            </div>
            <pre tabindex="0"><code>{{ detail.answer.code }}</code></pre>
          </div>
          <div v-else class="empty">该题未提交代码</div>
        </section>
        <section>
          <div class="grading">
            <div class="toolbar">
              <strong>本题得分</strong>
              <span v-if="detail.grade.adjusted" class="badge">已调分</span>
            </div>
            <div class="points"><b>{{ marking ? '待阅' : detail.grade.score }}</b> / {{ question.score }} 分</div>
            <p v-if="!marking" class="muted">{{ detail.grade.manual ? '初评分' : '机判计分' }} {{ detail.grade.auto_score }} 分</p>
            <p v-if="locked" class="note">{{ locked }}</p>
            <form v-else @submit.prevent="save(marking ? 'mark' : 'adjust')">
              <label>{{ marking ? '本题评分' : '调整后分数' }}<input v-model.number="points" type="number" min="0" :max="question.score" step="1" required /></label>
              <label>{{ marking ? '评分说明（选填）' : '修改原因' }}<textarea v-model.trim="reason" rows="3" maxlength="500" placeholder="填写依据，将记入修改记录" :required="!marking"></textarea></label>
              <div class="actions">
                <button class="class-submit" :disabled="busy || (!marking && !reason) || !valid">{{ marking ? '保存评分' : '保存调分' }}</button>
                <button v-if="detail.grade.adjusted" type="button" class="text-action" :disabled="busy || !reason" @click="save('restore')">{{ detail.grade.manual ? '恢复初评分' : '恢复机判' }}</button>
              </div>
            </form>
          </div>
          <h4>修改记录</h4>
          <p v-if="!detail.history.length" class="muted">暂无调分记录</p>
          <article v-for="(e, i) in detail.history" :key="i">
            <strong>{{ e.old_score == null ? '' : e.old_score + ' → ' }}{{ e.new_score }} 分 · {{ ({ mark: '首次评分', adjust: '调分', restore: '恢复原分' })[e.action] }}</strong>
            <p>{{ e.reason }}</p>
            <small class="muted">{{ e.actor }} · {{ e.created_at }}</small>
          </article>
        </section>
      </div>
    </div>
  </el-dialog>
</template>

<script>
import api from '@oj/api'
import ExamQuestion from './ExamQuestion.vue'

export default {
  components: { ExamQuestion },
  props: {
    examId: [String, Number], classId: [String, Number], book: Object, row: Object, initial: Number
  },
  emits: ['close', 'saved'],
  data () {
    return { pid: this.initial, detail: null, points: '', reason: '', seq: 0, loading: true, busy: false }
  },
  computed: {
    questions () {
      return this.book.problems.filter(q => (!q.paper_index || q.paper_index === this.row.paper_index) &&
        (!q.bank_question || this.book.phase !== 'running'))
    },
    question () { return this.questions.find(q => q.problem_id === this.pid) },
    current () { return this.detail.attempts.find(a => a.id === this.detail.answer.id) },
    marking () { return this.detail?.grade.manual && this.detail.grade.pending },
    locked () {
      if (this.detail.revision !== this.book.revision) return '成绩已更新，请关闭窗口并刷新成绩单。'
      if (this.book.phase === 'archived') return '成绩已归档，仅可查阅。'
      if (this.book.score_public) return '成绩已公布，需先撤回才能修改。'
      if (!['grading', 'ended'].includes(this.book.phase)) return '最终截止后开放调分。'
      if (!this.detail.grade.submission_count) return '未提交的题目无法调分。'
      return this.detail.grade.pending && !this.marking ? '该题仍有提交待判。' : ''
    },
    valid () {
      return Number.isInteger(this.points) && this.points >= 0 && this.points <= this.question.score &&
        (this.marking || ![this.detail.grade.score, this.detail.grade.auto_score].includes(this.points))
    }
  },
  mounted () { this.load() },
  methods: {
    verdict (n) {
      return ({ '-2': '编译错误', '-1': '答案错误', 0: '通过', 1: '超时', 2: '超时', 3: '内存超限',
        4: '运行错误', 5: '系统错误', 6: '待判', 7: '判题中', 8: '部分通过' })[n] || '未知'
    },
    async load (submissionId) {
      const seq = ++this.seq
      this.loading = true
      try {
        const res = await api.getExamReview({ exam_id: this.examId, class_id: this.classId || undefined,
          user_id: this.row.user_id, problem_id: this.pid, submission_id: submissionId })
        if (seq !== this.seq) return
        this.detail = res.data.data
        if (!submissionId) {
          this.points = this.marking ? '' : this.detail.grade.score
          this.reason = ''
        }
      } catch {
        if (seq === this.seq) this.detail = null
      } finally {
        if (seq === this.seq) this.loading = false
      }
    },
    async save (action) {
      if (this.busy || this.locked || (!this.marking && !this.reason) || (action !== 'restore' && !this.valid)) return
      this.busy = true
      try {
        await api.updateExamGrade({ action, exam_id: this.examId, revision: this.detail.revision,
          user_id: this.row.user_id, problem_id: this.pid, reason: this.reason,
          score: action !== 'restore' ? this.points : undefined }, this.classId)
        this.$Message.success(({ mark: '评分已保存', restore: '已恢复原分', adjust: '调分已保存' })[action])
        this.$emit('saved')
      } catch { /* 接口层提示 */ } finally { this.busy = false }
    }
  }
}
</script>

<style lang="less" scoped>
.review select, input, textarea {
  width: 100%; border: 1px solid #cad5e5; background: white; border-radius: 6px; padding: 8px 10px; font: inherit; color: var(--ink);
}
.review > .toolbar select { width: min(380px, 100%); }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 278px; gap: 20px; margin-top: 18px; }
.layout section { min-width: 0; }
.code-tools { margin: 12px 0 8px; }
pre { background: #15243a; color: #eef5ff; border-radius: 7px; padding: 18px; min-height: 300px; max-height: 56vh; overflow: auto; tab-size: 4; }
code { font: 14px/1.7 Consolas, monospace; white-space: pre; }
.grading { padding: 15px; background: #f4f7fc; border-radius: 8px; }
.points b { font-size: 28px; }
.note { color: #8a5514; margin-top: 12px; }
label { display: block; margin: 12px 0; }
input, textarea { margin-top: 4px; resize: vertical; }
h4 { margin: 16px 0 8px; }
article { padding: 8px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
@media (max-width: 760px) { .layout { grid-template-columns: 1fr; } pre { min-height: 140px; max-height: 38vh; } }
</style>
