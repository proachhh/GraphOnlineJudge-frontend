<template>
  <main class="exam-room">
    <aside v-if="notice" class="proctor-notice" :class="{ personal: notice.kind === 'warn' }" role="alert">
      <header>
        <strong>{{ notice.kind === 'warn' ? '监考教师警告' : '考场广播' }}</strong>
        <span>{{ notice.time.slice(11) }}</span>
      </header>
      <p>{{ notice.message }}</p>
      <button class="primary" :disabled="checking || !online" @click="checkSession(notice.id)">
        {{ online ? '我已知晓' : '请联网确认' }}
      </button>
    </aside>
    <section v-if="!exam || ended || blocked" class="gate">
      <div class="gate-card">
        <div class="eyebrow">{{ session?.exam_type === 'homework' ? '班级作业' : '班级考试' }}</div>
        <h1>{{ session?.title || (failed ? '无法加载考试' : '正在读取考试安排…') }}</h1>
        <template v-if="ended">
          <h2 v-if="session?.forced" class="warning">监考教师已强制交卷</h2>
          <p>{{ ended === 'submitted' ? '已交卷，不能继续作答。如教师已恢复答卷，请刷新页面。' : '作答时间已到，试卷已封存。如已获延时，请刷新页面。' }}</p>
          <p>文字题按最后同步的答案计分，编程题按已提交的代码计分。</p>
        </template>
        <template v-else-if="verifyingDeadline">
          <h2>正在核对个人截止时间</h2>
          <p v-if="!online">网络已断开，恢复连接后将自动核对。作答暂时锁定。</p>
          <p v-else>作答暂时锁定。若教师已批准延时，核对后将自动恢复。</p>
        </template>
        <template v-else-if="paused">
          <h2>监考教师已暂停你的作答</h2>
          <p>请等待教师恢复作答，页面会自动更新。计时继续，剩余 <strong>{{ clock }}</strong>。</p>
          <p v-if="unsynced.length">有 {{ unsynced.length }} 份草稿待同步，恢复后将重试，请勿关闭页面。</p>
          <p v-if="connectionLost || !online" class="warning">连接中断，请检查网络。</p>
        </template>
        <template v-else-if="blocked">
          <h2>已退出全屏，请返回全屏继续作答</h2>
          <p>作答计时仍在继续，剩余 <strong>{{ clock }}</strong>。</p>
        </template>
        <template v-else-if="session">
          <p v-if="session.description" class="description">{{ session.description }}</p>
          <dl>
            <dt>开放时段</dt><dd>{{ session.start }} 至 {{ session.end }}（北京时间）</dd>
            <dt>作答时间</dt><dd>{{ session.state === 'active' ? '剩余 ' + clock : session.duration_minutes ? '首次入场起 ' + session.duration_minutes + ' 分钟，最晚至全场截止' : '至全场截止' }}</dd>
            <dt>编程提交限制</dt><dd>{{ session.max_submissions ? '整卷共 ' + session.max_submissions + ' 次' : '不限次数' }}</dd>
          </dl>
          <ul>
            <li v-if="session.require_fullscreen">须保持全屏。退出全屏会遮挡试卷并记录，计时继续。</li>
            <li v-if="session.exit_policy === 'submit'">确认退出作答将自动交卷，交卷后无法继续。</li>
            <li v-if="session.exit_policy === 'block'">本场不允许暂时离开。</li>
            <li v-if="session.anti_switch_screen">本场记录切屏行为。</li>
            <li v-if="session.disable_ai">作答期间禁用站内 AI。</li>
            <li>文字题自动保存，以最后同步的答案为准。编程题须点击「提交本题」才计分。</li>
          </ul>
          <p v-if="session.state === 'waiting'">尚未开考，开始后请刷新。</p>
        </template>
        <p v-if="monitorMessage" class="warning" role="status">{{ monitorMessage }}</p>
        <p v-if="error" class="warning" role="alert">{{ error }}</p>
        <div class="gate-actions">
          <button v-if="!exam || ended || exam.exit_policy === 'allow'" :disabled="entering" @click="leave">返回班级</button>
          <button v-if="verifyingDeadline || paused" class="primary" :disabled="checking || !online" @click="checkSession">重新核对</button>
          <button v-else-if="failed || session?.state === 'waiting'" class="primary" @click="checkSession">重新检查</button>
          <button v-else-if="session && !ended" class="primary" :disabled="entering || !online" @click="begin">
            {{ !online ? '网络已断开' : entering ? '正在进入…' : startLabel }}
          </button>
        </div>
      </div>
    </section>
    <div v-if="exam && !ended" v-show="!blocked" class="workspace" :inert="blocked || undefined">
      <header class="room-bar">
        <button :aria-expanded="!layout.collapsed" @click="layout.collapsed = !layout.collapsed">{{ layout.collapsed ? '展开题号' : '收起题号' }}</button>
        <strong class="room-title" :title="exam.title">{{ exam.title }}</strong>
        <strong class="timer" :class="{warning: remainSeconds < 300}">{{ clock }}</strong>
        <span v-if="!online" class="warning">离线 · 仅本地保存</span>
        <span v-else-if="connectionLost" class="warning">连接异常 · 正在重连</span>
        <span v-else-if="unsynced.length" class="sync-label">{{ unsynced.length }} 份草稿待同步</span>
        <button class="minor" @click="layout = { ...defaults }">重置布局</button>
        <button v-if="!exam.require_fullscreen" class="minor" @click="toggleFullscreen">{{ fullscreen ? '退出全屏' : '全屏' }}</button>
        <button v-if="exam.exit_policy === 'submit'" class="finish" :disabled="submitting || !online" @click="finish(true)">退出并交卷</button>
        <button v-else-if="exam.exit_policy !== 'block'" :disabled="submitting" @click="exitExam">暂时离开</button>
        <button v-if="exam.allow_early_submit" class="finish" :disabled="submitting || !online" @click="finish()">提前交卷</button>
      </header>
      <div class="panels">
        <aside :class="{ collapsed: layout.collapsed }">
          <h3 v-if="!layout.collapsed">试题 · {{ exam.problems.length }}</h3>
          <nav>
            <button v-for="p in exam.problems" :key="p.problem_id" :class="{selected: p.problem_id === currentProblem?.problem_id}"
                    :title="p.title" @click="switchProblem(p)">
              <b :class="{passed: p.ac, attempted: p.my_submission_count}">{{ p.order }}</b>
              <template v-if="!layout.collapsed"><span>{{ p.bank_question && p.my_submission_count ? '✓ ' : '' }}{{ p.title }}</span><small>{{ p.score }} 分</small></template>
              <i v-if="pendingIds.has(p.problem_id)" title="有未提交草稿"></i>
            </button>
          </nav>
          <footer v-if="!layout.collapsed">
            <p v-if="pendingIds.size">橙点表示有未提交草稿</p>
            <p v-if="exam.real_time_rank">当前排名 {{ rank || '—' }}</p>
            <p>代码提交 {{ exam.my_submissions_used }}{{ exam.max_submissions ? ' / ' + exam.max_submissions : '' }} 次</p>
            <p v-if="exam.anti_switch_screen">切屏记录 {{ switchCount }} 次</p>
            <p v-if="exam.require_fullscreen">退出全屏 {{ exitCount }} 次</p>
            <p v-if="monitorMessage" class="warning" role="status">{{ monitorMessage }}</p>
            <p v-if="exam.disable_ai">本场禁用站内 AI</p>
            <p v-if="exam.is_late" class="warning">当前处于迟交时段</p>
          </footer>
        </aside>
        <ExamLayout :layout="layout" @resize="resize">
          <template #leftTop>
            <section class="card">
              <header>题目描述
                <FontSizeSelect :size="layout.font" label="题面字号" @change="layout.font = $event" />
              </header>
              <article v-if="problem" :key="problem.id" class="body statement" :style="{ fontSize: layout.font + 'px' }">
                <template v-if="written">
                  <h2>{{ typeName(problem) }} · {{ problem.exam_score }} 分</h2>
                  <p v-katex style="white-space: pre-wrap; overflow-wrap: anywhere">{{ problem.description }}</p>
                </template>
                <template v-else>
                <h2>{{ problem._id }}. {{ problem.title }}</h2>
                <div class="meta">{{ problem.time_limit }} ms　/　{{ problem.memory_limit }} MB　/　{{ problem.exam_score }} 分</div>
                <div class="md-content" v-html="problem.description"></div>
                <template v-if="problem.input_description"><h3>输入描述</h3><div class="md-content" v-html="problem.input_description"></div></template>
                <template v-if="problem.output_description"><h3>输出描述</h3><div class="md-content" v-html="problem.output_description"></div></template>
                <div v-for="(sample, i) in problem.samples" :key="i" class="samples">
                  <div><h3>样例输入 {{ i + 1 }}</h3><pre>{{ sample.input }}</pre></div>
                  <div><h3>样例输出 {{ i + 1 }}</h3><pre>{{ sample.output }}</pre></div>
                </div>
                <template v-if="problem.hint"><h3>提示</h3><div class="md-content" v-html="problem.hint"></div></template>
                <template v-if="problem.problem_type === 'function' && problem.template_parts?.[language]">
                  <h3>评测程序（只读）</h3>
                  <pre>{{ problem.template_parts[language].prepend }}{{ '\n… 在编辑器中实现函数 …\n' }}{{ problem.template_parts[language].append }}</pre>
                </template>
                </template>
              </article>
              <div v-else class="body">{{ problemLoading ? '正在加载题面…' : '题面加载失败' }}
                <button v-if="!problemLoading" @click="switchProblem(currentProblem)">重试</button>
              </div>
            </section>
          </template>
          <template #leftBottom>
            <section v-if="written" class="card">
              <header>作答进度</header>
              <div class="body">
                <p>{{ currentProblem.my_submission_count ? '本题已作答' : '本题尚未保存答案' }} · 文字题已答 {{ answeredCount }} / {{ writtenCount }}</p>
                <div class="answer-map">
                  <button v-for="p in writtenItems" :key="p.problem_id" :title="typeName(p) + ' · ' + p.title"
                          :aria-current="p.problem_id === problem.id ? 'step' : undefined"
                          :class="{ answered: p.my_submission_count }" @click="switchProblem(p)">{{ p.order }}</button>
                </div>
                <p>蓝色表示服务器已有答案，点击题号可返回修改。</p>
              </div>
            </section>
            <section v-else class="card">
              <header>本题提交记录<button :disabled="subLoading || !problem" @click="loadSubmissions">刷新状态</button></header>
              <div class="body records">
                <p v-if="!mySubmissions.length">{{ subLoading ? '正在加载…' : '暂无提交记录' }}</p>
                <table v-else>
                  <thead><tr><th>结果</th><th>语言</th><th>提交时间</th></tr></thead>
                  <tbody><tr v-for="row in mySubmissions" :key="row.id">
                    <td :class="{accepted: row.result === 0}">{{ resultName(row.result) }}</td>
                    <td>{{ row.language }}</td><td>{{ row.create_time }}</td>
                  </tr></tbody>
                </table>
              </div>
            </section>
          </template>
          <template #rightTop>
            <section class="card">
              <header>{{ written ? '答题区' : codeBlanks ? '编程填空' : '代码编辑器' }}
                <small role="status" :class="{ warning: activeDraft?.error || activeDraft?.localFailed }">{{ draftStatus }}</small>
                <button v-if="written" class="primary" :disabled="!activeDraft?.dirty || activeDraft.conflict || !online || !!activeDraft.saving" @click="syncDraft(activeDraft)">保存答案</button>
                <button v-else class="primary" :disabled="!canSubmit" @click="submitCode">{{ submitting ? '处理中…' : '提交本题' }}</button>
              </header>
              <div v-if="activeDraft?.conflict" class="conflict">
                另一端有更新，已暂停同步。下方保留本地内容。
                <details><summary>查看服务器草稿</summary><pre>{{ activeDraft.conflict.code }}</pre></details>
                <button @click="resolveDraft(true)">使用服务器版本</button>
                <button @click="resolveDraft(false)">用本地版本覆盖</button>
              </div>
              <div ref="editorBox" class="editor-box">
                <ExamAnswerInput v-if="activeDraft && !blocked && (written || codeBlanks)" :key="problem.id"
                                 :style="{ fontSize: layout.font + 'px' }" :question="problem" :value="activeDraft.code"
                                 :language="language" @change="onCodeChange" />
                <CodeMirror v-else-if="activeDraft && !blocked" :key="problem.id" ref="cm" :value="activeDraft.code"
                            :languages="problem.languages" :language="language" :theme="theme"
                            @update:value="onCodeChange" @changeLang="onLangChange" @changeTheme="theme = $event"
                            @resetCode="resetCode" />
              </div>
            </section>
          </template>
          <template #rightBottom>
            <section class="card">
              <div class="body">
                <SelfTestCases v-if="problem && !written" :key="problem.id" :problem="problem" :code="testSource"
                               :language="language" :disabled="blocked || !online || !activeDraft" :font-size="layout.font" />
                <details class="notes" :open="written">
                  <summary>{{ written ? '作答说明' : '作答说明 · 自测不计分，不占用提交次数' }}</summary>
                  <p class="description">{{ exam.description }}</p>
                  <p v-if="written">文字题以最后同步的答案计分，不占用编程提交次数。简答题由教师评阅。</p>
                  <p v-else>{{ exam.rule_type === 'ACM' ? 'ACM 制，通过得满分，每次错误提交罚时 20 分钟。' : 'OI 制，按测试点得分折算。' }}</p>
                  <p v-if="!written">草稿不计分，请逐题提交。{{ exam.show_verdict ? '判题结果自动刷新。' : '成绩公布前不显示判题结果。' }}</p>
                  <p v-if="exam.require_fullscreen">退出全屏期间仍计时。{{ exam.anti_switch_screen ? '切屏也会记录。' : '' }}</p>
                </details>
              </div>
            </section>
          </template>
        </ExamLayout>
      </div>
    </div>
  </main>
</template>

<script>
import { markRaw } from 'vue'
import { MonitorQueue, retryDelay, transient } from './examMonitor'
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'
import FontSizeSelect from '@oj/components/FontSizeSelect.vue'
import SelfTestCases from '@oj/components/SelfTestCases.vue'
import { processMathContent } from '@oj/components/problemMath'
import ExamAnswerInput from './ExamAnswerInput.vue'
import { typeName } from './examPlan'
import CodeMirror from '@oj/components/CodeMirror.vue'
import ExamLayout, { defaults } from './ExamLayout.vue'
import examDrafts, { readJSON, readLocal, writeLocal } from './examDrafts'

export default {
  name: 'ExamPage',
  components: { FontSizeSelect, SelfTestCases, ExamAnswerInput, CodeMirror, ExamLayout },
  mixins: [examDrafts],
  data () {
    return {
      defaults, layout: { ...defaults }, session: null, exam: null, ended: '', failed: false, error: '',
      checking: false, verifyingDeadline: false, entering: false, online: navigator.onLine, fullscreen: !!document.fullscreenElement,
      monitor: null, monitorStatus: {}, failures: 0, connectionLost: false,
      remainSeconds: 0, deadline: 0, switchCount: 0, exitCount: 0, disposed: false,
      problem: null, currentProblem: null, problemLoading: false, generation: 0,
      theme: 'solarized', rank: null, submitting: false, mySubmissions: [], subLoading: false
    }
  },
  computed: {
    monitorMessage () {
      if (this.monitorStatus.rejected) return '部分监考记录未被接收，请联系老师'
      if (this.monitorStatus.storageError) return '浏览器存储不可用，待传记录可能在刷新后丢失'
      if (this.monitorStatus.pending) return this.monitorStatus.pending + ' 条监考记录待同步'
      return ''
    },
    examId () { return this.$route.params.examId },
    layoutKey () { return 'exam_layout_' + this.$store.getters.user.id },
    paused () { return this.session?.state === 'paused' && !this.ended },
    notice () { return this.exam && !this.ended && this.session?.notices?.[0] },
    blocked () { return this.paused || this.verifyingDeadline || (!!this.exam?.require_fullscreen && !this.fullscreen && !this.ended) },
    startLabel () {
      if (this.blocked) return '返回全屏继续作答'
      return (this.session.require_fullscreen ? '全屏' : '') + (this.session.state === 'active' ? '继续作答' : '开始作答')
    },
    written () { return !!this.problem?.bank_question },
    codeBlanks () { return !this.written && this.problem?.problem_type === 'fill_blank' },
    testSource () {
      const code = this.activeDraft?.code || ''
      if (!this.codeBlanks) return code
      let answers
      try { answers = JSON.parse(code) } catch { return '' }
      let i = 0
      return (this.problem.template[this.language] || '').replace(/_{3,}/g, () => answers?.[i++] || '')
    },
    writtenItems () { return this.exam.problems.filter(p => p.bank_question) },
    writtenCount () { return this.writtenItems.length },
    answeredCount () { return this.writtenItems.filter(p => p.my_submission_count).length },
    canSubmit () {
      return this.activeDraft && !this.activeDraft.conflict && !this.problemLoading && this.online && !this.blocked &&
        !this.ended && !this.submitting && this.remainSeconds > 0 &&
        (!this.exam.max_submissions || this.exam.my_submissions_used < this.exam.max_submissions)
    },
    pendingIds () {
      return new Set(Object.keys(this.pending).filter(k => this.pending[k]).map(k => Number(k.split('_')[0])))
    },
    clock () {
      const t = this.remainSeconds
      return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(n => String(n).padStart(2, '0')).join(':')
    }
  },
  watch: {
    layout: { deep: true, handler (v) { writeLocal(this.layoutKey, JSON.stringify(v)) } }
  },
  mounted () {
    const saved = readJSON(this.layoutKey)
    if (saved) {
      for (const key of ['left', 'right', 'width', 'font']) this.resize(key, saved[key])
      this.layout.collapsed = !!saved.collapsed
    }
    this.checkSession()
    this.tickTimer = setInterval(this.tick, 500)
    document.addEventListener('fullscreenchange', this.onFullscreen)
    document.addEventListener('visibilitychange', this.onVisibility)
    window.addEventListener('online', this.reconnect)
    window.addEventListener('offline', this.reconnect)
    window.addEventListener('pagehide', this.flushDrafts)
    window.addEventListener('beforeunload', this.onUnload)
  },
  beforeRouteLeave () {
    if (this.ended || !this.exam || this.leaving) return true
    if (this.exam.exit_policy === 'block' || this.exam.exit_policy === 'submit') {
      this.$Message.warning(this.exam.exit_policy === 'block' ? '本场不允许暂时离开' : '请使用「退出并交卷」结束作答')
      return false
    }
    if (this.unsynced.some(d => d.localFailed)) {
      this.$Message.warning('草稿尚未保存，请先备份代码')
      return false
    }
    return window.confirm('离开不会交卷，计时仍将继续。确定离开考场？')
  },
  beforeUnmount () {
    this.disposed = true
    this.generation++
    this.flushDrafts()
    clearInterval(this.tickTimer)
    this.monitor?.stop()
    clearTimeout(this.syncTimer)
    clearTimeout(this.pollTimer)
    this.observer?.disconnect()
    for (const d of Object.values(this.drafts)) clearTimeout(d.timer)
    document.removeEventListener('fullscreenchange', this.onFullscreen)
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('online', this.reconnect)
    window.removeEventListener('offline', this.reconnect)
    window.removeEventListener('pagehide', this.flushDrafts)
    window.removeEventListener('beforeunload', this.onUnload)
    this.closeFullscreen()
  },
  methods: {
    typeName,
    resize (key, n) {
      if (!Number.isFinite(n)) return
      const [min, max] = { left: [26, 87], right: [35, 88], width: [26, 72], font: [12, 26] }[key]
      this.layout[key] = Math.max(min, Math.min(max, n))
    },
    async checkSession (ackId) {
      if (this.ended || this.checking || this.disposed) return
      clearTimeout(this.syncTimer)
      if (!this.online) {
        if (!this.exam) {
          this.failed = true
          this.error = '网络已断开，恢复连接后将自动检查。'
        }
        return
      }
      this.checking = true
      const start = Date.now()
      try {
        const s = (await api.getExamSession(this.examId, !!this.exam, typeof ackId === 'string' ? ackId : undefined)).data.data
        if (this.disposed || this.ended || start < this.enteredAt) return
        const wasPaused = this.paused
        this.session = s
        this.failed = false
        this.error = ''
        if (['expired', 'submitted'].includes(s.state)) return this.seal(s.state)
        this.failures = 0
        if (s.state === 'active' || s.state === 'paused') {
          this.setClock(s.remain_seconds)
          if (this.online && this.monitor) {
            this.connection(false)
            this.monitor.resume()
          }
        }
        if (wasPaused && !this.paused && this.exam) {
          this.flushDrafts()
          if (this.currentProblem && !this.problem) this.switchProblem(this.currentProblem)
        }
        if (this.exam) this.exam.is_late = s.is_late
      } catch (err) {
        if (this.disposed || this.ended || start < this.enteredAt) return
        this.failures++
        if (transient(err)) this.connection(true)
        if (!this.exam) this.failed = true
        this.error = err?.data?.data || '检查失败，请确认网络连接后重试。'
      } finally {
        this.checking = false
        if (!this.ended && !this.disposed) {
          const live = (this.exam || this.paused) && this.session?.exam_type === 'exam'
          this.syncTimer = setTimeout(this.reconnect, this.failures ? Math.min(20000, retryDelay(this.failures)) : live ? 5000 : 20000)
        }
      }
    },
    setClock (seconds) {
      this.verifyingDeadline = false
      this.deadline = performance.now() + seconds * 1000
      this.tick()
    },
    tick () {
      if (!this.deadline || this.ended || this.verifyingDeadline) return
      this.remainSeconds = Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000))
      if (!this.remainSeconds) {
        // 最后一次心跳后仍可能获批延时。先锁定卷面，只有服务端能确认到期。
        this.verifyingDeadline = true
        this.checkSession()
      }
    },
    seal (state) {
      this.verifyingDeadline = false
      this.ended = state
      clearTimeout(this.syncTimer)
      if (this.monitorStatus.pending) this.monitorStatus = { rejected: true }
      this.monitor?.stop(true)
      clearTimeout(this.pollTimer)
      this.closeFullscreen()
    },
    async begin () {
      if (this.entering || this.ended || this.paused) return
      this.entering = true
      this.error = ''
      try {
        if (this.session.require_fullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen()
        this.fullscreen = !!document.fullscreenElement
        if (this.session.require_fullscreen && !this.fullscreen) throw new Error()
        if (this.exam) {
          this.onFullscreen()
          await this.checkSession()
          return
        }
        const response = await api.enterExam(this.examId, this.fullscreen)
        if (this.disposed || this.ended) return
        this.enteredAt = Date.now()
        this.exam = response.data.data
        this.setClock(this.exam.remain_seconds)
        this.switchCount = this.exam.monitor_counts?.switch_screen || 0
        this.exitCount = this.exam.monitor_counts?.fullscreen_exit || 0
        this.monitor = markRaw(new MonitorQueue(this.exam,
          async record => {
            const response = await api.reportExamEvent(record)
            const count = response.data.data?.count
            if (this.disposed || !Number.isInteger(count)) return
            if (record.event_type === 'switch_screen') this.switchCount = Math.max(this.switchCount, count)
            if (record.event_type === 'fullscreen_exit') this.exitCount = Math.max(this.exitCount, count)
          }, status => { this.monitorStatus = status }))
        this.monitor.online = this.online
        this.connection(!this.online)
        if (this.exam.anti_switch_screen) this.trackVisibility()
        this.monitor.flush()
        // 入场后立即切换到考中轮询，避免沿用入场页的首个 20 秒定时器。
        if (this.exam.exam_type === 'exam') this.checkSession()
        for (const d of this.exam.pending_drafts || []) this.pending[d.problem_id + '_' + d.language] = true
        this.onFullscreen()
        const last = Number(readLocal(this.draftKey + '_lang'))
        this.switchProblem(this.exam.problems.find(p => p.problem_id === last) || this.exam.problems[0])
        await this.$nextTick()
        if (this.$refs.editorBox && window.ResizeObserver) {
          this.observer = new ResizeObserver(() => this.$refs.cm?.editor?.refresh())
          this.observer.observe(this.$refs.editorBox)
        }
      } catch (err) {
        this.error = err?.data?.data || (this.session.require_fullscreen && !document.fullscreenElement
          ? '未能进入全屏。请在支持全屏的浏览器中允许全屏后重试，或联系监考老师。' : '入场失败，请检查网络后重试。')
        if (!this.exam) this.closeFullscreen()
      } finally { this.entering = false }
    },
    async toggleFullscreen () {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch { this.$Message.warning('当前浏览器无法切换全屏') }
    },
    closeFullscreen () {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    },
    onFullscreen () {
      this.fullscreen = !!document.fullscreenElement
      if (!this.exam?.require_fullscreen || this.ended || this.leaving) return
      if (this.monitor.interval('fullscreen_exit', !this.fullscreen, 'fullscreen_return') && !this.fullscreen) {
        this.exitCount++
        this.flushDrafts()
      }
    },
    trackVisibility () {
      if (this.monitor.interval('switch_screen', document.hidden, 'screen_return') && document.hidden) {
        this.switchCount++
      }
    },
    onVisibility () {
      if (this.ended || this.leaving) return
      if (this.exam?.anti_switch_screen) this.trackVisibility()
      if (document.hidden) this.flushDrafts()
      else this.reconnect()
    },
    connection (lost) {
      this.connectionLost = lost
      if (this.exam?.exam_type === 'exam') this.monitor?.interval('connection_lost', lost, 'connection_restored')
    },
    reconnect () {
      if (this.ended || this.disposed) return
      const offline = !this.online
      this.online = navigator.onLine
      if (!this.online) {
        if (this.monitor) this.monitor.online = false
        this.connection(true)
        return
      }
      this.checkSession()
      this.flushDrafts()
      if (offline && this.problem) this.loadSubmissions()
      else if (offline && this.currentProblem && !this.problemLoading) this.switchProblem(this.currentProblem)
    },
    async switchProblem (p) {
      if (!p || this.ended || (this.problem && p.problem_id === this.problem.id)) return
      if (!this.online) return this.$Message.warning('网络已断开，请恢复连接后再切换题目')
      this.flushDrafts()
      const seq = ++this.generation
      this.currentProblem = p
      this.problemLoading = true
      this.problem = null
      this.language = ''
      this.mySubmissions = []
      this.subLoading = false
      clearTimeout(this.pollTimer)
      writeLocal(this.draftKey + '_lang', String(p.problem_id))
      try {
        const q = (await api.getExamProblem(this.examId, p.problem_id)).data.data
        if (this.generation !== seq || q.id !== p.problem_id || this.ended) return
        if (!q.bank_question) {
          for (const field of ['description', 'input_description', 'output_description', 'hint']) {
            q[field] = processMathContent(q[field])
          }
        }
        this.initDrafts(q)
        this.problem = q
        const saved = readLocal(this.draftKey + '_' + q.id + '_lang')
        this.onLangChange(q.languages.includes(saved) ? saved : q.drafts?.[0]?.language || q.languages[0])
        this.loadSubmissions()
      } catch { /* 显示重试入口 */ } finally {
        if (seq === this.generation) this.problemLoading = false
      }
    },
    resultName (n) {
      return ({ '-2': '编译错误', '-1': '答案错误', 0: 'Accepted', 1: 'CPU 超时', 2: '运行超时', 3: '超内存',
        4: '运行时错误', 5: '系统错误', 6: '排队中', 7: '判题中', 8: '部分通过' })[n] || '已提交'
    },
    async loadSubmissions () {
      if (this.written || !this.problem || !this.online || this.ended || this.disposed) return
      const seq = this.generation
      const attempt = this.loadAttempt = (this.loadAttempt || 0) + 1
      clearTimeout(this.pollTimer)
      this.subLoading = true
      try {
        const res = await api.getExamMySubmissions(this.examId, this.problem.id)
        if (seq !== this.generation || attempt !== this.loadAttempt || this.ended) return
        this.mySubmissions = res.data.data
        this.currentProblem.ac = this.mySubmissions.some(s => s.result === 0)
        this.currentProblem.my_submission_count = this.mySubmissions.length
        if (this.mySubmissions.some(s => [6, 7].includes(s.result))) this.pollTimer = setTimeout(this.loadSubmissions, 3000)
        if (this.exam.real_time_rank) this.rank = (await api.getExamScore(this.examId, this.$route.query.class_id)).data.data.rank
      } catch {
        if (seq === this.generation && attempt === this.loadAttempt && !this.disposed && !this.ended &&
            this.mySubmissions.some(s => [6, 7].includes(s.result))) {
          this.pollTimer = setTimeout(this.loadSubmissions, 6000)
        }
      } finally {
        if (seq === this.generation && attempt === this.loadAttempt) this.subLoading = false
      }
    },
    async submitCode () {
      if (!this.canSubmit) return
      const d = this.activeDraft
      const code = d.code
      if (!code.trim()) return this.$Message.warning('代码不能为空')
      if (code.length > 262144) return this.$Message.warning('代码超过长度限制')
      this.submitting = true
      if (!d.requestId) d.requestId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
      this.persistDraft(d)
      try {
        const res = await api.submitExamCode({ exam_id: this.examId, problem_id: d.pid, language: d.lang, code, request_id: d.requestId })
        const result = res.data.data
        this.exam.my_submissions_used = result.submissions_used
        if (d.code === code) {
          d.requestId = null
          this.pending[d.id] = false
          this.persistDraft(d)
          this.syncDraft(d)
        }
        this.$Message.success(result.is_late ? '提交成功（迟交）' : '本题已提交')
        if (this.problem?.id === d.pid) this.loadSubmissions()
      } catch { /* 保留请求编号，网络重试不会重复扣次数 */ } finally { this.submitting = false }
    },
    async resetCode () {
      const d = this.activeDraft
      try {
        await ElMessageBox.confirm('将用初始代码替换本语言的当前草稿。', '重置代码')
        if (d === this.activeDraft) this.onCodeChange(this.problem.template?.[this.language] || '')
      } catch { /* 取消 */ }
    },
    async finish (exit = false) {
      if (this.submitting || this.blocked || this.ended) return
      this.submitting = true
      try {
        const numbers = this.exam.problems.filter(p => this.pendingIds.has(p.problem_id)).map(p => p.order)
        const blank = this.writtenCount - this.answeredCount
        const unanswered = blank && !this.unsynced.some(d => d.pid < 0) ? '还有 ' + blank + ' 道文字题未作答。' : ''
        const warning = numbers.length ? '第 ' + numbers.join('、') + ' 题有未提交的草稿。' : ''
        await ElMessageBox.confirm(warning + unanswered + '文字题按最后同步的答案计分，编程题须提交代码。交卷后不能再次进入。', exit ? '退出将自动交卷' : '确认提前交卷', {
          confirmButtonText: exit ? '确认退出并交卷' : '确认交卷', cancelButtonText: '继续作答', type: 'warning'
        })
        if (this.blocked || this.ended) return
        await this.flushDrafts()
        if (this.blocked || this.ended) return
        if (this.unsynced.some(d => d.pid < 0)) return this.$Message.warning('仍有文字题未同步，请检查网络或解决作答冲突后再交卷')
        // Give outstanding events a chance to arrive without blocking hand-in on a bad connection.
        if (this.monitorStatus.pending) {
          await Promise.race([this.monitor.resume(), new Promise(resolve => setTimeout(resolve, 1500))])
          if (this.blocked || this.ended) return
        }
        await api.finishExam(this.examId, exit)
        this.seal('submitted')
        if (exit) this.leave()
      } catch { /* 取消或接口错误 */ } finally { this.submitting = false }
    },
    onUnload (e) {
      if (this.exam && !this.ended && (this.exam.exit_policy !== 'allow' || this.unsynced.some(d => d.localFailed))) {
        e.preventDefault()
        e.returnValue = ''
      }
    },
    async exitExam () {
      try {
        await ElMessageBox.confirm('暂时离开不会交卷，倒计时仍会继续。请在截止前返回。', '暂时离开', { confirmButtonText: '离开', cancelButtonText: '继续作答' })
        await this.flushDrafts()
        if (this.unsynced.some(d => d.localFailed)) return this.$Message.warning('本地和服务器均未保存，请先备份代码')
        this.leave()
      } catch { /* 取消 */ }
    },
    leave () {
      this.leaving = true
      this.closeFullscreen()
      if (window.history.state?.back) this.$router.back()
      else this.$router.replace({ name: 'class-list' })
    }
  }
}
</script>

<style lang="less" scoped src="./examRoom.less"></style>
