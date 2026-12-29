export const reviewLabels = { review_follow: '需跟进', review_clear: '已核实无异常', review_done: '已处理' }
export const eventNames = {
  ...reviewLabels,
  warn: '个人警告', broadcast: '考场广播', pause: '暂停作答', resume: '恢复作答', force_submit: '强制交卷',
  extend: '个人延时', reopen: '恢复已交答卷', note: '处理备注', switch_screen: '切屏', screen_return: '返回页面',
  connection_lost: '连接中断', connection_restored: '连接恢复', fullscreen_exit: '退出全屏', fullscreen_return: '恢复全屏'
}

export function attention (row) {
  return (row.events.switch_screen || 0) + (row.events.fullscreen_exit || 0)
}

export function priority (row) {
  const n = attention(row)
  return n >= 3 ? 'high' : n ? 'check' : ''
}

export function byAttention (a, b) {
  const rank = r => attention(r) >= 3 ? 2 : Number(attention(r) > 0)
  return rank(b) - rank(a) || (b.last_alert || '').localeCompare(a.last_alert || '')
}

// Polling returns cumulative counts. Compare by user and kind; ignore network and teacher activity.
export function newAlerts (previous, rows, unread) {
  const past = new Map(previous.map(r => [r.user_id, r.events]))
  const next = {}
  for (const { user_id: id, events } of rows) {
    const old = past.get(id)
    if (!old) continue
    const delta = key => Math.max(0, (events[key] || 0) - (old[key] || 0)) + (unread[id]?.[key] || 0)
    const switch_screen = delta('switch_screen')
    const fullscreen_exit = delta('fullscreen_exit')
    if (switch_screen || fullscreen_exit) next[id] = { switch_screen, fullscreen_exit }
  }
  return next
}
