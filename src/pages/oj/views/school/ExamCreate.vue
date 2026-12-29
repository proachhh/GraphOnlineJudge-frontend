<template>
  <section class="school-page exam-builder" :class="{ embedded }">
    <header class="toolbar">
      <button class="text-action" :disabled="busy" @click="back">← 返回考试与作业</button>
      <div class="actions">
        <span v-if="plan.id" class="muted">{{ phases[plan.phase] }} · 版本 {{ plan.revision }}</span>
        <button v-if="!published && !loading && !failed" class="secondary" :disabled="busy" @click="save(false)">保存草稿</button>
      </div>
    </header>
    <div v-if="loading" class="empty">正在加载试卷…</div>
    <div v-else-if="failed" class="empty">暂时无法打开试卷，<button class="text-action" @click="load">重试</button></div>
    <template v-else>
      <div class="toolbar heading">
        <p v-if="plan.makeup_of" class="warning">原考试 #{{ plan.makeup_of }} 的独立补考 · 仅限指定考生，请重新组卷。原考成绩保留。</p>
        <h2>{{ published ? form.title : (plan.id ? '编辑草稿' : '创建考试 / 作业') }}</h2>
        <span class="muted">北京时间 · {{ form.class_ids.length }} 个班级 · {{ form.paper_count }} 套卷</span>
      </div>
      <nav v-if="!published" class="steps" aria-label="组卷进度">
        <button v-for="(label, i) in steps" :key="label" :class="{ current: step === i + 1, past: step > i + 1 }"
                :aria-current="step === i + 1 ? 'step' : undefined" :disabled="busy || i + 1 >= step" @click="go(i + 1)">
          <b>{{ i + 1 }}</b>{{ label }}
        </button>
      </nav>
      <nav v-else class="tabs">
        <button :class="{ selected: step === 5 }" @click="go(5)">发布信息与名单</button>
        <button :class="{ selected: step === 4 }" @click="go(4)">查看试卷</button>
      </nav>
      <fieldset :disabled="busy">
        <section v-if="step === 1" class="work-panel">
          <h3>基本信息</h3>
          <div class="form-grid">
            <label>名称<input v-model.trim="form.title" maxlength="128" placeholder="例如 数据结构期中考试" /></label>
            <label>类型<select v-model="form.exam_type" :disabled="!!plan.makeup_of" @change="resetTypeDefaults">
              <option value="exam">考试</option><option value="homework">作业</option>
            </select></label>
            <div class="wide">
              <div class="toolbar"><span>参加班级</span><span class="muted">跨班学生按账号去重</span></div>
              <label v-if="$store.getters.isAdminRole" class="scope-choice">
                <input type="checkbox" v-model="includeOthers" /> 同时显示其他教师的班级
              </label>
              <div class="class-choices">
                <label v-for="group in visibleGroups" :key="group.id" :class="{ picked: form.class_ids.includes(group.id) }">
                  <input v-model="form.class_ids" :disabled="!!plan.makeup_of" type="checkbox" :value="group.id" />
                  {{ group.name }} <small>{{ group.teacher }} · {{ group.member_count }} 人{{ group.management === 'authorized' ? ' · 授权' : '' }}</small>
                </label>
              </div>
              <small v-if="!groups.length" class="warning">没有可管理的正常班级</small>
            </div>
            <label>开始时间<input v-model="form.start_time" type="datetime-local" /></label>
            <label>结束时间<input v-model="form.end_time" type="datetime-local" /></label>
            <label>个人限时（分钟）<input v-model.number="form.duration_minutes" type="number" min="0" />
              <small>0 表示不限时，入场后开始计时，最晚不超过最终截止时间。</small></label>
            <label v-if="homework">迟交截止（选填）<input v-model="form.late_deadline" type="datetime-local" />
              <small>结束后至此时间提交的作业会标记为迟交。</small></label>
            <label class="wide">说明（选填）<textarea v-model="form.description" rows="3" placeholder="填写作答要求、注意事项等"></textarea></label>
          </div>
        </section>
        <section v-if="step === 2" class="work-panel">
          <h3>考试配置</h3>
          <div class="form-grid">
            <label>计分规则<select v-model="form.rule_type">
              <option value="ACM">ACM · 通过得满分，按罚时区分同分</option>
              <option value="OI">OI · 按测试点折算，保留最高分</option>
            </select></label>
            <label>编程题提交上限（0 表示不限）<input v-model.number="form.max_submissions" type="number" min="0" /></label>
            <label>成绩公布时间（选填）<input v-model="form.score_public_time" type="datetime-local" :disabled="form.manual_release" />
              <small>{{ form.manual_release ? '已启用手动公布，定时公布已关闭。' : '留空时将在最终截止且阅卷完成后公布。' }}</small></label>
            <label>套卷数量<select :value="form.paper_count" @change="changeCount">
              <option v-for="n in 10" :key="n" :value="n">{{ n }} 套</option>
            </select><small>多套试卷需总分相同，首次入场随机分配。</small></label>
            <label>退出作答策略<select v-model="form.exit_policy">
              <option value="allow">允许暂时离开，计时继续</option>
              <option value="block">禁止暂时离开</option>
              <option value="submit">退出自动交卷</option>
            </select><small>退出自动交卷仅在学生确认退出时生效。断网、切屏或刷新不会交卷。</small></label>
            <div class="wide checks">
              <label v-for="opt in switches" :key="opt.key">
                <input v-model="form[opt.key]" type="checkbox" :disabled="opt.key === 'real_time_rank' && (homework || !form.show_verdict)" @change="changeType" />
                <span>{{ opt.name }}<small>{{ opt.note }}</small></span>
              </label>
            </div>
          </div>
        </section>
        <ExamBlueprint v-if="step === 3" :form="form" @generated="form.problems = $event; paper = 1" />
        <div v-if="(step === 3 || step === 4) && form.paper_count > 1" class="tabs">
          <button v-for="n in form.paper_count" :key="n" :class="{ selected: paper === n }" @click="paper = n">
            第 {{ n }} 套 · {{ totals[n - 1] }} 分
          </button>
        </div>
        <ExamPaper v-if="step === 3" :key="paper" :form="form" :paper="paper" @replace="form.problems = $event" />
        <section v-if="step === 4" class="work-panel preview">
          <div class="toolbar">
            <h3>{{ form.title }}</h3>
            <span class="badge">{{ showKey ? '教师视角' : '学生视角' }} · {{ items.length }} 题 · {{ totals[paper - 1] }} 分</span>
          </div>
          <p class="muted">{{ range }}　{{ form.rule_type }}　{{ form.duration_minutes ? form.duration_minutes + ' 分钟' : '时段内不限时' }}</p>
          <p v-if="form.description" class="description">{{ form.description }}</p>
          <label><input v-model="showKey" type="checkbox" /> 核对参考答案和解析（仅预览）</label>
          <ExamQuestion :solution="showKey ? item.question?.solution || { explanation: item.explanation } : null" v-for="(item, i) in items" :key="item.problem_id" :label="(i + 1) + '. '" :score="item.score" :question="item.question" />
        </section>
        <template v-if="step === 5">
          <section class="work-panel">
            <div class="toolbar">
              <h3>{{ published ? (homework ? '作业安排' : '考试安排') : form.title }}</h3>
              <span class="badge">{{ homework ? '作业' : '考试' }} · {{ form.rule_type }}</span>
            </div>
            <dl class="details">
              <dt>参加班级</dt><dd>{{ plan.classes.map(c => c.name).join('、') }}</dd>
              <dt>开放时间</dt><dd>{{ range }} <span v-if="form.late_deadline">（可迟交至 {{ fmt(form.late_deadline) }}）</span></dd>
              <dt>试卷构成</dt><dd>{{ totals.map((score, i) => '第 ' + (i + 1) + ' 套　' + count(i + 1) + ' 题 / ' + score + ' 分').join('　·　') }}</dd>
              <dt>作答限制</dt><dd>{{ form.duration_minutes ? form.duration_minutes + ' 分钟' : '时段内不限时' }} · {{ form.max_submissions ? '编程限提交 ' + form.max_submissions + ' 次' : '不限提交次数' }}</dd>
              <dt>退出作答</dt><dd>{{ {allow: '允许暂时离开', block: '禁止暂时离开', submit: '退出自动交卷'}[form.exit_policy] }}</dd>
              <dt>考试设置</dt><dd>{{ switches.map(o => form[o.key] ? o.name : o.off).join(' · ') }}</dd>
              <dt>考生卷面</dt><dd>{{ form.shuffle_questions ? '随机题序' : '固定题序' }} · {{ form.shuffle_choices ? '随机选项' : '固定选项' }}</dd>
              <dt>公布成绩</dt><dd>{{ form.manual_release ? '教师手动公布' : fmt(form.score_public_time) || '最终截止且阅卷完成后' }}</dd>
            </dl>
            <p class="notice">{{ published ? '已固定题面、分值和考生名单。' : '确认发布后，试卷和配置将锁定，名单以本页核对结果为准。' }}开考前可手动补录或移除考生。</p>
          </section>
          <section class="work-panel roster">
            <div class="toolbar">
              <h3>考生名单 · {{ plan.roster.length }} 人</h3>
              <div class="actions">
                <input v-model.trim="query" placeholder="搜索姓名、学号或账号" aria-label="搜索考生" />
                <button class="text-action" @click="reload">刷新名单</button>
              </div>
            </div>
            <div v-if="canManage && plan.available.length" class="actions add-row">
              <select v-model="addition" aria-label="补录考生">
                <option value="">选择待补录学生</option>
                <option v-for="row in plan.available" :key="row.user_id" :value="row.user_id">
                  {{ row.real_name }} {{ row.username }} · {{ names(row) }}
                </option>
              </select>
              <button class="secondary" :disabled="!addition" @click="act('add', addition)">补录考生</button>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>姓名</th><th>学号</th><th>账号</th><th>所属班级</th><th v-if="canManage">操作</th></tr></thead>
                <tbody>
                  <tr v-for="row in filtered" :key="row.user_id">
                    <td>{{ row.real_name || '—' }}</td><td>{{ row.student_id || '—' }}</td><td>{{ row.username }}</td><td>{{ names(row) }}</td>
                    <td v-if="canManage"><button class="text-action danger" :disabled="plan.roster.length < 2" @click="confirm('remove', row)">移除</button></td>
                  </tr>
                </tbody>
              </table>
              <div v-if="!filtered.length" class="empty">{{ plan.roster.length ? '未找到匹配考生' : '班级中暂无正式学生，暂时无法发布' }}</div>
            </div>
          </section>
        </template>
      </fieldset>
      <footer class="toolbar">
        <span class="muted">{{ published ? phases[plan.phase] : '第 ' + step + ' 步，共 5 步' }}</span>
        <div v-if="!published" class="actions">
          <button v-if="step > 1" class="secondary" :disabled="busy" @click="go(step - 1)">上一步</button>
          <button v-if="step < 5" class="class-submit" :disabled="busy" @click="next">下一步 · {{ steps[step] }}</button>
          <button v-else class="class-submit" :disabled="busy || !plan.roster.length" @click="confirm('publish')">确认发布</button>
        </div>
        <div v-else class="actions">
          <button v-if="plan.phase === 'scored'" class="secondary" :disabled="busy" @click="confirm('archive')">归档考试</button>
          <button class="class-submit" :disabled="busy" @click="back">返回考试与作业</button>
        </div>
      </footer>
    </template>
  </section>
</template>

<script>
import { ElMessageBox } from 'element-plus'
import api from '@oj/api'
import ExamBlueprint from './ExamBlueprint.vue'
import ExamPaper from './ExamPaper.vue'
import ExamQuestion from './ExamQuestion.vue'
import { phases, paperItems, totalScore } from './examPlan'

const dates = ['start_time', 'end_time', 'late_deadline', 'score_public_time']
const initialForm = () => ({
  title: '', exam_type: 'exam', description: '', class_ids: [], start_time: '', end_time: '', late_deadline: '',
  duration_minutes: 0, rule_type: 'ACM', max_submissions: 0, score_public_time: '', manual_release: false, show_solutions: false, real_time_rank: false,
  exit_policy: 'allow', require_fullscreen: true, anti_switch_screen: true, show_verdict: true, allow_early_submit: false, disable_ai: true, paper_count: 1, shuffle_questions: false, shuffle_choices: false, problems: []
})

export default {
  name: 'ExamCreate',
  components: { ExamBlueprint, ExamPaper, ExamQuestion },
  props: { embedded: Boolean, homeworkDefault: Boolean, classId: [String, Number], planId: [Number, String] },
  emits: ['back'],
  data: () => ({
    phases, showKey: false, step: 1, paper: 1, loading: true, failed: false, busy: false, groups: [], plan: {}, form: initialForm(),
    includeOthers: false, query: '', addition: '', saved: '', steps: ['基本信息', '考试配置', '试卷组卷', '试卷预览', '确认发布'],
    switches: [
      { key: 'shuffle_questions', name: '随机题序', off: '固定题序', note: '每位学生独立打乱题序，重新进入时保持不变。' },
      { key: 'shuffle_choices', name: '随机选项', off: '固定选项', note: '仅打乱单选、多选题。含“以上均是”等依赖顺序的选项时请关闭。' },
      { key: 'show_solutions', name: '公布后展示答案解析', off: '隐藏答案解析', note: '仅向已参加的学生展示本人套卷的参考答案及解析。' },
      { key: 'manual_release', name: '教师手动公布成绩', off: '自动公布成绩', note: '截止后先阅卷和调分，再在成绩单中公布。' },
      { key: 'show_verdict', name: '显示判题结果', off: '隐藏判题结果', note: '关闭后，成绩公布前只显示提交记录。' },
      { key: 'allow_early_submit', name: '允许提前交卷', off: '不允许提前交卷', note: '交卷后不可再进入或提交代码。' },
      { key: 'require_fullscreen', name: '强制全屏', off: '不要求全屏', note: '须全屏入场，退出全屏后遮挡试卷并记录，计时继续。' },
      { key: 'anti_switch_screen', name: '记录切屏', off: '不记录切屏', note: '记录作答页面切换到后台的事件。' },
      { key: 'disable_ai', name: '禁用站内 AI', off: '允许站内 AI', note: '入场起生效，至交卷或作答截止。' },
      { key: 'real_time_rank', name: '显示实时排名', off: '不显示实时排名', note: '仅限显示判题结果的考试，学生可查个人名次。' }
    ]
  }),
  computed: {
    visibleGroups () {
      return this.groups.filter(g => g.management !== 'admin' || this.includeOthers ||
        g.id === this.cid || this.form.class_ids.includes(g.id))
    },
    cid () { return Number(this.classId || this.$route.params.classId) },
    homework () { return this.form.exam_type === 'homework' },
    published () { return !!this.plan.exam_id },
    canManage () { return this.plan.phase === 'published' },
    range () { return this.fmt(this.form.start_time) + ' 至 ' + this.fmt(this.form.end_time) },
    items () { return paperItems(this.form, this.paper) },
    totals () { return Array.from({ length: this.form.paper_count }, (_, i) => totalScore(paperItems(this.form, i + 1))) },
    filtered () {
      return this.plan.roster.filter(r => [r.real_name, r.username, r.student_id].some(s => s.includes(this.query)))
    }
  },
  mounted () { this.load() },
  methods: {
    count (paper) { return paperItems(this.form, paper).length },
    names (row) { return this.plan.classes.filter(c => row.class_ids.includes(c.id)).map(c => c.name).join('、') },
    fmt (s) { return s ? s.replace('T', ' ').slice(0, 16) : '' },
    async back () {
      if (!this.published && !this.failed && !this.loading && JSON.stringify(this.payload()) !== this.saved) {
        try { await ElMessageBox.confirm('还有未保存的修改，确定离开吗？', '离开组卷', { confirmButtonText: '放弃修改', cancelButtonText: '继续编辑' }) } catch { return }
      }
      const cid = this.form.class_ids.includes(this.cid) || !this.form.class_ids.length ? this.cid : this.form.class_ids[0]
      if (this.embedded) this.$emit('back', cid)
      else this.$router.push({ name: 'class-home', params: { classId: String(cid) }, query: { tab: 'exams' } })
    },
    async load () {
      this.loading = true
      this.failed = false
      try {
        const res = await api.getMyClasses(this.$store.getters.isAdminRole ? 'all' : 'mine')
        this.groups = res.data.data.filter(g => g.is_manager && g.status === 'active')
        const id = this.embedded ? this.planId : this.$route.query.plan
        if (id) {
          this.apply((await api.getExamPlan(id)).data.data)
          this.step = this.published ? 5 : 1
        } else if (this.groups.some(g => g.id === this.cid)) this.form.class_ids = [this.cid]
        if (!id && (this.homeworkDefault || (!this.embedded && this.$route.query.type === 'homework'))) {
          this.form.exam_type = 'homework'
          this.resetTypeDefaults()
        }
        this.saved = JSON.stringify(this.payload())
      } catch { this.failed = true } finally { this.loading = false }
    },
    apply (plan) {
      this.plan = plan
      const form = { exit_policy: 'allow', ...plan.form }
      dates.forEach(k => { form[k] = this.fmt(form[k]).replace(' ', 'T') })
      if (!plan.exam_id) {
        form.class_ids = form.class_ids.filter(id => this.groups.some(g => g.id === id))
        if (form.class_ids.length !== plan.form.class_ids.length) this.$Message.warning('已忽略无法使用的班级，请重新确认')
      }
      this.form = form
      this.addition = ''
      this.query = ''
      this.saved = JSON.stringify(this.payload())
    },
    resetTypeDefaults () {
      this.form.require_fullscreen = this.form.anti_switch_screen = this.form.disable_ai = !this.homework
      this.changeType()
    },
    changeType () {
      if (this.form.manual_release) this.form.score_public_time = ''
      if (!this.homework) this.form.late_deadline = ''
      if (this.homework || !this.form.show_verdict) this.form.real_time_rank = false
    },
    changeCount (event) {
      const n = Number(event.target.value)
      if (this.form.problems.some(item => item.paper_index > n)) {
        event.target.value = this.form.paper_count
        return this.$Message.warning('请先移除多余套卷中的题目')
      }
      this.form.paper_count = n
      this.form.problems.forEach(item => { item.paper_index = n === 1 ? 0 : (item.paper_index || 1) })
      this.paper = 1
    },
    go (step) {
      this.step = step
      this.$nextTick(() => { this.$el.scrollIntoView({ block: 'start' }) })
    },
    next () {
      const f = this.form
      const warn = msg => this.$Message.warning(msg)
      if (this.step === 1) {
        if (!f.title || !f.class_ids.length) return warn('请填写名称并选择参加班级')
        if (!f.start_time || !f.end_time || f.start_time >= f.end_time) return warn('请设置有效的开始和结束时间')
        if (Date.parse(f.end_time + '+08:00') <= Date.now()) return warn('结束时间须晚于当前时间')
        if (f.late_deadline && f.late_deadline <= f.end_time) return warn('迟交截止须晚于结束时间')
        if (f.duration_minutes * 60000 > Date.parse((f.late_deadline || f.end_time) + '+08:00') - Date.parse(f.start_time + '+08:00')) return warn('个人限时不能超过开放时长')
        if (!Number.isInteger(f.duration_minutes) || f.duration_minutes < 0) return warn('限时应为非负整数')
      }
      if (this.step === 2) {
        if (!Number.isInteger(f.max_submissions) || f.max_submissions < 0) return warn('提交次数应为非负整数')
        if (f.score_public_time && f.score_public_time < (f.late_deadline || f.end_time)) return warn('公布成绩须在最终截止之后')
      }
      if (this.step === 3) {
        if (f.problems.some(p => !p.question)) return warn('请先移除失效题目')
        if (f.problems.some(p => !Number.isInteger(p.score) || p.score < 1 || p.score > 10000)) return warn('每题分值应为 1 至 10000 的整数')
        if (!this.totals[0] || new Set(this.totals).size > 1) return warn('每套卷至少一道题，且总分须一致')
        this.paper = 1
      }
      if (this.step === 4) return this.save(true)
      this.go(this.step + 1)
    },
    payload () {
      const data = { ...this.form }
      dates.forEach(k => { data[k] = data[k] || null })
      data.problems = data.problems.map(p => ({
        problem_id: p.problem_id, score: p.score, paper_index: p.paper_index, version: p.question?.version, explanation: p.explanation || ''
      }))
      return data
    },
    async save (review) {
      if (!this.form.title || !this.form.class_ids.length) return this.$Message.warning('保存草稿至少需要名称和参加班级')
      if (await this.act('save')) {
        if (review) this.go(5)
        else this.$Message.success('已保存到班级的考试与作业列表')
      }
    },
    async reload () {
      this.busy = true
      try { this.apply((await api.getExamPlan(this.plan.id)).data.data) } catch { /* 接口层提示 */ } finally { this.busy = false }
    },
    async confirm (action, row) {
      const messages = {
        publish: ['确认发布', '将向 ' + this.plan.roster.length + ' 位考生发布。题面、分值和时间将锁定。'],
        remove: ['移除考生', '确定从本场名单移除 ' + row?.username + ' 吗？班级成员不受影响。'],
        archive: ['归档考试', '归档后保留试卷、名单和成绩，供后续查阅。']
      }
      const [title, message] = messages[action]
      try { await ElMessageBox.confirm(message, title, { confirmButtonText: title, cancelButtonText: '取消' }) } catch { return }
      await this.act(action, row?.user_id)
    },
    async act (action, userId) {
      if (this.busy) return false
      this.busy = true
      try {
        const res = await api.updateExamPlan({
          ...(action === 'save' ? this.payload() : {}), action, plan_id: this.plan.id,
          revision: this.plan.revision, user_id: userId, roster_version: this.plan.roster_version
        })
        this.apply(res.data.data)
        if (!this.embedded && !this.$route.query.plan) {
          this.$router.replace({ query: { ...this.$route.query, plan: this.plan.id } })
        }
        if (action !== 'save') this.$Message.success({ publish: '发布成功', archive: '已归档', remove: '已移除考生', add: '已补录考生' }[action])
        return true
      } catch { return false } finally { this.busy = false }
    }
  }
}
</script>

<style lang="less">
@import "./classroom.less";
.school-page.exam-builder {
  scroll-margin-top: 80px;
  .heading { margin: 22px 0; }
  fieldset { min-width: 0; border: 0; margin: 0; padding: 0; }
  .steps { display: grid; grid-template-columns: repeat(5,1fr); margin-bottom: 18px; overflow-x: auto; }
  .steps button {
    display: flex; align-items: center; justify-content: center; white-space: nowrap; gap: 8px; padding: 12px;
    border: 0; border-bottom: 2px solid var(--line); background: transparent; color: var(--muted); font: inherit;
    b { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #e7edf5; }
    &.past, &.current { color: var(--accent); border-color: #95afd8; }
    &.past { cursor: pointer; }
    &.current { font-weight: 600; border-color: var(--accent); b { background: var(--accent); color: white; } }
  }
  .secondary, input:not([type=checkbox]), select, textarea {
    border: 1px solid #d0dbea; border-radius: 6px; background: white; color: var(--ink);
    font: inherit; padding: 8px 10px; min-width: 0; max-width: 100%;
    &:focus-visible { outline: 2px solid #8ab1ec; }
  }
  input[type=checkbox] { accent-color: var(--accent); width: 16px; height: 16px; flex-shrink: 0; }
  .secondary { padding: 6px 12px; color: var(--accent); cursor: pointer; }
  .secondary:disabled { color: #97a6bc; cursor: default; }
  .work-panel { background: white; border: 1px solid var(--line); border-radius: 10px; padding: 24px; min-width: 0; }
  .form-grid {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 28px; margin-top: 22px;
    > label { display: grid; align-content: start; gap: 6px; }
    small { color: var(--muted); font-size: 13px; display: block; }
    .wide { grid-column: 1/-1; }
    .class-choices { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 7px; }
    .class-choices label, .checks label { display: flex; gap: 9px; align-items: center; cursor: pointer; }
    .class-choices label { border: 1px solid var(--line); border-radius: 6px; padding: 8px 12px; }
    .class-choices .picked { background: #f1f6ff; color: var(--accent); border-color: #95afd8; }
    .checks { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(310px,100%),1fr)); gap: 18px; padding-top: 20px; border-top: 1px solid var(--line); }
  }
  .warning { color: #985314; }
  .preview .description { white-space: pre-wrap; padding: 15px 0; }
  .preview .paper-question { padding: 22px 0; border-top: 1px solid var(--line); margin-top: 12px; }
  .details { display: grid; grid-template-columns: 88px 1fr; gap: 10px; margin: 18px 0; dt { color: var(--muted); } }
  .notice { background: #f0f5fd; color: #214577; padding: 12px; border-radius: 6px; }
  .roster, .table-wrap, .add-row { margin-top: 16px; }
  .table-wrap { max-height: 420px; }
  footer {
    position: sticky; bottom: 0; z-index: 3; padding: 12px 16px; margin-top: 12px;
    background: #fff; border: 1px solid var(--line); border-radius: 8px;
  }
  @media (max-width: 680px) {
    .work-panel { padding: 14px; }
    .form-grid { grid-template-columns: 1fr; }
    .steps button { flex-direction: column; font-size: 12px; padding: 7px 3px; }
  }
}
</style>
