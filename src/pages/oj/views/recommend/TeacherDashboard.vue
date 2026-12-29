<template>
  <div class="teacher-dashboard">
    <div v-if="!canAccess" class="no-access">
      <el-icon-warning/>
      <p>仅教师可访问此页面</p>
    </div>

    <div v-else class="td-layout">
      <!-- ============ 左侧侧边栏 ============ -->
      <aside class="td-sidebar">
        <div class="sidebar-title"><span>教师工作台</span>
          <small>{{ $store.getters.isAdminRole ? '管理员' : '教师' }} · {{ $store.getters.user.username }}</small>
        </div>
        <nav class="sidebar-nav" aria-label="教师工作台">
          <template v-for="item in navigation" :key="item.id">
            <span v-if="item.group" class="nav-heading">{{ item.group }}</span>
            <button class="nav-item" :class="{ active: section === item.id }" :aria-current="section === item.id ? 'page' : undefined"
                    @click="switchSection(item.id)">
              <component :is="item.icon" aria-hidden="true" />{{ item.label }}
            </button>
          </template>
        </nav>
        <router-link class="home-link" to="/">← 返回首页</router-link>
      </aside>

      <!-- ============ 右侧内容区 ============ -->
      <main class="td-content">
        <!-- ===== 题集管理 ===== -->
        <template v-if="section === 'sets'">
          <!-- 列表视图 -->
          <div v-if="!editingSet" class="set-list-view">
            <div class="content-toolbar">
              <h2 class="content-title">题集管理</h2>
              <el-button type="primary" size="small" icon="el-icon-plus" @click="openSetDialog(null)">新建题集</el-button>
            </div>
            <el-table :data="sets" v-loading="setsLoading" stripe style="width: 100%">
              <el-table-column prop="title" label="标题" min-width="160"></el-table-column>
              <el-table-column prop="topic" label="知识点" width="120">
                <template #default="{row}"><el-tag size="mini" type="info" v-if="row.topic">{{ row.topic }}</el-tag></template>
              </el-table-column>
              <el-table-column label="难度" width="80">
                <template #default="{row}"><el-tag size="mini" :type="diffTag(row.difficulty)">{{ diffText(row.difficulty) }}</el-tag></template>
              </el-table-column>
              <el-table-column prop="question_count" label="题目数" width="80"></el-table-column>
              <el-table-column prop="submission_count" label="提交数" width="80">
                <template #default="{row}">
                  <el-link type="primary" :underline="false" @click="viewSetSubmissions(row)">{{ row.submission_count || 0 }}</el-link>
                </template>
              </el-table-column>
              <el-table-column label="已发布" width="90">
                <template #default="{row}">
                  <el-switch :value="!!row.is_published" @change="toggleSetPublish(row)"></el-switch>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="200" fixed="right">
                <template #default="{row}">
                  <el-button size="mini" type="primary" plain @click="openSetDialog(row)">编辑</el-button>
                  <el-button size="mini" type="danger" plain @click="deleteSet(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <!-- 编辑视图 -->
          <div v-else class="set-edit-view">
            <div class="content-toolbar">
              <el-button size="small" icon="el-icon-back" @click="cancelEdit">返回列表</el-button>
              <h2 class="content-title">{{ setForm.id ? '编辑题集' : '新建题集' }}</h2>
              <el-button type="primary" size="small" @click="saveSet" :loading="setSaving">保存</el-button>
            </div>
            <div class="edit-form-wrap">
              <el-form :model="setForm" label-width="90px" size="small">
                <el-form-item label="标题">
                  <el-input v-model="setForm.title" placeholder="请输入题集标题"></el-input>
                </el-form-item>
                <el-form-item label="描述">
                  <el-input v-model="setForm.description" type="textarea" :rows="2" placeholder="题集描述"></el-input>
                </el-form-item>
                <el-row :gutter="16">
                  <el-col :span="8">
                    <el-form-item label="知识点">
                      <el-select v-model="setForm.topic" placeholder="选择知识点" filterable allow-create style="width:100%">
                        <el-option v-for="t in topics" :key="t" :label="t" :value="t"></el-option>
                      </el-select>
                    </el-form-item>
                  </el-col>
                  <el-col :span="8">
                    <el-form-item label="难度">
                      <el-select v-model="setForm.difficulty" style="width:100%">
                        <el-option label="简单" value="Low"></el-option>
                        <el-option label="中等" value="Mid"></el-option>
                        <el-option label="困难" value="High"></el-option>
                      </el-select>
                    </el-form-item>
                  </el-col>
                  <el-col :span="8">
                    <el-form-item label="限时(分)">
                      <el-input-number v-model="setForm.time_limit" :min="0" :max="300" style="width:100%"></el-input-number>
                    </el-form-item>
                  </el-col>
                </el-row>

                <el-form-item label="答题次数">
                  <el-input-number v-model="setForm.max_attempts" :min="0" :max="99" placeholder="0 表示不限" style="width:160px"></el-input-number>
                  <span class="form-hint">0 或空表示不限制答题次数</span>
                </el-form-item>
                <el-form-item label="可见性">
                  <el-checkbox v-model="setForm.show_score">允许学生查看得分</el-checkbox>
                  <el-checkbox v-model="setForm.show_ranking">允许学生查看排名</el-checkbox>
                </el-form-item>
                <el-form-item label="填空判分">
                  <div class="fb-rule">
                    <el-checkbox v-model="setForm.fill_blank_rule.per_blank">按空给分（不勾选则全部答对才得分）</el-checkbox>
                    <el-checkbox v-model="setForm.fill_blank_rule.ignore_case">忽略大小写</el-checkbox>
                    <el-select v-model="setForm.fill_blank_rule.space_mode" size="small" style="width:150px">
                      <el-option label="忽略首尾空格" value="trim"></el-option>
                      <el-option label="忽略所有空格" value="ignore"></el-option>
                      <el-option label="严格比对空格" value="strict"></el-option>
                    </el-select>
                    <span class="form-hint">题集内填空题的默认规则，单题可以单独覆盖</span>
                  </div>
                </el-form-item>

                <el-form-item label="题目">
                  <div class="questions-editor">
                    <div class="qe-toolbar">
                      <el-button type="primary" plain size="small" icon="el-icon-plus" @click="addQuestion(setForm.questions)">添加题目</el-button>
                      <el-button type="success" plain size="small" icon="el-icon-collection" @click="bankPickerVisible = true">从试题库挑选</el-button>
                      <el-button type="warning" plain size="small" icon="el-icon-edit" @click="openAiDialog">AI 一键生成</el-button>
                    </div>
                    <div class="qe-item" v-for="(q, qi) in setForm.questions" :key="qi">
                      <div class="qe-head">
                        <span class="qe-num">第 {{ qi + 1 }} 题</span>
                        <el-select v-model="q.question_type" size="mini" style="width:110px">
                          <el-option label="选择题" value="choice"></el-option>
                          <el-option label="填空题" value="fill_blank"></el-option>
                          <el-option label="代码题" value="code"></el-option>
                          <el-option label="简答题" value="short_answer"></el-option>
                        </el-select>
                        <el-tag v-if="q.bank_question_id" size="mini" :type="isBankQuestionModified(q) ? 'info' : 'success'" effect="plain">
                          {{ isBankQuestionModified(q) ? '已修改，保存后成为本题集独立题目' : '来自试题库' }}
                        </el-tag>
                        <el-input-number v-model="q.score" :min="1" :max="100" size="mini" style="width:110px"></el-input-number>
                        <span class="qe-score-label">分值</span>
                        <el-button size="mini" type="danger" plain icon="el-icon-delete" circle @click="removeQuestion(setForm.questions, qi)" class="qe-del"></el-button>
                      </div>
                      <question-editor :question="q"></question-editor>
                    </div>
                  </div>
                </el-form-item>
              </el-form>
            </div>
          </div>
        </template>

        <!-- ===== 试题库 ===== -->
        <template v-else-if="section === 'bank'">
          <question-bank-manager></question-bank-manager>
        </template>

        <!-- ===== 学生报告 ===== -->
        <template v-else-if="section === 'students'">
          <div class="content-toolbar report-toolbar">
            <h2 class="content-title">学生报告</h2>
            <el-select v-if="schoolEnabled" v-model="reportClassId" filterable aria-label="按班级筛选"
                       no-match-text="未找到班级" @change="loadStudents">
              <el-option value="" :label="$store.getters.isAdminRole ? '全校学生' : '全部管理班级'" />
              <el-option v-for="c in reportClasses" :key="c.id" :value="c.id"
                         :label="[c.name, c.semester, '#' + c.id].filter(Boolean).join(' · ')" />
            </el-select>
            <el-button size="small" :loading="studentsLoading" @click="loadStudents">刷新</el-button>
          </div>
          <p class="report-caption" v-if="!studentsLoading && !studentLoadFailed">
            共 {{ students.length }} 名学生 · {{ $store.getters.isAdminRole ? '统计个人题集练习' : '仅统计本人创建的题集' }}，不含考试成绩
          </p>
          <el-table :data="students" v-loading="studentsLoading" stripe
                    :empty-text="studentLoadFailed ? '加载失败，请刷新重试' : '暂无符合条件的学生'">
            <el-table-column v-if="reportClassId" label="学号" min-width="120" prop="student_id" sortable />
            <el-table-column v-if="reportClassId" label="姓名" min-width="100" prop="real_name" />
            <el-table-column prop="username" label="用户名" min-width="140"></el-table-column>
            <el-table-column prop="exercise_count" label="题集提交" width="130"></el-table-column>
            <el-table-column prop="avg_score" label="平均分" width="100">
              <template #default="{row}">{{ row.avg_score != null ? row.avg_score : '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="120">
              <template #default="{row}">
                <el-button size="mini" type="primary" plain @click="viewStudentReport(row)">查看报告</el-button>
              </template>
            </el-table-column>
          </el-table>
        </template>

        <!-- ===== 班级与考试（列表 → 班级主页 → 建考试/成绩单，全部保留左侧菜单栏）===== -->
        <template v-else-if="section === 'class' && schoolEnabled">
          <ClassHome v-if="classNav && classNav.view === 'home'" :key="'home-' + classNav.classId"
                     embedded :class-id="String(classNav.classId)"
                     :initial-tab="classNav.tab || 'exams'" @back="classNav = { view: 'list' }"
                     @create-exam="classNav = { view: 'exam-create', classId: classNav.classId, planId: $event }"
                     @create-homework="classNav = { view: 'exam-create', classId: classNav.classId, homework: true }"
                     @open-score="(id, live) => classNav = { view: 'exam-score', examId: id, fromClassId: classNav.classId, live }" />
          <ExamCreate v-else-if="classNav && classNav.view === 'exam-create'" :key="'create-' + classNav.classId"
                      embedded :class-id="String(classNav.classId)"
                      :plan-id="classNav.planId" :homework-default="classNav.homework"
                      @back="classNav = { view: 'home', classId: $event, tab: 'exams' }" />
          <ExamScore v-else-if="classNav && classNav.view === 'exam-score'" :key="'score-' + classNav.examId"
                     embedded :exam-id="String(classNav.examId)" :start-live="classNav.live" :class-id="classNav.fromClassId"
                     @create-exam="classNav = { view: 'exam-create', classId: classNav.fromClassId, planId: $event }"
                     @back="classNav = { view: 'home', classId: classNav.fromClassId }" />
          <ClassList v-else embedded :initial-all="allClasses" @open-class="(id, all) => { allClasses = all; classNav = { view: 'home', classId: id } }" />
        </template>

        <!-- ===== 代码查重 ===== -->
        <template v-else-if="section === 'check'">
          <div class="content-toolbar">
            <h2 class="content-title">代码查重</h2>
          </div>
          <div class="check-toolbar">
            <el-input v-model="checkProblemId" placeholder="输入题目 ID" style="width: 200px" clearable></el-input>
            <el-button type="primary" size="small" icon="el-icon-search" @click="runCodeCheck" :loading="checkLoading">开始查重</el-button>
            <span class="check-hint">{{ $store.getters.isAdminRole ? '全校学生' : '所管理班级的在读学生' }} · 仅对比普通练习的通过代码（阈值 60%）</span>
          </div>
          <div v-loading="checkLoading">
            <div v-if="checkResults !== null" class="check-summary">
              <span>共检测 {{ checkChecked }} 份提交，发现 <b style="color:#ef4444">{{ checkResults.length }}</b> 组相似代码</span>
            </div>
            <el-table :data="checkResults" stripe style="width: 100%" empty-text="暂无相似代码或未检测">
              <el-table-column type="index" label="#" width="50"></el-table-column>
              <el-table-column label="用户 A" width="120">
                <template #default="{row}">{{ row.user_a }}</template>
              </el-table-column>
              <el-table-column label="用户 B" width="120">
                <template #default="{row}">{{ row.user_b }}</template>
              </el-table-column>
              <el-table-column label="相似度" width="120">
                <template #default="{row}">
                  <el-tag size="mini" :type="row.similarity >= 85 ? 'danger' : (row.similarity >= 70 ? 'warning' : 'info')">{{ row.similarity }}%</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="language" label="语言" width="100"></el-table-column>
              <el-table-column label="提交时间 A" width="150">
                <template #default="{row}">{{ row.create_time_a }}</template>
              </el-table-column>
              <el-table-column label="提交时间 B" width="150">
                <template #default="{row}">{{ row.create_time_b }}</template>
              </el-table-column>
              <el-table-column label="操作" width="100">
                <template #default="{row}">
                  <el-button size="mini" type="primary" plain @click="viewCodePair(row)">对比代码</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </template>
      </main>
    </div>

    <!-- ============ 从试题库挑选题目弹窗 ============ -->
    <question-picker :visible="bankPickerVisible" @close="bankPickerVisible = false" @select="addBankQuestions"></question-picker>

    <!-- ============ AI 生成题目弹窗 ============ -->
    <el-dialog title="AI 一键生成题目" v-model="aiDialogVisible" width="560px" :close-on-click-modal="false" custom-class="dash-dialog">
      <el-form :model="aiForm" label-width="90px" size="small">
        <el-form-item label="知识点">
          <el-select v-model="aiForm.topic" placeholder="选择或输入知识点" filterable allow-create style="width:100%">
            <el-option v-for="t in topics" :key="t" :label="t" :value="t"></el-option>
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="题型">
              <el-select v-model="aiForm.question_type" style="width:100%">
                <el-option label="选择题" value="choice"></el-option>
                <el-option label="填空题" value="fill_blank"></el-option>
                <el-option label="简答题" value="short_answer"></el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="难度">
              <el-select v-model="aiForm.difficulty" style="width:100%">
                <el-option label="简单" value="Low"></el-option>
                <el-option label="中等" value="Mid"></el-option>
                <el-option label="困难" value="High"></el-option>
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="题目数量">
          <el-input-number v-model="aiForm.count" :min="1" :max="10" style="width:160px"></el-input-number>
          <span class="form-hint">最多 10 题</span>
        </el-form-item>
        <div v-if="aiGenerating" class="ai-loading">
          <el-icon-loading/> AI 正在生成题目，请稍候...
        </div>
      </el-form>
      <template #footer><div>
        <el-button @click="aiDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="runAiGenerate" :loading="aiGenerating">生成并填入</el-button>
      </div></template>
    </el-dialog>

    <!-- ============ 提交记录弹窗 ============ -->
    <el-dialog title="学生提交记录" v-model="subDialogVisible" width="720px" custom-class="dash-dialog">
      <el-table :data="submissions" v-loading="subsLoading" stripe size="small">
        <el-table-column prop="username" label="学生" width="120"></el-table-column>
        <el-table-column prop="total_score" label="得分" width="80"></el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{row}"><el-tag size="mini" :type="row.status === 'graded' ? 'success' : 'warning'">{{ row.status || '-' }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="created" label="提交时间" min-width="160"></el-table-column>
      </el-table>
      <template #footer><div><el-button @click="subDialogVisible = false">关闭</el-button></div></template>
    </el-dialog>

    <!-- ============ 学生报告弹窗 ============ -->
    <el-dialog :title="studentReportTitle" v-model="studentDialogVisible" width="760px" custom-class="dash-dialog">
      <div v-loading="studentReportLoading">
        <div v-if="studentReport">
          <div class="sr-summary">
            <div class="sr-item"><span class="sr-num">{{ studentReport.exercise_count || 0 }}</span><span class="sr-label">题集提交</span></div>
            <div class="sr-item"><span class="sr-num">{{ studentReport.avg_score != null ? studentReport.avg_score : '-' }}</span><span class="sr-label">平均分</span></div>
          </div>
          <div class="sr-ai-section">
            <el-button type="primary" plain size="small" icon="el-icon-edit" :loading="aiAnalysisLoading" @click="loadAiAnalysis(currentStudentId)">AI 学习分析</el-button>
            <div v-if="aiAnalysisLoading" class="ai-analysis-loading">
              <el-icon-loading/> AI 正在分析...
            </div>
            <div v-else-if="aiAnalysis" class="markdown-body ai-analysis-content" v-html="renderMarkdown(aiAnalysis)"></div>
          </div>
          <h4 class="sr-section">题集提交记录</h4>
          <el-table :data="studentReport.exercise_submissions || []" stripe size="small" empty-text="暂无记录">
            <el-table-column prop="title" label="题集" min-width="140"></el-table-column>
            <el-table-column prop="score" label="得分" width="80"></el-table-column>
            <el-table-column prop="status" label="状态" width="90"></el-table-column>
            <el-table-column prop="created" label="时间" min-width="140"></el-table-column>
          </el-table>
        </div>
      </div>
      <template #footer><div><el-button @click="studentDialogVisible = false">关闭</el-button></div></template>
    </el-dialog>

    <!-- ============ 代码对比弹窗 ============ -->
    <el-dialog :title="codePairTitle" v-model="codePairVisible" width="90%" top="20px" custom-class="dash-dialog code-compare-dialog">
      <div class="code-compare">
        <div class="code-side">
          <div class="code-side-header">
            <span>{{ currentPair.user_a }}</span>
            <span class="code-side-time">{{ currentPair.create_time_a }}</span>
          </div>
          <pre class="code-block">{{ currentPair.code_a }}</pre>
        </div>
        <div class="code-side">
          <div class="code-side-header">
            <span>{{ currentPair.user_b }}</span>
            <span class="code-side-time">{{ currentPair.create_time_b }}</span>
          </div>
          <pre class="code-block">{{ currentPair.code_b }}</pre>
        </div>
      </div>
      <template #footer><div>
        <el-tag :type="currentPair.similarity >= 85 ? 'danger' : (currentPair.similarity >= 70 ? 'warning' : 'info')" size="medium">相似度: {{ currentPair.similarity }}%</el-tag>
        <el-button @click="codePairVisible = false" style="margin-left: 12px">关闭</el-button>
      </div></template>
    </el-dialog>
  </div>
</template>

<script>
import api from '@oj/api'
import { School, Collection, Document, User, Search } from '@element-plus/icons-vue'
import ClassList from '../school/ClassList.vue'
import ClassHome from '../school/ClassHome.vue'
import ExamCreate from '../school/ExamCreate.vue'
import ExamScore from '../school/ExamScore.vue'
import QuestionEditor from '@oj/components/QuestionEditor.vue'
import QuestionPicker from './QuestionPicker.vue'
import QuestionBankManager from './QuestionBankManager.vue'

export default {
  name: 'TeacherDashboard',
  components: {
    ClassList,
    ClassHome,
    ExamCreate,
    ExamScore,
    QuestionEditor,
    QuestionPicker,
    QuestionBankManager
  },
  data () {
    return {
      section: '',
      allClasses: false,
      editingSet: false,
      topics: [],
      bankPickerVisible: false,
      // 题集
      sets: [],
      setsLoading: false,
      setSaving: false,
      setForm: this.emptySetForm(),
      // 学生
      students: [],
      reportClasses: [],
      reportClassId: '',
      studentRequest: 0,
      studentLoadFailed: false,
      studentsLoading: false,
      studentDialogVisible: false,
      studentReportLoading: false,
      studentReport: null,
      studentReportTitle: '学生报告',
      currentStudentId: null,
      // AI 分析
      aiAnalysis: '',
      aiAnalysisLoading: false,
      // 提交记录
      subDialogVisible: false,
      submissions: [],
      subsLoading: false,
      // AI 生成
      aiDialogVisible: false,
      aiGenerating: false,
      aiForm: this.emptyAiForm(),
      // 代码查重
      checkProblemId: '',
      checkLoading: false,
      checkResults: null,
      checkChecked: 0,
      codePairVisible: false,
      currentPair: {},
      codePairTitle: '代码对比',
      // 班级模块内部导航：null=列表，{view:'home'|'exam-create'|'exam-score', ...}=子页
      classNav: null
    }
  },
  mounted () {
    this.openSection(this.$route.query.section)
  },
  computed: {
    navigation () {
      return [
        ...(this.schoolEnabled ? [{ id: 'class', label: '班级与考试', group: '教学管理', icon: School }] : []),
        { id: 'bank', label: '试题库', group: '教学资源', icon: Collection },
        { id: 'sets', label: '题集管理', icon: Document },
        { id: 'students', label: '学生报告', group: '练习分析', icon: User },
        { id: 'check', label: '代码查重', icon: Search }
      ]
    },
    schoolEnabled () {
      return this.$store.getters.schoolEnabled
    },
    canAccess () {
      return !!(this.$store.getters.isTeacher || this.$store.getters.isAdminRole)
    },
  },
  watch: {
    '$route.query.section' (value) {
      this.openSection(value)
    },
    schoolEnabled (enabled) {
      this.openSection(this.$route.query.section)
    },
  },
  methods: {
    // ---------- 通用 ----------
    openSection (value) {
      const s = this.navigation.some(item => item.id === value) ? value : this.schoolEnabled ? 'class' : 'bank'
      if (s === this.section) return
      this.studentRequest++
      this.section = s
      this.classNav = null
      this.studentDialogVisible = this.codePairVisible = this.subDialogVisible = false
      this.checkResults = this.studentReport = this.currentStudentId = null
      if (s === 'students') this.loadStudents()
      if (s === 'sets') {
        this.loadTopics()
        this.loadSets()
      }
    },
    switchSection (s) {
      if (s === this.section) {
        if (s === 'class') this.classNav = { view: 'list' }
        return
      }
      return this.$router.push({ query: { ...this.$route.query, section: s } })
    },
    loadTopics () {
      api.getTeacherTopics().then(res => {
        this.topics = (res.data && res.data.topics) || []
      }).catch(() => {})
    },
    diffTag (d) { return { Low: 'success', Mid: 'warning', High: 'danger' }[d] || 'info' },
    diffText (d) { return { Low: '简单', Mid: '中等', High: '困难' }[d] || d || '-' },
    statusText (st) { return { in_progress: '作答中', submitted: '待评分', graded: '已评分' }[st] || st || '-' },
    renderMarkdown (text) {
      if (!text) return ''
      let html = String(text)
      html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>')
      html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>')
      html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>')
      html = html.replace(/^- (.+)$/gm, '<li>$1</li>')
      html = html.replace(/\n{2,}/g, '</p><p>')
      html = html.replace(/\n/g, '<br>')
      html = '<p>' + html + '</p>'
      return html
    },

    // ---------- 题集 ----------
    loadSets () {
      this.setsLoading = true
      api.getTeacherExerciseSets().then(res => {
        this.sets = res.data.data || res.data || []
      }).catch(() => { this.$message.error('加载题集失败') })
        .finally(() => { this.setsLoading = false })
    },
    emptySetForm () {
      return {
        id: null, title: '', description: '', topic: '', difficulty: 'Mid', time_limit: 0, max_attempts: 0,
        show_score: true, show_ranking: true,
        fill_blank_rule: this.defaultBlankRule(),
        questions: []
      }
    },
    defaultBlankRule () {
      return { per_blank: true, ignore_case: false, space_mode: 'trim' }
    },
    emptyAiForm () {
      return { topic: '', difficulty: 'Mid', count: 5, question_type: 'choice' }
    },
    openSetDialog (row) {
      if (row) {
        this.setForm = {
          id: row.id,
          title: row.title || '',
          description: row.description || '',
          topic: row.topic || '',
          difficulty: row.difficulty || 'Mid',
          time_limit: row.time_limit || 0,
          max_attempts: row.max_attempts || 0,
          show_score: row.show_score !== false,
          show_ranking: row.show_ranking !== false,
          fill_blank_rule: Object.assign(this.defaultBlankRule(), row.fill_blank_rule || {}),
          questions: (row.questions || []).map(q => this.normalizeQuestion(q))
        }
      } else {
        this.setForm = this.emptySetForm()
      }
      this.editingSet = true
    },
    cancelEdit () {
      this.editingSet = false
      this.setForm = this.emptySetForm()
    },
    saveSet () {
      if (!this.setForm.title.trim()) { this.$message.warning('请输入标题'); return }
      if (!this.setForm.questions.length) { this.$message.warning('请至少添加一道题目'); return }
      this.setSaving = true
      const maxAtt = Number(this.setForm.max_attempts) || 0
      const payload = {
        title: this.setForm.title,
        description: this.setForm.description,
        topic: this.setForm.topic,
        difficulty: this.setForm.difficulty,
        time_limit: this.setForm.time_limit,
        max_attempts: maxAtt > 0 ? maxAtt : null,
        show_score: !!this.setForm.show_score,
        show_ranking: !!this.setForm.show_ranking,
        fill_blank_rule: this.setForm.fill_blank_rule,
        questions: this.setForm.questions.map(q => this.serializeQuestion(q))
      }
      const req = this.setForm.id
        ? api.updateExerciseSet(this.setForm.id, payload)
        : api.createExerciseSet(payload)
      req.then(() => {
        this.$message.success(this.setForm.id ? '更新成功' : '创建成功')
        this.editingSet = false
        this.setForm = this.emptySetForm()
        this.loadSets()
      }).catch((err) => {
        const msg = (err && err.response && err.response.data && err.response.data.error) || '保存失败'
        this.$message.error(msg)
      }).finally(() => { this.setSaving = false })
    },
    deleteSet (row) {
      this.$confirm(`确定删除题集「${row.title}」吗？`, '提示', { type: 'warning' }).then(() => {
        api.deleteExerciseSet(row.id).then(() => {
          this.$message.success('删除成功')
          this.loadSets()
        }).catch(() => { this.$message.error('删除失败') })
      }).catch(() => {})
    },
    toggleSetPublish (row) {
      api.publishExerciseSet(row.id).then(() => {
        this.$message.success(row.is_published ? '已取消发布' : '已发布')
        row['is_published'] = !row.is_published
      }).catch(() => { this.$message.error('操作失败') })
    },
    viewSetSubmissions (row) {
      this.subDialogVisible = true
      this.subsLoading = true
      this.submissions = []
      api.getExerciseSubmissions(row.id).then(res => {
        this.submissions = res.data.data || res.data || []
      }).catch(() => { this.$message.error('加载提交记录失败') })
        .finally(() => { this.subsLoading = false })
    },

    // ---------- AI 生成 ----------
    openAiDialog () {
      // 预填当前题集的知识点/难度
      this.aiForm = {
        topic: this.setForm.topic || '',
        difficulty: this.setForm.difficulty || 'Mid',
        count: 5,
        question_type: 'choice'
      }
      this.aiDialogVisible = true
    },
    runAiGenerate () {
      if (!this.aiForm.topic || !this.aiForm.topic.trim()) {
        this.$message.warning('请选择或输入知识点')
        return
      }
      this.aiGenerating = true
      api.aiGenerateQuestions({
        topic: this.aiForm.topic,
        difficulty: this.aiForm.difficulty,
        count: this.aiForm.count,
        question_type: this.aiForm.question_type
      }).then(res => {
        const d = res.data.data || res.data
        const questions = (d && d.questions) || []
        if (!questions.length) {
          this.$message.warning('AI 未生成有效题目，请重试')
          return
        }
        // 同步知识点到题集（便于后续保存）
        if (this.aiForm.topic && !this.setForm.topic) {
          this.setForm.topic = this.aiForm.topic
        }
        questions.forEach(q => {
          this.setForm.questions.push(this.normalizeQuestion(q))
        })
        this.$message.success(`已生成 ${questions.length} 道题目`)
        this.aiDialogVisible = false
      }).catch(() => {
        this.$message.error('AI 生成失败，请稍后重试')
      }).finally(() => { this.aiGenerating = false })
    },

    // ---------- 学生 ----------
    async loadStudents () {
      const request = ++this.studentRequest
      this.students = []
      this.studentsLoading = true
      this.studentLoadFailed = false
      try {
        const { data } = await api.getTeacherStudents(this.reportClassId)
        if (request !== this.studentRequest) return
        this.reportClasses = data.classes || []
        this.students = data.data || []
      } catch (err) {
        if (request !== this.studentRequest) return
        this.studentLoadFailed = true
        if (this.reportClassId && err.response?.status === 404) {
          this.reportClassId = ''
          this.reportClasses = []
          this.$message.warning('该班级已不可访问，请刷新名单')
        } else this.$message.error('加载学生列表失败')
      } finally {
        if (request === this.studentRequest) this.studentsLoading = false
      }
    },
    viewStudentReport (row) {
      this.studentDialogVisible = true
      this.studentReportLoading = true
      this.studentReport = null
      this.aiAnalysis = ''
      this.aiAnalysisLoading = false
      this.studentReportTitle = `学生报告 - ${row.username}`
      this.currentStudentId = row.id || row.user_id
      const userId = this.currentStudentId
      api.getTeacherStudentReport(userId).then(res => {
        if (this.currentStudentId !== userId) return
        this.studentReport = res.data.data || res.data || {}
      }).catch(() => { this.$message.error('加载报告失败') })
        .finally(() => { if (this.currentStudentId === userId) this.studentReportLoading = false })
    },
    loadAiAnalysis (userId) {
      if (!userId) return
      this.aiAnalysisLoading = true
      this.aiAnalysis = ''
      api.getTeacherStudentAiAnalysis(userId).then(res => {
        if (this.currentStudentId !== userId) return
        const d = res.data.data || res.data
        this.aiAnalysis = d.analysis || ''
      }).catch(() => { this.$message.error('AI分析失败') })
        .finally(() => { this.aiAnalysisLoading = false })
    },

    // ---------- 代码查重 ----------
    runCodeCheck () {
      if (!this.checkProblemId || !this.checkProblemId.trim()) {
        this.$message.warning('请输入题目 ID')
        return
      }
      this.checkLoading = true
      this.checkResults = null
      api.teacherCodeCheck({ problem_id: this.checkProblemId.trim() }).then(res => {
        const d = res.data || {}
        this.checkResults = d.data || []
        this.checkChecked = d.checked || 0
        if (this.checkResults.length === 0) {
          this.$message.success('未发现相似代码')
        } else {
          this.$message.warning(`发现 ${this.checkResults.length} 组相似代码`)
        }
      }).catch(err => {
        const resp = (err && err.response) || err
        const msg = (resp && resp.data && resp.data.error) || '查重失败'
        this.$message.error(msg)
      }).finally(() => { this.checkLoading = false })
    },
    viewCodePair (row) {
      this.currentPair = row
      this.codePairTitle = `代码对比: ${row.user_a} vs ${row.user_b} (${row.similarity}%)`
      this.codePairVisible = true
    },

    // ---------- 题目编辑器 ----------
    addQuestion (arr) {
      arr.push({
        question_type: 'choice',
        content: '',
        choices: [
          { key: 'A', text: '' },
          { key: 'B', text: '' }
        ],
        correct_answer: '',
        grading_rule: this.defaultBlankRule(),
        rule_override: false,
        score: 5,
        explanation: '',
        problem_id: null,
        bank_question_id: null
      })
    },
    removeQuestion (arr, idx) {
      arr.splice(idx, 1)
    },
    // 题目内容（题型、题干、选项、答案、解析）的快照，用来判断来自试题库的题目有没有被改动
    bankSnapshot (q) {
      return JSON.stringify([q.question_type, q.content || '', q.correct_answer || '',
        (q.choices || []).map(c => [c.key, c.text]), q.explanation || ''])
    },
    isBankQuestionModified (q) {
      return this.bankSnapshot(q) !== q.bank_snapshot
    },
    // 把试题库里选中的题目加到题集中
    addBankQuestions (list) {
      list.forEach(bq => {
        // 试题库题目用 id 记录来源，保存时带上以便题集保持对试题库的引用
        this.setForm.questions.push(this.normalizeQuestion(Object.assign({}, bq, { score: bq.default_score, bank_question_id: bq.id })))
      })
      this.$message.success(`已添加 ${list.length} 道题`)
    },
    normalizeQuestion (q) {
      const rule = q.grading_rule || {}
      const form = {
        question_type: q.question_type || 'choice',
        content: q.content || '',
        choices: (q.choices || []).map(c => ({ key: c.key, text: c.text })),
        // 填空题的答案是数组（每个空一项），编辑时转成每行一个空
        correct_answer: Array.isArray(q.correct_answer) ? q.correct_answer.join('\n') : (q.correct_answer || ''),
        grading_rule: Object.assign(this.defaultBlankRule(), rule),
        rule_override: Object.keys(rule).length > 0,
        score: q.score || 5,
        explanation: q.explanation || '',
        problem_id: q.problem_id || null,
        problem: q.problem || null,
        bank_question_id: q.bank_question_id || null
      }
      form.bank_snapshot = this.bankSnapshot(form)
      return form
    },
    serializeQuestion (q) {
      const out = {
        question_type: q.question_type,
        content: q.content,
        correct_answer: q.correct_answer,
        score: q.score,
        explanation: q.explanation
      }
      if (q.question_type === 'choice') {
        out.choices = (q.choices || []).filter(c => c.text && c.text.trim()).map(c => ({ key: c.key, text: c.text }))
      }
      if (q.question_type === 'fill_blank') {
        out.correct_answer = String(q.correct_answer || '').split('\n').map(s => s.trim()).filter(Boolean)
        out.grading_rule = q.rule_override ? Object.assign({}, q.grading_rule) : {}
      }
      if (q.question_type === 'code') {
        out.problem_id = q.problem_id || null
      }
      // 来自试题库且内容未被改动的题目保持引用；在题集里改过的题目保存后成为本题集的独立题目
      if (q.bank_question_id && !this.isBankQuestionModified(q)) {
        out.bank_question_id = q.bank_question_id
      }
      return out
    }
  }
}
</script>

<style scoped>
.teacher-dashboard {
  height: 100vh;
  width: 100%;
  background: #f0f2f5;
  overflow: hidden;
}

.no-access {
  text-align: center;
  padding: 100px 20px;
  color: #c0c4cc;
  height: 100vh;
  background: #f5f7fa;
}
.no-access i { font-size: 64px; }
.no-access p { font-size: 18px; margin-top: 16px; }

/* ============ 左右布局 ============ */
.td-layout {
  display: flex;
  height: 100vh;
  width: 100%;
}

.td-sidebar {
  width: 200px; flex-shrink: 0; display: flex; flex-direction: column; overflow-y: auto;
  background: #fff; border-right: 1px solid #dce4ef; color: #152b4c;
}
.sidebar-title { display: grid; gap: 8px; padding: 24px 22px; font-size: 19px; font-weight: 700; }
.sidebar-title small, .nav-heading, .content-toolbar > span { font-size: 13px; color: #61728b; font-weight: 400; }
.sidebar-nav { display: grid; gap: 4px; padding: 0 12px 24px; }
.nav-heading { margin: 18px 12px 6px; }
.nav-item, .home-link { display: flex; align-items: center; gap: 11px; font: inherit; font-size: 15px;
  background: transparent; color: #344865; border: 0; border-radius: 7px; cursor: pointer; padding: 12px; }
.nav-item svg { width: 18px; height: 18px; }
.nav-item:hover, .home-link:hover { background: #f2f5fa; }
.nav-item.active { color: #1b51b8; background: #eaf1ff; font-weight: 600; }
.home-link { margin: auto 12px 14px; }
@media (max-width: 900px) {
  .td-layout { flex-direction: column; }
  .td-sidebar { width: 100%; border-bottom: 1px solid #dce4ef; }
  .sidebar-title, .nav-heading, .home-link { display: none; }
  .sidebar-nav { display: flex; overflow-x: auto; padding: 6px; }
  .nav-item { white-space: nowrap; }
  .td-layout .td-content { padding: 12px; }
}
.td-content {
  flex: 1;
  background: #f5f7fb;
  padding: 24px 28px;
  overflow-y: auto;
  min-width: 0;
}

/* ============ 内容区 ============ */
.content-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}
.content-title {
  font-size: 20px;
  font-weight: 600;
  color: #1e3a8a;
  margin: 0;
  flex: 1;
}
.content-toolbar :deep(.el-button--primary){
  background: #1e3a8a;
  border-color: #1e3a8a;
}
.content-toolbar :deep(.el-button--primary:hover){
  background: #2950b3;
  border-color: #2950b3;
}

.set-list-view,
.set-edit-view {
  width: 100%;
}
.edit-form-wrap {
  max-width: 900px;
}

/* ============ 题目编辑器 ============ */
.questions-editor { width: 100%; }
.qe-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.qe-toolbar :deep(.el-button--warning){
  background: #e6a23c;
  border-color: #e6a23c;
  color: #fff;
}
.qe-toolbar :deep(.el-button--warning:hover){
  background: #ebb563;
  border-color: #ebb563;
}
.qe-item {
  background: #f5f7fa;
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 12px;
  border: 1px solid #ebeef5;
}
.qe-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.qe-num { font-size: 14px; font-weight: 600; color: #1e3a8a; min-width: 60px; }
.qe-score-label { font-size: 12px; color: #909399; }
.qe-del { margin-left: auto; }

.form-hint { font-size: 12px; color: #909399; margin-left: 8px; }
.fb-rule {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 14px;
}
.ai-loading {
  margin-top: 10px;
  padding: 12px;
  background: #fdf6ec;
  border-radius: 6px;
  color: #e6a23c;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* ============ 学生报告 ============ */
.sr-summary {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  text-align: center;
  margin-bottom: 20px;
}
.sr-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: #f5f7fa;
  border-radius: 8px;
  padding: 16px 8px;
}
.sr-num { font-size: 28px; font-weight: 700; color: #1e3a8a; }
.sr-label { font-size: 13px; color: #909399; margin-top: 4px; }
.sr-section {
  margin: 18px 0 10px;
  font-size: 15px;
  color: #1e3a8a;
  border-left: 3px solid #1e3a8a;
  padding-left: 8px;
}

/* ============ AI 分析 ============ */
.sr-ai-section {
  margin-bottom: 20px;
}
.sr-ai-section :deep(.el-button--primary){
  background: #1e3a8a;
  border-color: #1e3a8a;
}
.sr-ai-section :deep(.el-button--primary:hover){
  background: #2950b3;
  border-color: #2950b3;
}
.ai-analysis-loading {
  margin-top: 12px;
  padding: 14px;
  background: #f0f5ff;
  border-radius: 8px;
  color: #1e3a8a;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.ai-analysis-content {
  margin-top: 12px;
  padding: 16px;
  background: #f5f7fa;
  border-radius: 8px;
  border-left: 4px solid #1e3a8a;
  color: #333;
  font-size: 14px;
  line-height: 1.7;
}
.ai-analysis-content :deep(h2),
.ai-analysis-content :deep(h3),
.ai-analysis-content :deep(h4){
  color: #1e3a8a;
  margin: 10px 0 6px;
}
.ai-analysis-content :deep(h2){ font-size: 18px; }
.ai-analysis-content :deep(h3){ font-size: 16px; }
.ai-analysis-content :deep(h4){ font-size: 15px; }
.ai-analysis-content :deep(strong){ color: #1e3a8a; }
.ai-analysis-content :deep(li){
  margin-left: 18px;
  list-style: disc;
}
.ai-analysis-content :deep(p){ margin: 6px 0; }

/* ============ Element UI 主题色覆盖 ============ */
.teacher-dashboard :deep(.el-button--primary){
  background: #1e3a8a;
  border-color: #1e3a8a;
}
.teacher-dashboard :deep(.el-button--primary:hover){
  background: #2950b3;
  border-color: #2950b3;
}
.teacher-dashboard :deep(.el-button--primary.is-plain){
  color: #1e3a8a;
  background: #ecf0fb;
  border-color: #1e3a8a;
}
.teacher-dashboard :deep(.el-button--primary.is-plain:hover){
  background: #1e3a8a;
  border-color: #1e3a8a;
  color: #fff;
}
.teacher-dashboard :deep(.el-link--primary){
  color: #1e3a8a;
}
.teacher-dashboard :deep(.el-switch.is-checked .el-switch__core){
  background-color: #1e3a8a;
  border-color: #1e3a8a;
}

.report-toolbar { flex-wrap: wrap; gap: 12px; margin-bottom: 12px; }
.report-toolbar .el-select { width: min(320px, 100%); }
.report-caption { margin: 0 0 14px; color: #64748b; font-size: 13px; }

/* ============ 代码查重 ============ */
.check-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.check-hint {
  font-size: 13px;
  color: #909399;
}
.check-summary {
  margin-bottom: 14px;
  font-size: 14px;
  color: #606266;
}
.code-compare {
  display: flex;
  gap: 16px;
}
.code-side {
  flex: 1;
  min-width: 0;
}
.code-side-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #1e3a8a;
  color: #fff;
  border-radius: 6px 6px 0 0;
  font-weight: 600;
  font-size: 14px;
}
.code-side-time {
  font-weight: 400;
  font-size: 12px;
  opacity: 0.8;
}
.code-block {
  margin: 0;
  padding: 12px;
  background: #1e293b;
  color: #e2e8f0;
  font-family: 'Fira Code', 'Consolas', monospace;
  font-size: 13px;
  line-height: 1.5;
  border-radius: 0 0 6px 6px;
  overflow: auto;
  max-height: 70vh;
  white-space: pre-wrap;
  word-break: break-all;
}
.code-compare-dialog :deep(.el-dialog__body){
  padding: 16px;
}

</style>
