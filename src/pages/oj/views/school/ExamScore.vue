<template>
  <section class="school-page gradebook" :class="{ embedded }">
    <header class="toolbar">
      <button class="text-action" @click="embedded ? $emit('back') : $router.back()">← 返回</button>
      <div class="actions">
        <button class="text-action" :disabled="loading || busy" @click="load">刷新</button>
        <template v-if="book?.is_teacher">
          <button v-if="book.can_makeup" class="secondary" :disabled="loading || busy" @click="openMakeup">安排补考</button>
          <button class="secondary" @click="exportCsv">导出 CSV</button>
          <button v-if="book.can_release && ['ended', 'scored'].includes(book.phase)"
                  class="class-submit" :disabled="loading || busy" @click="release">
            {{ book.score_public ? '撤回成绩' : '公布成绩' }}
          </button>
        </template>
      </div>
    </header>
    <div v-if="!book" class="empty">{{ loading ? '正在加载成绩…' : '无法查看成绩，请确认权限后重试。' }}</div>
    <template v-else>
      <header class="heading">
        <h2>{{ book.title }}</h2>
        <div class="meta-row">
          <span class="badge" :class="book.score_public ? 'running' : 'pending'">{{ phase }}</span>
          <span>{{ homework ? '作业' : '考试' }} · {{ book.rule_type }} · {{ book.paper_count }} 套卷</span>
          <span v-if="book.is_teacher && scopeId" class="muted">当前班级</span>
          <span v-else-if="book.is_teacher" class="muted">所管理班级</span>
        </div>
      </header>
      <template v-if="book.is_teacher">
        <div v-if="tab !== 'live'" class="overview">
          <span>已入场 <b>{{ book.stats.attended }} / {{ book.stats.count }}</b></span>
          <span>缺考 <b>{{ book.stats.absent }}</b></span>
          <span>待判 <b>{{ book.stats.pending }}</b></span>
          <span>迟交 <b>{{ book.stats.late }}</b></span>
          <span v-if="book.phase !== 'archived'" class="muted">{{ releaseHint }}</span>
        </div>
        <nav class="tabs">
          <button v-for="t in tabs" :key="t[0]" :class="{ selected: tab === t[0] }" @click="tab = t[0]">{{ t[1] }}</button>
        </nav>
        <template v-if="tab === 'rows'">
          <div class="toolbar filters">
            <div class="actions">
              <input v-model.trim="keyword" type="search" aria-label="搜索考生" placeholder="搜索姓名、学号或用户名" />
              <select v-model="filter" aria-label="筛选状态">
                <option value="">全部状态</option>
                <option v-for="(name, id) in filters" :key="id" :value="id">{{ name }}</option>
              </select>
              <select v-if="book.paper_count > 1" v-model="paper" aria-label="筛选套卷">
                <option :value="0">全部套卷</option>
                <option v-for="n in book.paper_count" :key="n" :value="n">卷 {{ n }}</option>
              </select>
            </div>
            <span class="muted">共 {{ rows.length }} 人 · 点击单题分数查看答卷</span>
          </div>
          <div class="table-wrap">
            <table class="roster">
              <thead><tr>
                <th v-if="!homework">排名</th><th>考生 / 学号</th><th>状态</th>
                <th v-if="book.paper_count > 1">套卷</th><th>总分</th>
                <th v-if="acmRank">用时含罚时</th>
                <th v-for="q in questions" :key="keyFor(q)" :title="q.title">
                  {{ q.paper_index ? '卷' + q.paper_index + ' · ' : '' }}{{ q._id }}<small>{{ q.score }} 分</small>
                </th>
                <th>代码提交</th><th>操作</th>
              </tr></thead>
              <tbody>
                <tr v-for="r in rows" :key="r.user_id">
                  <td v-if="!homework">{{ r.rank ?? '—' }}</td>
                  <td><strong>{{ r.real_name || r.username }}</strong><small>{{ [r.student_id, r.real_name && r.username].filter(Boolean).join(' · ') }}</small></td>
                  <td>
                    <span class="badge" :class="badge(r)">{{ filters[r.state] }}</span>
                    <span v-if="r.is_late" class="badge pending">迟交</span>
                  </td>
                  <td v-if="book.paper_count > 1">{{ r.paper_index ?? '—' }}</td>
                  <td><b>{{ r.has_participation ? r.total_score : '—' }}</b><small v-if="r.pending">暂计</small></td>
                  <td v-if="acmRank">{{ r.has_participation ? duration(r.rank_time) : '—' }}</td>
                  <td v-for="q in questions" :key="keyFor(q)">
                    <button v-if="applies(r, q)" class="text-action" @click="review(r, q)">
                      {{ cellText(r.problems[q.problem_id], q) }}
                      <small v-if="r.problems[q.problem_id].adjusted" class="changed">已调</small>
                    </button>
                    <span v-else class="muted">—</span>
                  </td>
                  <td>{{ r.submission_count }}</td>
                  <td>
                    <button v-if="r.has_participation" class="text-action" @click="review(r)">阅卷</button>
                    <span v-else class="muted">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <div v-if="!rows.length" class="empty">没有符合条件的考生</div>
          </div>
          <p class="foot muted">{{ rule }} 缺考、未入场及待判不参与排名。导出包含当前范围内的全部考生。</p>
        </template>
        <ExamLive v-else-if="tab === 'live'" :key="context" :exam-id="eid" :class-id="scopeId" @changed="load" />
        <ExamInsights v-else-if="tab === 'insights'" :key="seq" :exam-id="eid" :class-id="scopeId" :phase="book.phase" teacher />
        <GradeAnalysis v-else-if="tab === 'stats'" :stats="book.stats" />
        <template v-else-if="tab === 'monitor'">
          <div v-if="!logs?.length" class="empty">{{ logs == null ? '正在读取监考记录…' : logs === false ? '监考记录加载失败，请刷新重试。' : '暂无监考记录' }}</div>
          <div v-else class="table-wrap">
            <table><thead><tr><th>用户名</th><th>事件</th><th>详情</th><th>时间</th></tr></thead>
              <tbody><tr v-for="(e, i) in logs" :key="i">
                <td>{{ e.username }}</td><td>{{ events[e.event_type] || e.event_type }}</td>
                <td>{{ e.detail || '—' }}</td><td>{{ e.create_time }}</td>
              </tr></tbody>
            </table>
          </div>
        </template>
        <template v-else>
          <div v-if="!book.release_events.length" class="empty">暂无手动公布或撤回记录</div>
          <div v-else class="table-wrap">
            <table><thead><tr><th>操作</th><th>操作人</th><th>时间</th></tr></thead>
              <tbody><tr v-for="(e, i) in book.release_events" :key="i">
                <td>{{ e.action === 'publish' ? '公布成绩' : '撤回成绩' }}</td><td>{{ e.actor }}</td><td>{{ e.created_at }}</td>
              </tr></tbody>
            </table>
          </div>
        </template>
        <el-dialog v-model="makeup" title="安排补考" width="min(540px, 94vw)" append-to-body>
          <div class="school-page embedded">
            <p>已预选缺考和得分低于 60% 的学生，可修改。补考需重新组卷，成绩独立保留。</p>
            <div style="overflow: auto; max-height: 43vh; margin: 16px 0">
              <label v-for="r in book.rows" :key="r.user_id" style="display: block; padding: 8px">
                <input type="checkbox" v-model="selectedUsers" :value="r.user_id" />
                {{ r.real_name || r.username }} · {{ r.student_id || r.username }}　{{ r.has_participation ? r.total_score + ' / ' + r.max_score : '缺考' }}
              </label>
            </div>
            <button class="class-submit" :disabled="busy || !selectedUsers.length" @click="createMakeup">创建补考草稿（{{ selectedUsers.length }} 人）</button>
          </div>
        </el-dialog>
        <ExamReview v-if="selection" :row="selection.row" :initial="selection.pid" :book="book" :exam-id="eid"
                    :class-id="scopeId" @close="selection = null" @saved="selection = null; load()" />
      </template>
      <div v-else-if="!book.score_public" class="empty">
        <strong>{{ book.score_state === 'withdrawn' ? '成绩已撤回' : '成绩尚未公布' }}</strong>
        <span v-if="book.rank">当前排名 第 {{ book.rank }} 名</span>
        <span v-else>请等待教师公布或到达公布时间。</span>
      </div>
      <div v-else-if="book.state === 'absent'" class="empty">本场缺考，无成绩和排名。</div>
      <template v-else>
        <div class="overview">
          <span>我的成绩 <b>{{ book.total_score }} / {{ book.max_score }}</b></span>
          <span v-if="!homework">{{ scopeId ? '班级' : '考试' }}排名 <b>{{ book.rank ?? '—' }}</b></span>
          <span v-if="acmRank">用时含罚时 <b>{{ duration(book.rank_time) }}</b></span>
          <span>代码提交 <b>{{ book.submission_count }}</b></span>
          <span v-if="book.is_late" class="badge pending">迟交</span>
        </div>
        <div class="table-wrap">
          <table><thead><tr><th>题目</th><th>满分</th><th>初评</th><th>最终得分</th><th>作答</th><th v-if="book.solutions">复习</th></tr></thead>
            <tbody><tr v-for="q in studentQuestions" :key="keyFor(q)">
              <td>{{ q._id }} · {{ q.title }}</td><td>{{ q.score }}</td>
              <td>{{ q.bank_question ? (q.info.manual ? '人工' : '自动') : q.info.ac ? '已通过' : q.info.submission_count ? '未通过' : '未提交' }} · {{ q.info.auto_score }} 分</td>
              <td><b>{{ q.info.score }}</b> <span v-if="q.info.adjusted" class="badge">教师调整</span></td>
              <td>{{ q.bank_question ? (q.info.submission_count ? '已作答' : '未作答') : q.info.submission_count + ' 次提交' }} <span v-if="q.info.is_late" class="badge pending">迟交</span></td>
              <td v-if="book.solutions">
                <button v-if="book.solutions[q.problem_id]" class="text-action" @click="solution = book.solutions[q.problem_id]">查看解析</button>
                <span v-else>—</span>
              </td>
            </tr></tbody>
          </table>
        </div>
        <el-dialog :model-value="!!solution" title="答案与解析" append-to-body width="min(750px, 94vw)" @close="solution = null">
          <ExamQuestion v-if="solution" v-bind="solution" :submitted="!!solution.question.bank_question" />
        </el-dialog>
        <p class="foot muted">{{ rule }}</p>
        <ExamInsights :key="seq" :exam-id="eid" :class-id="scopeId" :phase="book.phase" />
      </template>
    </template>
  </section>
</template>

<script>
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'
import ExamLive from './ExamLive.vue'
import ExamInsights from './ExamInsights.vue'
import GradeAnalysis from './GradeAnalysis.vue'
import ExamQuestion from './ExamQuestion.vue'
import ExamReview from './ExamReview.vue'
import { phases } from './examPlan'
import './classroom.less'

export default {
  name: 'ExamScore',
  components: { ExamLive, ExamInsights, ExamQuestion, GradeAnalysis, ExamReview },
  props: { embedded: Boolean, startLive: Boolean, classId: [Number, String], examId: [Number, String] },
  emits: ['back', 'create-exam'],
  data: () => ({
    makeup: false, selectedUsers: [], solution: null,
    tab: 'rows', book: null, logs: null, busy: false, loading: true, seq: 0, keyword: '', filter: '', paper: 0, selection: null,
    filters: { working: '作答中', submitted: '已交卷', closed: '已封卷', not_entered: '未入场', pending: '待判', absent: '缺考', is_late: '迟交', adjusted: '已调分' },
    tabs: [['rows', '阅卷与成绩'], ['live', '实时监考'], ['stats', '成绩分析'], ['insights', '教学分析'], ['monitor', '监考记录'], ['history', '公布记录']],
    events: { extend: '个人延时', reopen: '恢复作答', note: '处理备注', switch_screen: '切屏', fullscreen_exit: '退出全屏', fullscreen_return: '恢复全屏' }
  }),
  computed: {
    scopeId () { return this.classId || this.$route.query.class_id },
    eid () { return this.examId || this.$route.params.examId },
    context () { return [this.eid, this.scopeId].join('/') },
    homework () { return this.book.exam_type === 'homework' },
    acmRank () { return !this.homework && this.book.rule_type === 'ACM' && this.book.problems.some(q => !q.bank_question) },
    rule () {
      if (this.homework) return '作业不参与排名。'
      if (this.book.problems.every(q => q.bank_question)) return '文字题按最终得分排名，同分并列。'
      return this.acmRank ? '总分相同按编程用时升序，首次通过前每次错误加罚 20 分钟，系统错误不计。' : 'OI 编程题取最高分，按卷面分值折算。'
    },
    phase () { return this.book.score_state === 'withdrawn' ? '成绩已撤回' : phases[this.book.phase] },
    releaseHint () {
      if (!this.book.can_release) return '整场成绩由出卷人或管理员公布。'
      if (this.book.phase === 'grading') return '全部判题和人工阅卷完成后才能公布。'
      if (this.book.score_public) return '需先撤回成绩再调分。'
      if (this.book.score_state !== 'auto') return '阅卷完成后请手动公布成绩。'
      return this.book.score_public_time ? this.book.score_public_time + ' 自动公布' : '最终截止且阅卷完成后自动公布。'
    },
    questions () { return this.book.problems.filter(q => !this.paper || !q.paper_index || q.paper_index === this.paper) },
    studentQuestions () { return this.questions.map(q => ({ ...q, info: this.book.problems_detail[q.problem_id] })) },
    rows () {
      const key = this.keyword.toLowerCase()
      return this.book.rows.filter(r => (!this.paper || r.paper_index === this.paper) &&
        (!this.filter || r.state === this.filter || r[this.filter] === true) &&
        [r.username, r.real_name, r.student_id].join(' ').toLowerCase().includes(key))
    }
  },
  watch: {
    tab (next, previous) {
      if (previous === 'live' && this.book?.is_teacher) this.load()
    },
    context: {
      immediate: true,
      handler () {
        this.book = this.selection = null
        this.filter = this.keyword = ''
        this.tab = (this.embedded ? this.startLive : this.$route.query.tab === 'live') ? 'live' : 'rows'
        this.paper = 0
        this.load()
      }
    }
  },
  methods: {
    cellText (info, q) {
      if (q.bank_question && this.book.phase === 'running') return info.submission_count ? '已答' : '未答'
      return info.pending ? (info.manual ? '待阅' : '待判') : info.score
    },
    openMakeup () {
      this.selectedUsers = this.book.rows.filter(r => !r.has_participation || r.total_score < r.max_score * 0.6).map(r => r.user_id)
      this.makeup = true
    },
    async createMakeup () {
      if (this.busy || !this.selectedUsers.length) return
      this.busy = true
      try {
        const res = await api.updateExamPlan({ action: 'makeup', exam_id: Number(this.eid), revision: this.book.revision,
          class_id: this.scopeId || undefined, user_ids: this.selectedUsers })
        const plan = res.data.data
        this.makeup = false
        if (this.embedded) this.$emit('create-exam', plan.id)
        else this.$router.push({ name: 'exam-create', params: { classId: this.scopeId || plan.classes[0].id }, query: { plan: plan.id } })
      } catch { /* 接口层提示 */ } finally { this.busy = false }
    },
    keyFor (q) { return q.paper_index + '-' + q.problem_id },
    applies (r, q) { return r.has_participation && (!q.paper_index || r.paper_index === q.paper_index) },
    review (row, q) {
      const available = this.questions.filter(p => this.applies(row, p) && (!p.bank_question || this.book.phase !== 'running'))
      const item = q || available.find(p => row.problems[p.problem_id].pending && row.problems[p.problem_id].manual) ||
        available.find(p => row.problems[p.problem_id].submission_count) || available[0]
      if (!item || !available.includes(item)) return this.$Message.info('文字题在最终截止后开放阅卷')
      if (item) this.selection = { row, pid: item.problem_id }
    },
    badge (r) {
      if (r.state === 'pending') return 'pending'
      return r.has_participation ? 'running' : 'quiet'
    },
    duration (n) { return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map(v => String(v).padStart(2, '0')).join(':') },
    async load () {
      this.makeup = false
      this.solution = null
      const seq = ++this.seq
      this.loading = true
      try {
        const res = await api.getExamScore(this.eid, this.scopeId)
        if (seq !== this.seq) return
        this.book = res.data.data
        if (this.book.is_teacher) {
          this.logs = null
          try {
            const logs = await api.getExamMonitor(this.eid, this.scopeId)
            if (seq === this.seq) this.logs = logs.data.data
          } catch { if (seq === this.seq) this.logs = false }
        }
      } catch {
        if (seq === this.seq) this.book = null
      } finally {
        if (seq === this.seq) this.loading = false
      }
    },
    async release () {
      const book = this.book
      const publish = !book.score_public
      const label = publish ? '公布成绩' : '撤回成绩'
      const detail = publish ? '所有考生将立即看到本人成绩。' : '学生将无法继续查看成绩，修改后需要重新公布。'
      try {
        await ElMessageBox.confirm('本操作影响本次' + (this.homework ? '作业' : '考试') + '的 ' + book.class_count + ' 个班级。' + detail,
          label, { confirmButtonText: label, cancelButtonText: '取消' })
      } catch { return }
      if (book !== this.book || this.busy) return
      this.busy = true
      try {
        await api.updateExamGrade({ exam_id: this.eid, revision: book.revision, action: publish ? 'publish' : 'withdraw' }, this.scopeId)
        this.$Message.success(publish ? '已公布成绩' : '已撤回成绩')
      } catch { /* 失败后也刷新，避免继续操作过期版本 */ } finally {
        this.busy = false
        await this.load()
      }
    },
    exportCsv () {
      const params = new URLSearchParams({ exam_id: this.eid })
      if (this.scopeId) params.set('class_id', this.scopeId)
      window.open('/api/school/exam/score/export/?' + params, '_blank', 'noopener')
    }
  }
}
</script>

<style lang="less" scoped>
.gradebook {
  font-variant-numeric: tabular-nums;
  .heading { margin: 18px 0; }
  .meta-row { margin-top: 8px; font-size: 13px; }
  .overview { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 28px; padding: 18px 20px; margin: 16px 0; background: white; border: 1px solid var(--line); border-radius: 10px; }
  .overview b { margin-left: 5px; font-size: 19px; }
  .overview .muted { margin-left: auto; font-size: 13px; }
  .secondary, input, select { border: 1px solid #cdd8e6; border-radius: 6px; font: inherit; padding: 6px 12px; background: white; color: var(--ink); }
  .secondary, select { cursor: pointer; }
  .filters { margin: 16px 0; }
  small { display: block; font-size: 12px; color: var(--muted); }
  .changed { color: #a35a0d; }
  .foot { margin: 12px 0; font-size: 13px; }
  .roster th, .roster td { padding: 12px; }
  .roster td:last-child, .roster th:last-child { position: sticky; right: 0; background: #f6f8fb; }
  .roster .text-action { min-width: 26px; font-weight: 600; padding: 3px; }
  @media (max-width: 650px) {
    .overview { gap: 8px 16px; padding: 12px; }
    .overview .muted { margin: 0; }
    .overview b { font-size: 16px; }
    .heading h2 { font-size: 21px; }
    .tabs { gap: 4px 14px; }
    .filters input { width: min(186px, 100%); }
  }
}
</style>

<style lang="less">
// 仅独立成绩页解除站点桌面最小宽度，表格和导航各自在容器内滚动。
@media (max-width: 900px) {
  body:has(.gradebook:not(.embedded)) {
    min-width: 0;
    #header .header-content { padding: 0 12px; gap: 10px; }
    #header .oj-menu { min-width: 0; overflow-x: auto; scrollbar-width: none; }
    #header .oj-menu .ivu-menu-item { flex: none; white-space: nowrap; }
    #header .auth-menu .user-name, #header .auth-menu .user-arrow { display: none; }
    #header .auth-menu .user-info { padding: 4px; }
  }
}
</style>
