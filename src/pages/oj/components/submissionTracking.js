import api from '@oj/api'
import { recordedVerdict } from './problemVerdict.js'

// 切题后仍跟踪原提交，但只有当前题的当前提交可以更新弹窗。
export default {
  data: () => ({ verdicts: {} }),
  created () { this._judgeTimers = new Map() },
  beforeUnmount () {
    this._judgeTimers.forEach(timer => clearTimeout(timer))
    this._judgeTimers.clear()
    this._judgeTimers = null
  },
  methods: {
    trackSubmission (id, problem, keepAccepted) {
      if (!id || !this._judgeTimers) return
      const pid = problem.id
      const isCurrent = () => this.submissionId === id
      const poll = async () => {
        let detail
        try {
          const res = await api.getSubmission(id)
          detail = res.data.data
          if (detail.statistic_info == null) detail.statistic_info = {}
        } catch {
          this._judgeTimers?.delete(id)
          if (isCurrent()) {
            this.submitted = false
            this.statusVisible = false
          }
          return
        }
        if (!this._judgeTimers) return
        if (isCurrent()) {
          this.result = detail
          this.submissionDetail = detail
        }
        if ([6, 7, 9].includes(detail.result)) {
          this._judgeTimers.set(id, setTimeout(poll, 2000))
          return
        }
        this._judgeTimers.delete(id)
        const previous = this.verdicts[pid] ?? problem.my_status
        // ACM 与普通刷题均保留已通过状态，OI 竞赛按最后一次判题更新。
        this.verdicts[pid] = recordedVerdict(previous, detail.result, keepAccepted)
        if (isCurrent()) {
          this.submitted = false
          this.resultVisible = true
          if (this.verdicts[pid] != null) problem.my_status = this.verdicts[pid]
        }
      }
      this._judgeTimers.set(id, setTimeout(poll, 2000))
    }
  }
}
