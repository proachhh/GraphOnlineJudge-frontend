import api from '@oj/api'

// 与旧版的原文 key 分开，首次打开旧草稿时保留原文并补传。
export function readLocal (key) {
  try { return localStorage.getItem(key) } catch { return null }
}

export function writeLocal (key, value) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch { return false }
}

export function readJSON (key) {
  try { return JSON.parse(readLocal(key)) } catch { return null }
}

export default {
  data () {
    return { drafts: {}, pending: {}, language: '' }
  },
  computed: {
    draftKey () { return 'exam_' + this.$store.getters.user.id + '_' + this.examId + '_draft' },
    activeDraft () { return this.problem && this.drafts[this.problem.id + '_' + this.language] },
    draftStatus () {
      const d = this.activeDraft
      if (!d) return ''
      if (d.conflict) return '草稿有冲突'
      if (d.dirty && d.localFailed) return '本地存储失败，等待同步'
      if (d.saving) return '正在同步…'
      if (d.dirty) return d.error || !this.online ? '仅存本机 · 待同步' : '本机已保存'
      if (d.revision && d.pid < 0) return '答案已同步'
      if (d.revision) return d.localFailed ? '已同步至服务器' : '草稿已同步'
      return ''
    },
    unsynced () { return Object.values(this.drafts).filter(d => d.dirty || d.conflict) }
  },
  methods: {
    initDrafts (problem) {
      for (const lang of problem.languages) {
        const id = problem.id + '_' + lang
        const key = this.draftKey + '_' + id
        const remote = problem.drafts?.find(d => d.language === lang)
        const found = this.drafts[id]
        if (found && (found.saving || found.dirty || (remote?.revision || 0) <= found.revision)) continue
        const stored = readJSON(key + '_v2')
        const legacy = stored ? null : readLocal(key)
        const local = stored || (legacy != null ? { code: legacy, revision: 0, dirty: true } : null)
        const useLocal = !!local?.dirty && local.code !== remote?.code
        const code = useLocal ? local.code : (remote?.code ?? local?.code ?? (problem.problem_type === 'fill_blank' ? '' : problem.template?.[lang] || ''))
        const conflict = useLocal && remote && local.revision !== remote.revision ? remote : null
        this.drafts[id] = {
          id, key, pid: problem.id, lang, code, dirty: useLocal, conflict,
          revision: conflict ? local.revision : remote?.revision || 0, requestId: local?.code === code ? local.requestId : null,
          saving: null, timer: null, localFailed: false, error: false
        }
        const d = this.drafts[id]
        if (remote || local) {
          this.pending[id] = problem.id > 0 && (useLocal ? !!code.trim() : remote?.unsubmitted)
          this.persistDraft(d)
        }
        if (useLocal && !conflict) this.syncDraft(d)
      }
    },
    persistDraft (d) {
      d.localFailed = !writeLocal(d.key + '_v2', JSON.stringify({
        code: d.code, revision: d.revision, dirty: d.dirty, requestId: d.requestId
      }))
    },
    onCodeChange (value) {
      const d = this.activeDraft
      if (!d || d.code === value || this.ended || this.blocked) return
      d.code = value
      d.dirty = true
      d.requestId = null
      this.pending[d.id] = d.pid > 0 && !!value.trim()
      this.persistDraft(d)
      clearTimeout(d.timer)
      d.timer = setTimeout(() => this.syncDraft(d), d.pid < 0 ? (this.problem.choices?.length ? 0 : 240) : 700)
    },
    onLangChange (lang) {
      if (!this.problem?.languages.includes(lang) || lang === this.language) return
      if (this.activeDraft) this.syncDraft(this.activeDraft)
      this.language = lang
      this.$nextTick(() => this.$refs.cm?.editor?.clearHistory())
      writeLocal(this.draftKey + '_' + this.problem.id + '_lang', lang)
    },
    resolveDraft (useServer) {
      const d = this.activeDraft
      if (!d?.conflict) return
      d.revision = d.conflict.revision
      if (useServer) {
        d.code = d.conflict.code
        this.pending[d.id] = d.conflict.unsubmitted
        d.requestId = null
        d.dirty = false
      }
      d.conflict = null
      this.persistDraft(d)
      this.syncDraft(d)
    },
    syncDraft (d) {
      if (!d || !d.dirty || d.conflict || this.ended || this.paused || !this.online) return
      if (d.saving) return d.saving
      clearTimeout(d.timer)
      const code = d.code
      d.saving = api.saveExamDraft({
        exam_id: this.examId, problem_id: d.pid, language: d.lang, code, revision: d.revision
      }).then(({ data }) => {
        const result = data.data
        d.error = false
        if (result.conflict) {
          d.conflict = result.current
          return
        }
        if (d.pid < 0) {
          const item = this.exam?.problems.find(p => p.problem_id === d.pid)
          if (item) item.my_submission_count = Number(result.answered)
        }
        d.revision = result.revision
        d.dirty = code !== d.code
        if (!d.dirty) this.pending[d.id] = result.unsubmitted
        this.persistDraft(d)
      }).catch(() => { d.error = true }).finally(() => {
        d.saving = null
        // 上一个请求在途时继续打字，必须用新版本号提交最新草稿。
        if (!d.error && d.dirty && !d.conflict && !this.disposed) return this.syncDraft(d)
      })
      return d.saving
    },
    flushDrafts () {
      return Promise.all(this.unsynced.map(d => this.syncDraft(d)))
    }
  }
}
