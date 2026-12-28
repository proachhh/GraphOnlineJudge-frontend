const accepted = { state: 'accepted', mark: '✓', text: '已通过' }
const failed = { state: 'failed', mark: '×', text: '未通过' }
const pending = { state: 'pending', mark: '…', text: '判题中' }
const neutral = { state: '', mark: '', text: '' }

export function verdictState (result, visible) {
  if (!visible) return neutral
  if (result === 0) return accepted
  if ([-2, -1, 1, 2, 3, 4, 8].includes(result)) return failed
  if ([6, 7, 9].includes(result)) return pending
  // 未提交、结果不可见和系统错误都不能算作答错。
  return neutral
}

export function practiceStatus (profile, problem) {
  const id = problem.id
  return problem.my_status ?? profile.acm_problems_status?.problems?.[id]?.status ??
    profile.oi_problems_status?.problems?.[id]?.status
}

export function recordedVerdict (previous, result, keepAccepted) {
  if (result === 5 || (keepAccepted && previous === 0)) return previous
  return result
}
