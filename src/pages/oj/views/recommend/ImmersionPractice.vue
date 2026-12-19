<template>
  <div class="problem-page-root">
    <div v-if="loading" class="loading-state">
      <Spin size="large">
        <Icon type="ios-loading" size="48" class="spin-icon"></Icon>
        <div>{{ $t('m.Immersion_Loading') }}</div>
      </Spin>
    </div>

    <div v-else-if="!problemList.length" class="empty-state">
      <Icon type="ios-sad-outline" size="64" />
      <p>{{ $t('m.No_Recommendations_Immersion') }}</p>
      <Button type="primary" @click="goProblemList">去题目列表</Button>
      <Button @click="refetch" style="margin-left: 8px">重新加载</Button>
    </div>

    <template v-else>
      <!-- 左侧：推荐题目列表（竞赛侧栏样式） -->
      <div class="recommend-sidebar">
        <div class="sidebar-header">
          <Icon type="ios-photos" size="16" />
          <span>推荐题目</span>
          <span class="sidebar-count">{{ problemList.length }}</span>
        </div>
        <div class="sidebar-list">
          <div
            v-for="(p, idx) in problemList"
            :key="p._id || idx"
            class="sidebar-item"
            :class="{ active: idx === currentIndex, solved: p.my_status === 0 }"
            @click="jumpTo(idx)"
          >
            <span class="sidebar-idx">{{ idx + 1 }}</span>
            <span class="sidebar-ptitle" :title="(p.reason ? p.reason + ' | ' : '') + (p.title || '')">{{ cleanTitle(p.title) }}</span>
            <Icon v-if="p.my_status === 0" type="ios-checkmark-circle" class="sidebar-solved-icon" />
          </div>
        </div>
        <div class="sidebar-footer">
          <div class="sidebar-nav-btns">
            <Button size="small" :disabled="currentIndex <= 0" @click="prevProblem">
              <Icon type="ios-arrow-back" /> 上一题
            </Button>
            <Button size="small" :disabled="currentIndex >= problemList.length - 1" @click="nextProblem">
              下一题 <Icon type="ios-arrow-forward" />
            </Button>
          </div>
          <Button size="small" type="info" ghost @click="refetch" style="width: 100%; margin-top: 6px">
            <Icon type="ios-refresh" /> 换一批推荐
          </Button>
        </div>
      </div>

      <!-- 右侧：2×2 四卡片做题区（同题目页布局） -->
      <div class="flex-container full-width-layout recommend-mode">
        <div id="problem-main">
          <div class="layout-toggle-row">
            <div class="toggle-left">
              <el-button icon="el-icon-arrow-left" size="small" plain @click="$router.back()">返回</el-button>
            </div>
            <div v-if="currentProblem.reason" class="reason-note-top">
              <span class="rn-dot"></span>
              <span>{{ currentProblem.reason }}</span>
            </div>
          </div>

          <div class="quad-grid" ref="quadGrid" :style="gridStyle">
            <div class="q-col q-col-left">
              <Panel class="q-card q-tl" :padding="40" shadow :style="{height: leftTopHeight + '%'}">
                <template #title><div class="problem-title-header">
                  <span class="problem-title-id">#{{ currentProblem._id }}.</span>
                  <span class="problem-title-text">{{ cleanTitle(currentProblem.title) }}</span>
                  <span class="diff-tag" :class="diffClass">{{ diffLabel }}</span>
                </div></template>
                <div id="problem-content" class="markdown-body">
                  <p class="title">{{ $t('m.Description') }}</p>
                  <p class="content" v-html="currentProblem.description"></p>
                  <p class="title">{{ $t('m.Input') }}</p>
                  <p class="content" v-if="currentProblem.input_description" v-html="currentProblem.input_description"></p>
                  <p class="content placeholder" v-else>{{ $t('m.None') }}</p>
                  <p class="title">{{ $t('m.Output') }}</p>
                  <p class="content" v-if="currentProblem.output_description" v-html="currentProblem.output_description"></p>
                  <p class="content placeholder" v-else>{{ $t('m.None') }}</p>

                  <div v-if="currentProblem.samples && currentProblem.samples.length">
                    <div v-for="(sample, index) of currentProblem.samples" :key="index">
                      <div class="sample">
                        <div class="sample-input">
                          <p class="title">{{ $t('m.Sample_Input') }} {{ index + 1 }}
                            <a class="copy"
                               v-clipboard:copy="sample.input"
                               v-clipboard:success="onCopy"
                               v-clipboard:error="onCopyError">
                              <Icon type="ios-clipboard"></Icon>
                            </a>
                          </p>
                          <pre>{{ sample.input }}</pre>
                        </div>
                        <div class="sample-output">
                          <p class="title">{{ $t('m.Sample_Output') }} {{ index + 1 }}</p>
                          <pre>{{ sample.output }}</pre>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div v-if="currentProblem.hint">
                    <p class="title">{{ $t('m.Hint') }}</p>
                    <Card dis-hover>
                      <div class="content" v-html="currentProblem.hint"></div>
                    </Card>
                  </div>

                  <div v-if="currentProblem.source">
                    <p class="title">{{ $t('m.Source') }}</p>
                    <p class="content">{{ currentProblem.source }}</p>
                  </div>
                </div>
              </Panel>

              <div class="q-splitter q-splitter-h" @mousedown="startRowResize('left', $event)"></div>

              <AICard
                class="q-card q-bl"
                title="智能解题提示"
                icon="ios-bulb"
                iconColor="#ff9900"
                btnText="获取提示"
                btnType="warning"
                :fetchFn="fetchHint"
                :streamFn="fetchHintStream"
              />
            </div>

            <div class="q-splitter q-splitter-v" @mousedown="startColResize($event)"></div>

            <div class="q-col q-col-right">
              <Card class="q-card q-tr" :padding="20" id="submit-code" dis-hover :style="{height: rightTopHeight + '%'}">
                <div class="q-meta-grid">
                  <span class="q-meta-item"><b>ID</b>{{ currentProblem._id || '—' }}</span>
                  <span class="q-meta-item"><b>{{ $t('m.Time_Limit') }}</b>{{ currentProblem.time_limit || 1000 }}MS</span>
                  <span class="q-meta-item"><b>{{ $t('m.Memory_Limit') }}</b>{{ currentProblem.memory_limit || 256 }}MB</span>
                  <span class="q-meta-item"><b>{{ $t('m.IOMode') }}</b>{{ currentProblemIO }}</span>
                  <span v-if="currentProblem.difficulty" class="q-meta-item"><b>{{ $t('m.Level') }}</b>{{ difficultyText }}</span>
                  <span class="q-meta-item q-meta-tags"><b>{{ $t('m.Tags') }}</b>
                    <Tag v-for="tag in currentProblem.tags" :key="tag" size="small">{{ tagDisplayName(tag) }}</Tag>
                  </span>
                </div>

                <CodeMirror ref="codeMirror" :value.sync="code"
                            :languages="problemLanguages"
                            :language="language"
                            :theme="theme"
                            @resetCode="onResetToTemplate"
                            @changeTheme="onChangeTheme"
                            @changeLang="onChangeLang"></CodeMirror>

                <div class="submit-row">
                  <div class="submit-row-left">
                    <Button type="primary" icon="ios-create" :loading="submitting" @click="submitCode"
                            :disabled="!code.trim()">
                      <span v-if="submitting">{{ $t('m.Submitting') }}</span>
                      <span v-else>{{ $t('m.Submit') }}</span>
                    </Button>
                    <Button type="success" v-if="submissionId" @click="handleRoute('/status/' + submissionId)">
                      <Icon type="ios-pulse"></Icon>
                      查看状态
                    </Button>
                  </div>
                </div>

                <div class="status" v-if="statusVisible">
                  <span>{{ $t('m.Status') }}</span>
                  <Tag type="dot" :color="submissionStatus.color" @click.native="handleRoute('/status/' + submissionId)">
                    {{ $t('m.' + submissionStatus.text.replace(/ /g, '_')) }}
                  </Tag>
                </div>

                <div class="alert-row">
                  <Alert v-if="currentProblem.my_status === 0 && !statusVisible" type="success" show-icon>
                    {{ $t('m.You_have_solved_the_problem') }}
                  </Alert>
                </div>
              </Card>

              <div class="q-splitter q-splitter-h" @mousedown="startRowResize('right', $event)"></div>

              <Card class="q-card q-br" dis-hover :padding="20">
                <div class="self-test-section">
                  <div class="self-test-head">
                    <p class="self-test-label">{{ $t('m.Self_Test') }}</p>
                    <Button type="primary" :loading="selfTesting" @click="runSelfTest">
                      {{ $t('m.Self_Test') }}
                    </Button>
                  </div>
                  <div class="self-test-row">
                    <div class="self-test-left">
                      <p class="self-test-col-title">{{ $t('m.Self_Test_Input') }}</p>
                      <textarea v-model="selfTestInput" rows="5"
                                :placeholder="$t('m.Self_Test_Placeholder')"
                                class="self-test-textarea"></textarea>
                    </div>
                    <div class="self-test-right">
                      <p class="self-test-col-title">
                        {{ $t('m.Self_Test_Output') }}
                        <span v-if="selfTestResult" class="self-test-meta" :class="{ success: selfTestResult.success }">
                          <span v-if="selfTestResult.success" class="self-test-tag self-test-tag-success">{{ $t('m.Self_Test_Run') }} {{ $t('m.Success') }}</span>
                          <span v-else class="self-test-tag self-test-tag-error">{{ $t('m.Error') }}</span>
                          <span v-if="selfTestResult.success" class="meta-text">{{ $t('m.Time') }}: {{ selfTestResult.time_cost }}ms</span>
                          <span v-if="selfTestResult.success" class="meta-text">{{ $t('m.Memory') }}: {{ (selfTestResult.memory_cost / 1024 / 1024).toFixed(2) }}MB</span>
                        </span>
                      </p>
                      <pre v-if="selfTestResult" class="self-test-pre">{{ selfTestResult.output || selfTestResult.error }}</pre>
                      <pre v-else class="self-test-pre self-test-pre-empty">{{ $t('m.Self_Test_Output_Hint') }}</pre>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </template>

    <div v-if="resultVisible" class="result-overlay" @click.self="resultVisible = false">
      <div class="result-modal">
        <div class="result-close" @click="resultVisible = false">
          <Icon type="ios-close" size="24" />
        </div>

        <table class="result-meta-table">
          <tr><td class="meta-label">{{ $t('m.Problem') }}</td><td class="meta-value">{{ currentProblem._id }} {{ currentProblem.title }}</td></tr>
          <tr><td class="meta-label">{{ $t('m.Submit_Time') }}</td><td class="meta-value">{{ submissionDetail.create_time | localtime }}</td></tr>
          <tr><td class="meta-label">{{ $t('m.Language') }}</td><td class="meta-value">{{ submissionDetail.language }}</td></tr>
          <tr><td class="meta-label">{{ $t('m.Memory') }}</td><td class="meta-value">{{ (submissionDetail.statistic_info.memory_cost || 0) / 1024 }} / {{ (currentProblem.memory_limit || 256) * 1024 }} KB</td></tr>
          <tr><td class="meta-label">{{ $t('m.Time') }}</td><td class="meta-value">{{ submissionDetail.statistic_info.time_cost || 0 }} / {{ currentProblem.time_limit || 1000 }} ms</td></tr>
          <tr><td class="meta-label">{{ $t('m.Status') }}</td><td class="meta-value result-status" :class="resultHeaderClass">{{ resultTitle }}</td></tr>
        </table>

        <div v-if="compileError" class="compile-error-section">
          <h4>{{ $t('m.Compile_Error') }}</h4>
          <pre>{{ submissionDetail.statistic_info.err_info }}</pre>
        </div>

        <div v-else class="testcases-table-wrap">
          <h4 class="testcases-title">{{ $t('m.Test_Case_Details') }}</h4>
          <table class="testcases-table">
            <thead>
              <tr>
                <th>{{ $t('m.Test_Case') }}</th>
                <th>{{ $t('m.Memory') }}(KB)</th>
                <th>{{ $t('m.Time') }}(ms)</th>
                <th>{{ $t('m.Result') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="tc in testCases" :key="tc.test_case" :class="tcStatusClass(tc.result)">
                <td>{{ tc.test_case }}</td>
                <td>{{ tc.memory }}</td>
                <td>{{ tc.cpu_time }}</td>
                <td>{{ tcStatusText(tc.result) }}</td>
              </tr>
            </tbody>
          </table>

          <div v-if="failedDetails.length" class="failed-details-section">
            <h4 class="failed-details-title">{{ $t('m.Failed_Test_Cases') }}</h4>
            <div v-for="fd in failedDetails" :key="fd.test_case" class="failed-case">
              <p class="failed-case-header">
                <span class="tc-badge tc-badge-fail">{{ $t('m.Test_Case') }} {{ fd.test_case }}</span>
              </p>
              <div class="failed-io">
                <div class="failed-io-block">
                  <span class="io-label">{{ $t('m.Self_Test_Input') }}</span>
                  <pre>{{ fd.input }}</pre>
                </div>
                <div class="failed-io-block">
                  <span class="io-label">{{ $t('m.Expected_Output') }}</span>
                  <pre>{{ fd.expected }}</pre>
                </div>
                <div class="failed-io-block">
                  <span class="io-label">{{ $t('m.Your_Output') }}</span>
                  <pre>{{ fd.your_output }}</pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import api from '@oj/api'
import { mapGetters } from 'vuex'
import { JUDGE_STATUS } from '@/utils/constants'
import storage from '@/utils/storage'
import CodeMirror from '@oj/components/CodeMirror.vue'
import AICard from '@oj/components/AICard.vue'
import { tagDisplayName } from '@/i18n'

const IMMERSION_PREFS_KEY = 'immersion_practice_prefs'

export default {
  name: 'ImmersionPractice',
  components: { CodeMirror, AICard },
  data () {
    return {
      loading: true,
      problemList: [],
      currentIndex: 0,
      code: '',
      language: 'C++',
      theme: 'solarized',
      submitting: false,
      selfTesting: false,
      selfTestInput: '',
      selfTestResult: null,
      submissionId: '',
      statusVisible: false,
      resultVisible: false,
      submissionDetail: { statistic_info: {}, info: {} },
      refreshTimer: null,
      _savedPrefs: { language: '', theme: 'solarized' },
      leftWidth: 50,
      leftTopHeight: 83,
      rightTopHeight: 74
    }
  },
  computed: {
    ...mapGetters(['isAuthenticated']),
    currentProblem () {
      return this.problemList[this.currentIndex] || {}
    },
    problemLanguages () {
      const p = this.currentProblem
      if (p.languages && p.languages.length) return p.languages.sort()
      return ['C', 'C++', 'Java', 'Python3', 'Go', 'JavaScript'].sort()
    },
    diffLabel () {
      const d = this.currentProblem.difficulty
      if (typeof d === 'number') {
        if (d <= 1) return '简单'
        if (d <= 2) return '普通'
        if (d <= 3) return '中等'
        if (d <= 4) return '较难'
        return '困难'
      }
      return String(d || '未知')
    },
    diffClass () {
      const d = this.currentProblem.difficulty
      if (typeof d === 'number') {
        if (d <= 1) return 'easy'
        if (d <= 2) return 'easy'
        if (d <= 3) return 'mid'
        return 'hard'
      }
      if (d === 'Low') return 'easy'
      if (d === 'Mid') return 'mid'
      return 'hard'
    },
    difficultyText () {
      const d = this.currentProblem.difficulty
      if (typeof d === 'number') {
        if (d <= 1) return this.$t('m.Low')
        if (d <= 2) return this.$t('m.Low')
        if (d <= 3) return this.$t('m.Mid')
        if (d <= 4) return this.$t('m.Mid')
        return this.$t('m.High')
      }
      return this.$t('m.' + d, String(d))
    },
    currentProblemIO () {
      const p = this.currentProblem
      if (p.io_mode && p.io_mode.io_mode) return p.io_mode.io_mode
      return 'Standard IO'
    },
    gridStyle () {
      return {
        gridTemplateColumns: `${this.leftWidth}% 10px 1fr`
      }
    },
    submissionStatus () {
      return {
        text: this.submissionDetail.result !== undefined ? (JUDGE_STATUS[this.submissionDetail.result] ? JUDGE_STATUS[this.submissionDetail.result].name : 'Pending') : 'Pending',
        color: this.submissionDetail.result !== undefined ? (JUDGE_STATUS[this.submissionDetail.result] ? JUDGE_STATUS[this.submissionDetail.result].color : 'default') : 'default'
      }
    },
    resultTitle () {
      const r = this.submissionDetail.result
      const map = {
        '-2': this.$t('m.Compile_Error'),
        '-1': this.$t('m.Wrong_Answer'),
        '0': this.$t('m.Accepted'),
        '1': this.$t('m.CPU_Time_Limit_Exceeded'),
        '2': this.$t('m.Real_Time_Limit_Exceeded'),
        '3': this.$t('m.Memory_Limit_Exceeded'),
        '4': this.$t('m.Runtime_Error'),
        '5': this.$t('m.System_Error'),
        '8': this.$t('m.Partially_Accepted')
      }
      return map[r] || this.$t('m.Unknown')
    },
    resultHeaderClass () {
      const r = this.submissionDetail.result
      if (r === 0) return 'result-ac'
      if (r === 8) return 'result-pa'
      return 'result-fail'
    },
    compileError () {
      return this.submissionDetail.result === -2
    },
    testCases () {
      const info = this.submissionDetail.info
      if (info && info.data) return info.data
      return []
    },
    failedDetails () {
      return this.submissionDetail.failed_testcase_details || []
    }
  },
  watch: {
    currentIndex () {
      this.loadCurrentProblem()
    }
  },
  created () {
    if (!this.isAuthenticated) {
      this.$router.push({ name: 'home' })
      return
    }
    this._restorePrefs()
    this.loadProblems()
  },
  mounted () {
    this._resizeHandler = () => { this.fixLayoutHeights() }
    window.addEventListener('resize', this._resizeHandler)
  },
  beforeUnmount () {
    this._savePrefs()
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer)
      this.refreshTimer = null
    }
    window.removeEventListener('mousemove', this.onGridResize)
    window.removeEventListener('mouseup', this.endGridResize)
    window.removeEventListener('resize', this._resizeHandler)
    if (this._resizeRAF) {
      cancelAnimationFrame(this._resizeRAF)
      this._resizeRAF = null
    }
  },
  methods: {
    tagDisplayName,
    cleanTitle (title) {
      if (!title) return title
      return title.replace(/^「[^」]*」\s*/, '')
    },
    _restorePrefs () {
      const saved = storage.get(IMMERSION_PREFS_KEY)
      if (saved) {
        this._savedPrefs = {
          language: saved.language || '',
          theme: saved.theme || 'solarized'
        }
        this.theme = this._savedPrefs.theme
      }
    },
    _savePrefs () {
      storage.set(IMMERSION_PREFS_KEY, {
        language: this.language,
        theme: this.theme
      })
    },
    loadProblems () {
      this.loading = true
      return api.getImmersionRecommendations({ limit: 15, offset: 0 })
        .then(res => {
          const data = res.data || res || {}
          this.problemList = data.problems || data.recommendations || []
          this.loading = false
          if (this.problemList.length) {
            this.loadCurrentProblem()
          }
        })
        .catch(() => {
          this.loading = false
        })
    },
    loadCurrentProblem () {
      const p = this.currentProblem
      if (!p || (!p.id && !p._id)) return
      const problemId = p._id || p.id
      this.statusVisible = false
      this.selfTestResult = null
      this.selfTestInput = ''
      api.getProblem(problemId).then(res => {
        const problem = res.data.data
        if (problem) {
          this.problemList[this.currentIndex] = { ...this.problemList[this.currentIndex], ...problem }
          if (problem.samples && problem.samples.length > 0) {
            this.selfTestInput = problem.samples[0].input
          }
          const availableLangs = (problem.languages && problem.languages.length) ? problem.languages.sort() : ['C++']
          const savedLang = this._savedPrefs.language
          this.language = (savedLang && availableLangs.includes(savedLang)) ? savedLang : availableLangs[0]
          const templateCode = this.getTemplateCode(this.language)
          this.code = templateCode || this.defaultCode(this.language)
          api.submissionExists(problem._id).then(res => {
            this.problemList[this.currentIndex]['my_status'] = res.data.data ? 0 : -1
          }).catch(() => {})
        }
      }).catch(() => {})
    },
    toApiLanguage (lang) {
      if (lang === 'Python') return 'Python3'
      return lang
    },
    defaultCode (lang) {
      const key = lang === 'Python3' ? 'Python' : lang
      const defaults = {
        'C++': '#include <iostream>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n',
        'C': '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n',
        'Java': 'public class Main {\n    public static void main(String[] args) {\n        \n    }\n}\n',
        'Python': '# Write your code here\n',
        'Go': 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, World!")\n}\n',
        'JavaScript': '// Write your code here\n'
      }
      return defaults[key] || defaults['C++'] || ''
    },
    getTemplateCode (lang) {
      const p = this.currentProblem
      if (!p || !p.template) return null
      if (p.template[lang]) return p.template[lang]
      if (lang === 'Python3' && p.template['Python']) return p.template['Python']
      if (lang === 'Python' && p.template['Python3']) return p.template['Python3']
      return null
    },
    refetch () {
      this.currentIndex = 0
      this.loadProblems()
    },
    prevProblem () {
      if (this.currentIndex > 0) this.currentIndex--
    },
    nextProblem () {
      if (this.currentIndex < this.problemList.length - 1) this.currentIndex++
    },
    jumpTo (idx) {
      if (idx >= 0 && idx < this.problemList.length) this.currentIndex = idx
    },
    handleRoute (route) {
      this.$router.push(route)
    },
    onChangeLang (newLang) {
      const templateCode = this.getTemplateCode(newLang)
      if (templateCode && this.code.trim() === '') {
        this.code = templateCode
      }
      this.language = newLang
    },
    onChangeTheme (newTheme) {
      this.theme = newTheme
    },
    onResetToTemplate () {
      this.$Modal.confirm({
        content: this.$i18n.t('m.Are_you_sure_you_want_to_reset_your_code'),
        onOk: () => {
          const templateCode = this.getTemplateCode(this.language)
          this.code = templateCode || this.defaultCode(this.language)
        }
      })
    },
    fetchHint () {
      const p = this.currentProblem
      const problemId = (p && (p._id || p.id)) || ''
      return api.getProblemHint({
        problem_id: problemId,
        message: `题目《${p.title || ''}》(ID: ${p._id || p.id}) 怎么做？请给我解题提示。`
      })
    },
    fetchHintStream () {
      const p = this.currentProblem
      const problemId = (p && (p._id || p.id)) || ''
      return { url: '/api/spark/problem-hint/stream/', body: { problem_id: problemId, hint_level: 1 } }
    },
    runSelfTest () {
      if (this.code.trim() === '') {
        this.$Message.error(this.$i18n.t('m.Code_can_not_be_empty'))
        return
      }
      this.selfTestResult = null
      this.selfTesting = true
      api.selfTest({
        code: this.code,
        language: this.toApiLanguage(this.language),
        input: this.selfTestInput
      }).then(res => {
        const result = res.data.data
        if (res.data.error === null) {
          this.selfTestResult = {
            success: true,
            output: result.output || '',
            time_cost: result.time_cost || 0,
            memory_cost: result.memory_cost || 0
          }
        } else {
          this.selfTestResult = {
            success: false,
            error: res.data.data || res.data.error || 'Unknown error'
          }
        }
        this.selfTesting = false
      }).catch(() => {
        this.selfTesting = false
        this.$Message.error('Self test failed')
      })
    },
    submitCode () {
      if (this.code.trim() === '') {
        this.$Message.error(this.$i18n.t('m.Code_can_not_be_empty'))
        return
      }
      const problem = this.currentProblem
      const problemId = (problem && (problem._id || problem.id)) || null
      if (!problemId) {
        this.$Message.error('题目信息不完整')
        return
      }
      this.submissionId = ''
      this.submissionDetail = { statistic_info: {}, info: {} }
      this.statusVisible = true
      this.submitting = true
      api.submitCode({
        problem_id: problemId,
        language: this.toApiLanguage(this.language),
        code: this.code
      }).then(res => {
        this.submissionId = res.data.data && res.data.data.submission_id
        this.submitting = false
        this.checkSubmissionStatus()
      }).catch(() => {
        this.submitting = false
        this.statusVisible = false
      })
    },
    checkSubmissionStatus () {
      if (this.refreshTimer) {
        clearTimeout(this.refreshTimer)
      }
      const poll = () => {
        api.getSubmission(this.submissionId).then(res => {
          this.submissionDetail = res.data.data
          if (Object.keys(res.data.data.statistic_info).length !== 0) {
            this.submitting = false
            this.resultVisible = true
            this.refreshTimer = null
          } else {
            this.refreshTimer = setTimeout(poll, 2000)
          }
        }).catch(() => {
          this.submitting = false
          this.refreshTimer = null
        })
      }
      this.refreshTimer = setTimeout(poll, 2000)
    },
    tcStatusClass (result) {
      if (result === 0) return 'tc-ac'
      return 'tc-fail'
    },
    tcStatusText (result) {
      if (result === 0) return this.$t('m.Accepted')
      if (result === -1) return this.$t('m.Wrong_Answer')
      if (result === 1) return this.$t('m.CPU_Time_Limit_Exceeded')
      if (result === 2) return this.$t('m.Real_Time_Limit_Exceeded')
      if (result === 3) return this.$t('m.Memory_Limit_Exceeded')
      if (result === 4) return this.$t('m.Runtime_Error')
      if (result === 8) return this.$t('m.Partially_Accepted')
      return 'Error'
    },
    onCopy () {
      this.$Message.success('Code copied')
    },
    onCopyError () {
      this.$Message.error('Failed to copy code')
    },
    goProblemList () {
      this.$router.push({ name: 'problem-list' })
    },
    startColResize (e) {
      this.beginGridResize('col', e)
    },
    startRowResize (side, e) {
      this.beginGridResize(side === 'left' ? 'rowLeft' : 'rowRight', e)
    },
    beginGridResize (dir, e) {
      const splitter = e.target
      const container = dir === 'col' ? this.$refs.quadGrid : splitter.parentElement
      if (!container) return
      this._resizeDir = dir
      this._resizeRect = container.getBoundingClientRect()
      this._resizeCardEl = dir === 'col' ? null : splitter.previousElementSibling
      this._dragVal = null
      window.addEventListener('mousemove', this.onGridResize)
      window.addEventListener('mouseup', this.endGridResize)
      document.body.style.cursor = dir === 'col' ? 'col-resize' : 'row-resize'
      document.body.style.userSelect = 'none'
      e.preventDefault()
    },
    onGridResize (e) {
      this._moveEvent = e
      if (this._resizeRAF) return
      this._resizeRAF = requestAnimationFrame(() => {
        this._resizeRAF = null
        const ev = this._moveEvent
        if (!ev || !this._resizeDir || !this._resizeRect) return
        const rect = this._resizeRect
        if (this._resizeDir === 'col') {
          const w = Math.min(Math.max(((ev.clientX - rect.left - 5) / rect.width) * 100, 30), 70)
          this._dragVal = w
          if (this.$refs.quadGrid) this.$refs.quadGrid.style.gridTemplateColumns = `${w}% 10px 1fr`
        } else {
          const h = Math.min(Math.max(((ev.clientY - rect.top - 5) / rect.height) * 100, 15), 85)
          this._dragVal = h
          if (this._resizeCardEl) this._resizeCardEl.style.height = h + '%'
        }
      })
    },
    endGridResize () {
      if (this._dragVal != null) {
        if (this._resizeDir === 'col') {
          this.leftWidth = this._dragVal
        } else if (this._resizeDir === 'rowLeft') {
          this.leftTopHeight = this._dragVal
        } else if (this._resizeDir === 'rowRight') {
          this.rightTopHeight = this._dragVal
        }
      }
      this._resizeDir = null
      this._dragVal = null
      this._resizeCardEl = null
      if (this._resizeRAF) {
        cancelAnimationFrame(this._resizeRAF)
        this._resizeRAF = null
      }
      window.removeEventListener('mousemove', this.onGridResize)
      window.removeEventListener('mouseup', this.endGridResize)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      this.fixLayoutHeights()
    },
    fixLayoutHeights () {
      if (this.$refs.codeMirror && this.$refs.codeMirror.editor) {
        this.$refs.codeMirror.editor.refresh()
      }
    }
  },
  updated () {
    if (this._resizeDir) return
    this.fixLayoutHeights()
  }
}
</script>

<style lang="less" scoped>
.problem-page-root {
  .loading-state, .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 60vh;
    color: #808695;

    .spin-icon {
      animation: spin 1s linear infinite;
      margin-bottom: 16px;
    }

    p {
      margin: 16px 0;
      font-size: 17px;
    }
  }
}

@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

.flex-container.full-width-layout {
  max-width: none;
  width: 100%;
  padding: 0;
  background: #f5f7fa;
  margin: 0;
  position: fixed;
  top: 56px;
  left: 0;
  right: 0;
  bottom: 30px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  z-index: 20;

  #problem-main {
    margin-right: 0;
    flex: 1 1 0%;
    min-width: 0;
    min-height: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    padding: 0 10px 10px;

    .layout-toggle-row {
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 0;
      gap: 12px;

      .toggle-left {
        flex-shrink: 0;
      }

      .reason-note-top {
        display: flex;
        align-items: center;
        gap: 10px;
        color: #1e3a8a;
        font-size: 13px;
        font-weight: 500;
        padding: 6px 14px;
        background: #e8f0fe;
        border-radius: 8px;
        border-left: 4px solid #1e3a8a;
        flex: 0 1 auto;
        min-width: 0;
        overflow: hidden;

        span:last-child {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .rn-dot {
          flex-shrink: 0;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #1e3a8a;
        }
      }
    }

    .quad-grid {
      flex: 1 1 0%;
      min-height: 0;
      width: 100%;
    }
  }
}

.problem-title-header {
  display: flex;
  align-items: center;
  gap: 10px;

  .problem-title-id {
    font-size: 2rem;
    font-weight: 700;
    font-family: inherit;
    color: #1e3a8a;
  }

  .problem-title-text {
    font-size: 2rem;
    font-weight: 700;
    font-family: inherit;
    color: #111827;
  }

  .diff-tag {
    display: inline-block;
    font-size: 13px;
    font-weight: 600;
    padding: 2px 12px;
    border-radius: 4px;
    line-height: 20px;
    flex-shrink: 0;

    &.easy { background: #19be6b; color: #fff; }
    &.mid { background: #f90; color: #fff; }
    &.hard { background: #ed4014; color: #fff; }
  }
}

#problem-content {
  padding: 24px;
  word-break: break-word;
  overflow-wrap: break-word;
  min-width: 0;

  :deep(pre) {
    overflow-x: auto;
  }

  :deep(img) {
    max-width: 100%;
    height: auto;
  }

  :deep(table) {
    display: block;
    overflow-x: auto;
    max-width: 100%;
  }

  .title {
    font-size: 1.4rem;
    font-weight: 600;
    margin: 40px 0 16px 0;
    color: #1e3a8a;
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 10px;
    border-bottom: 2px solid #e2e8f0;

    &:first-child {
      margin-top: 0;
    }

    .copy {
      padding-left: 8px;
      color: #3b82f6;
      cursor: pointer;
      transition: color 0.2s;

      &:hover {
        color: #1e3a8a;
      }
    }
  }

  p.content {
    margin-left: 0;
    margin-right: 0;
    margin-bottom: 24px;
    font-size: 15px;
    line-height: 1.85;
    color: #334155;
  }

  .sample {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin-top: 20px;
    margin-bottom: 28px;
    width: 100%;

    @media (max-width: 640px) {
      grid-template-columns: 1fr;
    }

    &-input, &-output {
      display: flex;
      flex-direction: column;
      min-width: 0;

      .title {
        font-size: 1rem;
        margin-bottom: 10px;
        margin-top: 0;
        color: #1e3a8a;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 8px;
        padding-bottom: 0;
        border-bottom: none;
      }
    }

    pre {
      margin: 0;
      background: #f8fafc;
      border: 2px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px;
      font-size: 14px;
      line-height: 1.7;
      max-height: 180px;
      overflow: auto;
      white-space: pre-wrap;
      word-break: break-word;
      color: #334155;
      box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.05);
    }
  }
}

.self-test-section {
  margin-top: 0;
  margin-bottom: 0;

  .self-test-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;

    .self-test-label {
      margin-bottom: 0;
      font-size: 1rem;
      font-weight: 600;
      color: #1e3a8a;
    }
  }

  .self-test-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    width: 100%;
    flex: 1 1 0;
  }

  .self-test-left,
  .self-test-right {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .self-test-col-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: #475569;
    margin-bottom: 8px;
    margin-top: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .self-test-meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-weight: 400;

    .meta-text {
      font-size: 11px;
      color: #64748b;
    }
  }

  .self-test-textarea,
  .self-test-pre {
    width: 100%;
    margin: 0;
    padding: 8px;
    background: #f8fafc;
    border: 2px solid #e2e8f0;
    border-radius: 10px;
    font-family: 'Courier New', monospace;
    font-size: 13px;
    line-height: 1.6;
    color: #334155;
    outline: none;
    resize: none;
    flex: 1 1 0;
    min-height: 0;
    max-height: none;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-all;
    box-sizing: border-box;

    &::placeholder {
      color: #94a3b8;
    }
  }

  .self-test-pre-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    color: #94a3b8;
  }

  .self-test-tag {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 3px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.5;
  }

  .self-test-tag-success {
    background: #19be6b;
    color: #fff;
  }

  .self-test-tag-error {
    background: #ed4014;
    color: #fff;
  }
}

.submit-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;

  .submit-row-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.alert-row {
  margin-top: 8px;
}

.status {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #515a6e;
}

.result-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.result-modal {
  background: #fff;
  border-radius: 8px;
  width: 640px;
  max-width: 90vw;
  max-height: 85vh;
  overflow-y: auto;
  padding: 28px 32px;
  position: relative;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.18);
}

.result-close {
  position: absolute;
  top: 10px;
  right: 14px;
  color: #999;
  cursor: pointer;
  transition: color 0.2s;

  &:hover { color: #333; }
}

.result-meta-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 20px;

  td {
    padding: 6px 0;
    font-size: 13px;
    border-bottom: 1px solid #f0f0f0;
  }

  .meta-label {
    width: 80px;
    color: #808695;
    font-weight: 500;
  }

  .meta-value {
    color: #17233d;
  }

  .result-status {
    font-weight: 700;
    font-size: 15px;

    &.result-ac { color: #19be6b; }
    &.result-pa { color: #f90; }
    &.result-fail { color: #ed4014; }
  }
}

.compile-error-section {
  margin-top: 16px;

  h4 {
    font-size: 14px;
    color: #ed4014;
    margin: 0 0 8px;
  }

  pre {
    background: #fef0f0;
    border: 1px solid #fde2e2;
    border-radius: 6px;
    padding: 12px 16px;
    font-size: 13px;
    line-height: 1.6;
    color: #ed4014;
    white-space: pre-wrap;
    word-break: break-all;
    max-height: 200px;
    overflow-y: auto;
  }
}

.testcases-table-wrap {
  margin-top: 12px;

  .testcases-title {
    font-size: 15px;
    font-weight: 600;
    color: #17233d;
    margin: 0 0 10px;
  }
}

.testcases-table {
  width: 100%;
  border-collapse: collapse;

  th, td {
    padding: 8px 10px;
    font-size: 13px;
    border: 1px solid #e8eaec;
    text-align: center;
  }

  th {
    background: #f5f7fa;
    font-weight: 600;
    color: #515a6e;
  }

  .tc-ac {
    background: #f0faf5;
    color: #19be6b;
  }

  .tc-fail {
    background: #fef0f0;
    color: #ed4014;
  }
}

.failed-details-section {
  margin-top: 18px;

  .failed-details-title {
    font-size: 15px;
    font-weight: 600;
    color: #ed4014;
    margin: 0 0 10px;
  }

  .failed-case {
    margin-bottom: 14px;

    .failed-case-header {
      margin: 0 0 6px;
    }

    .tc-badge-fail {
      font-size: 12px;
      background: #ed4014;
      color: #fff;
      padding: 2px 10px;
      border-radius: 10px;
    }
  }

  .failed-io {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 10px;

    .failed-io-block {
      min-width: 0;

      .io-label {
        font-size: 11px;
        color: #808695;
        display: block;
        margin-bottom: 4px;
      }

      pre {
        margin: 0;
        background: #fafafa;
        border: 1px solid #e8e8e8;
        border-radius: 4px;
        padding: 8px;
        font-size: 11px;
        line-height: 1.5;
        max-height: 140px;
        overflow: auto;
        white-space: pre-wrap;
        word-break: break-all;
        color: #333;
      }
    }
  }
}
</style>

<style lang="less">
/* ===== 沉浸式刷题：左侧推荐题目列表侧栏（竞赛侧栏样式） ===== */
.problem-page-root .recommend-sidebar {
  position: fixed;
  left: 0;
  top: 56px;
  bottom: 0;
  width: 220px;
  z-index: 99;
  background: #fff;
  border-right: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .sidebar-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 14px;
    border-bottom: 1px solid #f1f5f9;
    font-size: 14px;
    font-weight: 600;
    color: #1e3a8a;
    flex-shrink: 0;
    background: #fff;

    .sidebar-count {
      margin-left: auto;
      font-size: 12px;
      color: #94a3b8;
      background: #f1f5f9;
      padding: 2px 8px;
      border-radius: 10px;
    }
  }

  .sidebar-list {
    flex: 1;
    overflow-y: auto;
    padding: 6px 0;

    .sidebar-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      cursor: pointer;
      transition: all 0.15s;
      font-size: 13px;
      border-left: 3px solid transparent;

      &:hover {
        background: #f0f9ff;
      }

      &.active {
        background: #e8f0fe;
        border-left-color: #1e3a8a;
        font-weight: 600;
      }

      .sidebar-idx {
        color: #94a3b8;
        font-size: 12px;
        font-weight: 600;
        min-width: 20px;
        flex-shrink: 0;
        text-align: right;
      }

      &.active .sidebar-idx {
        color: #1e3a8a;
      }

      .sidebar-ptitle {
        color: #334155;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
        min-width: 0;
      }

      &.active .sidebar-ptitle {
        color: #1e3a8a;
      }

      .sidebar-solved-icon {
        color: #19be6b;
        flex-shrink: 0;
        font-size: 15px;
      }
    }
  }

  .sidebar-footer {
    padding: 10px 12px;
    border-top: 1px solid #f1f5f9;
    flex-shrink: 0;
    background: #fff;

    .sidebar-nav-btns {
      display: flex;
      gap: 8px;
      width: 100%;

      .ivu-btn {
        flex: 1;
        min-width: 0;
      }
    }
  }
}

/* 沉浸式刷题主区与左侧推荐侧栏共存：主区左移让出侧栏宽度 */
.flex-container.full-width-layout.recommend-mode {
  left: 220px;
  right: 0;
  width: auto !important;
  z-index: 30;
}

/* ===== 2×2 四卡片网格（与题目页一致的样式体系） ===== */
.problem-page-root .quad-grid {
  display: grid;

  .q-col {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .q-splitter {
    background: transparent;
    border-radius: 4px;
    transition: background 0.15s;
    z-index: 5;

    &:hover {
      background: rgba(30, 58, 138, 0.18);
    }
  }

  .q-splitter-v {
    cursor: col-resize;
  }

  .q-splitter-h {
    cursor: row-resize;
    height: 10px;
    width: 100%;
    flex-shrink: 0;
  }

  .q-card {
    min-width: 0;
    min-height: 0;
    transition: none !important;
  }

  .q-card.ivu-card {
    border-radius: 8px !important;
    overflow: hidden;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.07);
  }

  .q-tl.ivu-card {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;

    > .ivu-card-body {
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;
    }
  }

  .q-tr.ivu-card {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;

    > .ivu-card-body {
      flex: 1 1 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .q-meta-grid {
      flex-shrink: 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 22px;
      padding-bottom: 10px;
      margin-bottom: 12px;
      border-bottom: 1px solid #e8edf3;

      .q-meta-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        color: #475569;
        flex-wrap: wrap;

        b {
          color: #1e3a8a;
          font-weight: 600;
        }
      }
    }

    .cm-outer {
      flex: 1 1 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      margin: 0 0 12px 0;
    }

    .cm-outer .codemirror-editor {
      flex: 1 1 0;
      min-height: 0;
    }

    .cm-outer .CodeMirror {
      height: 100% !important;
    }

    .cm-outer .CodeMirror-scroll {
      min-height: 0 !important;
      max-height: none !important;
    }

    .submit-row,
    .status,
    .alert-row {
      flex-shrink: 0;
    }
  }

  .ai-response-card {
    margin: 0 !important;
    border-radius: 8px !important;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.07);

    > .ivu-card-body {
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;
    }
  }

  .q-br.ivu-card {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;

    > .ivu-card-body {
      flex: 1 1 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
    }

    .self-test-section {
      flex: 1 1 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
      margin: 0;
    }
  }
}

/* 卡片内细滚动条 */
.problem-page-root ::-webkit-scrollbar,
.problem-page-root *::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.problem-page-root ::-webkit-scrollbar-thumb,
.problem-page-root *::-webkit-scrollbar-thumb {
  background: #c4ccd8;
  border-radius: 4px;
}

.problem-page-root ::-webkit-scrollbar-thumb:hover,
.problem-page-root *::-webkit-scrollbar-thumb:hover {
  background: #a9b4c6;
}

.problem-page-root ::-webkit-scrollbar-track,
.problem-page-root *::-webkit-scrollbar-track {
  background: transparent;
}

/* 沉浸式刷题页为全屏固定布局，禁用页面级滚动条 */
html:has(.problem-page-root .recommend-sidebar),
body:has(.problem-page-root .recommend-sidebar) {
  overflow: hidden;
}
</style>
