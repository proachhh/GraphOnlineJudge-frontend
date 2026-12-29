import { Message } from 'view-ui-plus'
import store from '@/store'
import axios from 'axios'

axios.defaults.baseURL = '/api'
axios.defaults.xsrfHeaderName = 'X-CSRFToken'
axios.defaults.xsrfCookieName = 'csrftoken'

export default {
  getWebsiteConf (params) {
    return ajax('website', 'get', {
      params
    })
  },
  getAnnouncementList (offset, limit) {
    let params = {
      offset: offset,
      limit: limit
    }
    return ajax('announcement', 'get', {
      params
    })
  },
  login (data) {
    return ajax('login', 'post', {
      data
    })
  },
  checkUsernameOrEmail (username, email) {
    return ajax('check_username_or_email', 'post', {
      data: {
        username,
        email
      }
    })
  },
  // 注册
  register (data) {
    return ajax('register', 'post', {
      data
    })
  },
  logout () {
    return ajax('logout', 'get')
  },
  getCaptcha () {
    return ajax('captcha', 'get')
  },
  getUserInfo (username = undefined) {
    return ajax('profile', 'get', {
      params: {
        username
      }
    })
  },
  updateProfile (profile) {
    return ajax('profile', 'put', {
      data: profile
    })
  },
  freshDisplayID (userID) {
    return ajax('profile/fresh_display_id', 'get', {
      params: {
        user_id: userID
      }
    })
  },
  twoFactorAuth (method, data) {
    return ajax('two_factor_auth', method, {
      data
    })
  },
  tfaRequiredCheck (username) {
    return ajax('tfa_required', 'post', {
      data: {
        username
      }
    })
  },
  getSessions () {
    return ajax('sessions', 'get')
  },
  deleteSession (sessionKey) {
    return ajax('sessions', 'delete', {
      params: {
        session_key: sessionKey
      }
    })
  },
  applyResetPassword (data) {
    return ajax('apply_reset_password', 'post', {
      data
    })
  },
  resetPassword (data) {
    return ajax('reset_password', 'post', {
      data
    })
  },
  changePassword (data) {
    return ajax('change_password', 'post', {
      data
    })
  },
  changeEmail (data) {
    return ajax('change_email', 'post', {
      data
    })
  },
  getLanguages () {
    return ajax('languages', 'get')
  },
  getProblemTagList () {
    return ajax('problem/tags', 'get')
  },
  getProblemList (offset, limit, searchParams) {
    let params = {
      paging: true,
      offset,
      limit
    }
    Object.keys(searchParams).forEach((element) => {
      if (searchParams[element]) {
        params[element] = searchParams[element]
      }
    })
    return ajax('problem', 'get', {
      params: params
    })
  },
  pickone () {
    return ajax('pickone', 'get')
  },
  getProblem (problemID) {
    return ajax('problem', 'get', {
      params: {
        problem_id: problemID
      }
    })
  },
  getContestList (offset, limit, searchParams) {
    let params = {
      offset,
      limit
    }
    if (searchParams !== undefined) {
      Object.keys(searchParams).forEach((element) => {
        if (searchParams[element]) {
          params[element] = searchParams[element]
        }
      })
    }
    return ajax('contests', 'get', {
      params
    })
  },
  getContest (id) {
    return ajax('contest', 'get', {
      params: {
        id
      }
    })
  },
  getContestAccess (contestID) {
    return ajax('contest/access', 'get', {
      params: {
        contest_id: contestID
      }
    })
  },
  checkContestPassword (contestID, password) {
    return ajax('contest/password', 'post', {
      data: {
        contest_id: contestID,
        password
      }
    })
  },
  getContestAnnouncementList (contestId) {
    return ajax('contest/announcement', 'get', {
      params: {
        contest_id: contestId
      }
    })
  },
  getContestProblemList (contestId) {
    return ajax('contest/problem', 'get', {
      params: {
        contest_id: contestId
      }
    })
  },
  getContestProblem (problemID, contestID) {
    return ajax('contest/problem', 'get', {
      params: {
        contest_id: contestID,
        problem_id: problemID
      }
    })
  },
  submitCode (data) {
    return ajax('submission', 'post', {
      data
    })
  },
  selfTest (data) {
    return ajax('self_test', 'post', {
      data
    })
  },
  getSubmissionList (offset, limit, params) {
    params.limit = limit
    params.offset = offset
    return ajax('submissions', 'get', {
      params
    })
  },
  getContestSubmissionList (offset, limit, params) {
    params.limit = limit
    params.offset = offset
    return ajax('contest_submissions', 'get', {
      params
    })
  },
  getSubmission (id) {
    return ajax('submission', 'get', {
      params: {
        id
      }
    })
  },
  submissionExists (problemID) {
    return ajax('submission_exists', 'get', {
      params: {
        problem_id: problemID
      }
    })
  },
  submissionRejudge (id) {
    return ajax('admin/submission/rejudge', 'get', {
      params: {
        id
      }
    })
  },
  updateSubmission (data) {
    return ajax('submission', 'put', {
      data
    })
  },
  getUserRank (offset, limit, rule = 'acm') {
    let params = {
      offset,
      limit,
      rule
    }
    return ajax('user_rank', 'get', {
      params
    })
  },
  getContestRank (params) {
    return ajax('contest_rank', 'get', {
      params
    })
  },
  getACMACInfo (params) {
    return ajax('admin/contest/acm_helper', 'get', {
      params
    })
  },
  updateACInfoCheckedStatus (data) {
    return ajax('admin/contest/acm_helper', 'put', {
      data
    })
  },
  getLearningPath (params) {
    return ajax('agent/learning-path/', 'get', { params })
  },
  getLearningStats () {
    return ajax('learning-stats', 'get')
  },
  getKnowledgeGraph () {
    return ajax('knowledge-graph', 'get')
  },
  getKnowledgeUniverse () {
    return ajax('knowledge-universe', 'get')
  },
  getTopicProblems (params) {
    return ajax('topic-problems', 'get', { params })
  },
  getTopicNeighbors (params) {
    return ajax('topic-neighbors', 'get', { params })
  },
  // Exercise Set (student)
  getExerciseSets (params) {
    return ajax('exercise/sets/', 'get', { params, timeout: 10000 })
  },
  getExerciseTopics () {
    return ajax('exercise/topics/', 'get')
  },
  getExerciseSetDetail (id) {
    return ajax(`exercise/sets/${id}/`, 'get', { timeout: 12000 })
  },
  startExercise (id) {
    return ajax(`exercise/sets/${id}/start/`, 'post', { timeout: 12000 })
  },
  submitExercise (id, data) {
    return ajax(`exercise/sets/${id}/submit/`, 'post', { data })
  },
  getExerciseReport (subId) {
    return ajax(`exercise/submissions/${subId}/report/`, 'get', { timeout: 12000 })
  },
  getExerciseRanking (setId) {
    return ajax(`exercise/sets/${setId}/ranking/`, 'get')
  },
  // Teacher - Exercise Sets
  getTeacherExerciseSets (params) {
    return ajax('exercise/teacher/sets/', 'get', { params })
  },
  createExerciseSet (data) {
    return ajax('exercise/teacher/sets/create/', 'post', { data })
  },
  updateExerciseSet (id, data) {
    return ajax(`exercise/teacher/sets/${id}/update/`, 'put', { data })
  },
  deleteExerciseSet (id) {
    return ajax(`exercise/teacher/sets/${id}/delete/`, 'delete')
  },
  publishExerciseSet (id) {
    return ajax(`exercise/teacher/sets/${id}/publish/`, 'post')
  },
  getExerciseSubmissions (setId) {
    return ajax(`exercise/teacher/sets/${setId}/submissions/`, 'get')
  },
  aiGenerateQuestions (data) {
    return ajax('exercise/teacher/ai/generate-questions/', 'post', { data })
  },
  // 按题号或标题搜索题库中的编程题（用于题集代码题）
  teacherProblemLookup (keyword) {
    return ajax('exercise/teacher/problem-lookup/', 'get', { params: { keyword } })
  },
  // Teacher - 试题库
  getBankQuestions (params) {
    return ajax('exercise/teacher/bank/questions/', 'get', { params })
  },
  createBankQuestion (data) {
    return ajax('exercise/teacher/bank/questions/create/', 'post', { data })
  },
  bulkCreateBankQuestions (questions) {
    return ajax('exercise/teacher/bank/questions/bulk-create/', 'post', { data: { questions } })
  },
  updateBankQuestion (id, data) {
    return ajax(`exercise/teacher/bank/questions/${id}/update/`, 'put', { data })
  },
  deleteBankQuestion (id) {
    return ajax(`exercise/teacher/bank/questions/${id}/delete/`, 'delete')
  },
  // Teacher - Students
  getTeacherStudents (classId) {
    const params = classId ? { class_id: classId } : {}
    return ajax('exercise/teacher/students/', 'get', { params })
  },
  getTeacherStudentReport (userId) {
    return ajax(`exercise/teacher/students/${userId}/report/`, 'get')
  },
  getTeacherStudentAiAnalysis (userId) {
    return ajax(`exercise/teacher/students/${userId}/ai-analysis/`, 'post')
  },
  getTeacherTopics () {
    return ajax('exercise/teacher/topics/', 'get')
  },
  teacherCodeCheck (params) {
    return ajax('exercise/teacher/code-check/', 'get', { params })
  },
  askAI (data) {
    return ajax('spark/chat/', 'post', { data })
  },
  getLessonPlanList (params) {
    return ajax('lesson_plan', 'get', { params })
  },
  getLessonPlanDetail (id) {
    return ajax('lesson_plan', 'get', { params: { id } })
  },
  getLessonPlanProgress (id) {
    return ajax('lesson_plan/progress', 'get', { params: { lesson_plan_id: id } })
  },
  aiGenerateLessonPlan (data) {
    return ajax('lesson_plan/ai_generate', 'post', { data })
  },
  analyzeError (data) {
    return ajax('agent/chat/', 'post', { data })
  },
  getProblemHint (data) {
    return ajax('agent/chat/', 'post', { data: { ...data, agent_type: 'HintAgent' } })
  },
  getLearningAdvice () {
    return ajax('spark/learning-advice/', 'get')
  },
  codeReview (data) {
    return ajax('spark/code-review/', 'post', { data })
  },
  codeReviewStructured (data) {
    return ajax('spark/code-review-structured/', 'post', { data })
  },
  visualizeCode (data) {
    return ajax('spark/visualize-code/', 'post', { data })
  },
  getTopicSummary (data) {
    return ajax('spark/topic-summary/', 'post', { data })
  },
  getImmersionRecommendations (params = {}) {
    return ajax('agent/immersion/', 'get', { params })
  },
  getRecommendations (params = {}) {
    return ajax('agent/recommend/', 'get', { params })
  },
  getProfile () {
    return ajax('agent/profile/', 'get')
  },
  // 论坛
  getForumCategories () {
    return ajax('forum/categories/', 'get')
  },
  getForumPosts (params) {
    return ajax('forum/posts/', 'get', { params })
  },
  getForumPostDetail (postId) {
    return ajax(`forum/post/${postId}/`, 'get')
  },
  createForumPost (data) {
    return ajax('forum/posts/', 'post', { data })
  },
  createForumComment (data) {
    return ajax('forum/comments/', 'post', { data })
  },
  deleteForumComment (data) {
    return ajax('forum/comments/', 'delete', { data })
  },
  editForumPost (postId, data) {
    return ajax(`forum/post/${postId}/`, 'put', { data })
  },
  deleteForumPost (postId) {
    return ajax(`forum/post/${postId}/`, 'delete')
  },
  forumLike (postId) {
    return ajax('forum/like/', 'post', { data: { post_id: postId } })
  },
  forumBookmark (postId) {
    return ajax('forum/bookmark/', 'post', { data: { post_id: postId } })
  },
  getForumComments (params) {
    return ajax('forum/comment_list/', 'get', { params })
  },
  forumCommentLike (commentId) {
    return ajax('forum/comment_like/', 'post', { data: { comment_id: commentId } })
  },
  forumReport (data) {
    return ajax('forum/report/', 'post', { data })
  },
  getMuteStatus () {
    return ajax('forum/mute_status/', 'get')
  },
  // ==================== 班级 ====================
  getMyClasses (scope = 'mine') {
    return ajax('school/class/', 'get', { params: { scope } })
  },
  getGrants () {
    return ajax('school/class/grant/', 'get')
  },
  requestGrant (data) {
    return ajax('school/class/grant/', 'post', { data })
  },
  decideGrant (data) {
    return ajax('school/class/grant/', 'put', { data })
  },
  createClass (data) {
    return ajax('school/class/', 'post', { data })
  },
  getClassDetail (id) {
    return ajax('school/class/detail/', 'get', { params: { id } })
  },
  editClass (data) {
    return ajax('school/class/detail/', 'put', { data })
  },
  archiveClass (id) {
    return ajax('school/class/detail/', 'delete', { params: { id } })
  },
  getClassMembers (classId, status) {
    return ajax('school/class/member/', 'get', { params: { class_id: classId, status } })
  },
  joinClass (data) {
    return ajax('school/class/member/', 'post', { data })
  },
  classMemberAction (data) {
    return ajax('school/class/member/', 'put', { data })
  },
  quitClass (classId, expectedStatus) {
    return ajax('school/class/member/', 'delete', { params: { class_id: classId, expected_status: expectedStatus } })
  },
  getClassDashboard (classId) {
    return ajax('school/class/dashboard/', 'get', { params: { class_id: classId } })
  },
  // ==================== 考试 ====================
  getExams (classId) {
    return ajax('school/exam/', 'get', { params: { class_id: classId } })
  },
  getExamBank (params) {
    return ajax('school/exam/bank/', 'get', { params })
  },
  getExamPlan (id) {
    return ajax('school/exam/plan/', 'get', { params: { id } })
  },
  updateExamPlan (data) {
    return ajax('school/exam/plan/', 'post', { data })
  },
  finishExam (examId, exit = false) {
    return ajax('school/exam/finish/', 'post', { data: { exam_id: examId, exit } })
  },
  createExam (data) {
    return ajax('school/exam/', 'post', { data })
  },
  editExam (data) {
    return ajax('school/exam/', 'put', { data })
  },
  deleteExam (id) {
    return ajax('school/exam/', 'delete', { params: { id } })
  },
  getAssemblyTopics () {
    return ajax('school/exam/assemble/', 'get')
  },
  assembleExam (data) {
    return ajax('school/exam/assemble/', 'post', { data })
  },
  getExamLive (examId, classId) {
    return ajax('school/exam/live/', 'get', { quiet: true, timeout: 8000, params: { exam_id: examId, class_id: classId || undefined } })
  },
  interveneExam (data, classId) {
    return ajax('school/exam/live/', 'post', { data, params: { class_id: classId || undefined } })
  },
  examInsights (examId, classId, report = false) {
    return ajax('school/exam/insights/', report ? 'post' : 'get', { params: { exam_id: examId, class_id: classId || undefined } })
  },
  classHomework (classId, page) {
    return ajax('school/class/homework/', 'get', { params: { class_id: classId, page } })
  },
  getExamSession (examId, heartbeat = false, ackId) {
    if (heartbeat) return ajax('school/exam/session/', 'post', { quiet: true, timeout: 8000, data: { exam_id: examId, ack_id: ackId } })
    return ajax('school/exam/session/', 'get', { params: { exam_id: examId } })
  },
  enterExam (examId, fullscreen) {
    return ajax('school/exam/enter/', 'post', { data: { exam_id: examId, fullscreen } })
  },
  saveExamDraft (data) {
    return ajax('school/exam/draft/', 'post', { data })
  },
  getExamProblem (examId, problemId) {
    return ajax('school/exam/problem/', 'get', { params: { exam_id: examId, problem_id: problemId } })
  },
  submitExamCode (data) {
    return ajax('school/exam/submit/', 'post', { data })
  },
  getExamMySubmissions (examId, problemId) {
    return ajax('school/exam/submit/', 'get', { params: { exam_id: examId, problem_id: problemId } })
  },
  getExamScore (examId, classId) {
    return ajax('school/exam/score/', 'get', { params: { exam_id: examId, class_id: classId || undefined } })
  },
  getExamReview (params) {
    return ajax('school/exam/review/', 'get', { params })
  },
  updateExamGrade (data, classId) {
    return ajax('school/exam/review/', 'post', { data, params: { class_id: classId || undefined } })
  },
  getMonitorEvents (params) {
    return ajax('school/exam/monitor/', 'get', { quiet: true, params: { ...params, paged: 1 } })
  },
  getMonitorReport (examId, classId) {
    return ajax('school/exam/monitor/report/', 'get', { quiet: true, params: { exam_id: examId, class_id: classId || undefined } })
  },
  reviewMonitor (data, classId) {
    return ajax('school/exam/monitor/report/', 'post', { data, params: { class_id: classId || undefined } })
  },
  getStudentMonitor (examId, classId, userId, before) {
    return ajax('school/exam/monitor/', 'get', { quiet: true, timeout: 8000,
      params: { exam_id: examId, class_id: classId || undefined, user_id: userId, before: before || undefined } })
  },
  reportExamEvent (data) {
    return ajax('school/exam/monitor/', 'post', { quiet: true, timeout: 8000, data })
  }
}

/**
 * @param url
 * @param method get|post|put|delete...
 * @param params like queryString. if a url is index?a=1&b=2, params = {a: '1', b: '2'}
 * @param data post data, use for method put|post
 * @returns {Promise}
 */
function ajax (url, method, options) {
  if (options !== undefined) {
    var {params = {}, data = {}} = options
  } else {
    params = data = {}
  }
  return new Promise((resolve, reject) => {
    axios({
      url,
      method,
      params,
      timeout: options?.timeout ?? axios.defaults.timeout,
      data
    }).then(res => {
      // 只有当响应数据中明确存在 error 字段且不为 null/undefined 时，才视为业务错误
      if (res.data.hasOwnProperty('error') && res.data.error !== null && res.data.error !== undefined) {
        let errorMsg = '操作失败'
        if (res.data.data && typeof res.data.data === 'string') {
          errorMsg = res.data.data
        } else if (typeof res.data.error === 'string') {
          errorMsg = res.data.error
        }
        if (!options?.quiet) Message.error(errorMsg)
        reject(res)
        // 仅在 login-required 错误时跳转登录页，permission-denied 不跳转
        if (res.data.error === 'login-required') {
          const currentPath = window.location.pathname
          if (currentPath !== '/login' && currentPath !== '/register') {
            window.location.href = '/login'
          }
        }
      } else {
        // 无错误，正常返回
        resolve(res)
      }
    }, res => {
      // 网络错误或 HTTP 状态码非 20x
      reject(res)
      let errorMsg = '网络错误，请稍后重试'
      let shouldRedirect = false
      const resp = res.response || res
      if (resp && resp.data) {
        if (typeof resp.data === 'string') {
          errorMsg = resp.data
        } else if (resp.data.data && typeof resp.data.data === 'string') {
          errorMsg = resp.data.data
        } else if (resp.data.error) {
          errorMsg = resp.data.error
        }
        // 401 状态码或 login-required 错误才跳转登录页
        if (resp.status === 401 || (resp.data && resp.data.error === 'login-required')) {
          shouldRedirect = true
        }
      } else if (res.statusText) {
        errorMsg = res.statusText
      }
      if (!options?.quiet) Message.error(errorMsg)
      if (shouldRedirect) {
        const currentPath = window.location.pathname
        if (currentPath !== '/login' && currentPath !== '/register') {
          window.location.href = '/login'
        }
      }
    })
  })
}
