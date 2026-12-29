import test from 'node:test'
import assert from 'node:assert/strict'
import { byAttention, newAlerts, priority } from '../src/pages/oj/views/school/liveBoard.js'

function row (user_id, switch_screen, fullscreen_exit = 0, last_alert = null) {
  return { user_id, events: { switch_screen, fullscreen_exit }, last_alert }
}

test('已有记录和新入场的考生以当前计数作为基线，网络与考务事件不触发提醒', () => {
  const first = [row(1, 2)]
  const next = [{ user_id: 1, events: { switch_screen: 2, connection_lost: 4, note: 1 } }, row(2, 1)]
  assert.deepEqual(newAlerts([], first, {}), {})
  assert.deepEqual(newAlerts(first, next, {}), {})
  assert.equal(priority({ events: { connection_lost: 4 } }), '')
})

test('按考生和事件种类合并增量，已读、移出和重复轮询不会重新提醒', () => {
  const first = [row(1, 1), row(2, 0)]
  const second = [row(2, 2), row(1, 1, 1)]
  const third = [row(1, 2, 1), row(2, 2)]
  const unread = newAlerts(first, second, {})
  assert.deepEqual(newAlerts(second, second, unread), unread)
  const merged = newAlerts(second, third, unread)
  assert.deepEqual(merged[1], { switch_screen: 1, fullscreen_exit: 1 })
  assert.deepEqual(merged[2], { switch_screen: 2, fullscreen_exit: 0 })
  delete merged[1]
  assert.deepEqual(newAlerts(third, [third[0]], merged), {})
})

test('优先展示需要核实的考生，同一等级按最近接收时间排序', () => {
  const rows = [row(0, 0), row(1, 1, 1, '10:00'), row(2, 1, 0, '10:01'), row(3, 2, 1, '09:30')]
  assert.deepEqual(rows.map(priority), ['', 'check', 'check', 'high'])
  assert.deepEqual(rows.sort(byAttention).map(r => r.user_id), [3, 2, 1, 0])
})
