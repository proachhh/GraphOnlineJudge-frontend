// node --experimental-default-type=module --test tests/examMonitor.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { MonitorQueue, retryDelay, transient } from '../src/pages/oj/views/school/examMonitor.js'

globalThis.crypto ??= webcrypto
class Storage {
  getItem (k) { return this[k] || null }
  setItem (k,v) { this[k] = v }
  removeItem (k) { delete this[k] }
}
const exam = { id: 7, participation_id: 12 }
const noop = () => {}
test.beforeEach(() => {
  globalThis.localStorage = new Storage()
  globalThis.sessionStorage = new Storage()
})

test('断网离开页面后刷新，原事件先补传，回到页面仅记录一次', async () => {
  const first = new MonitorQueue(exam,noop,noop)
  first.online = false
  first.interval('switch_screen',true,'screen_return')
  assert.equal(first.interval('switch_screen',true,'screen_return'),false)
  const id = first.queue[0].event_id
  first.stop()
  const other = new MonitorQueue({...exam, participation_id:13},noop,noop)
  assert.equal(other.queue.length,0)
  const records = []
  const next = new MonitorQueue(exam,async r => records.push(r),noop)
  next.interval('switch_screen',false,'screen_return')
  next.interval('switch_screen',false,'screen_return')
  await next.flush()
  assert.deepEqual(records.map(r=>r.event_type), ['switch_screen','screen_return'])
  assert.equal(records[0].event_id,id)
  assert.ok(records[1].duration>=0)
  assert.equal(Object.keys(localStorage).length,0)
})

test('成功响应丢失后使用原编号，不并行重复发送', async () => {
  const ids = []
  const monitor = new MonitorQueue(exam, async r => {
    ids.push(r.event_id)
    if (ids.length === 1) throw {response:{status:503}}
  },noop)
  monitor.interval('fullscreen_exit',true,'fullscreen_return')
  await Promise.all([monitor.flush(),monitor.flush()])
  assert.equal(monitor.queue.length,1)
  await monitor.resume()
  assert.equal(ids.length,2)
  assert.equal(ids[0],ids[1])
  assert.equal(monitor.queue.length,0)
})

test('浏览器拒绝存储时仍使用内存队列，单条拒绝不阻塞后续事件', async () => {
  let status
  localStorage.setItem = () => { throw Error('Quota') }
  const kinds = []
  const monitor = new MonitorQueue(exam,async r => {
    kinds.push(r.event_type)
    if (kinds.length === 1) throw {status:403}
  },s=>{ status=s })
  monitor.online = false
  monitor.interval('connection_lost',true,'connection_restored')
  monitor.interval('connection_lost',false,'connection_restored')
  await monitor.resume()
  assert.deepEqual(kinds,['connection_lost','connection_restored'])
  assert.deepEqual(status,{pending:0,storageError:true,rejected:true})
})

test('临时错误有限退避，权限错误和业务拒绝不自动重试', () => {
  assert.deepEqual([1,2,3,4,5,100].map(retryDelay),[3000,6000,12000,24000,30000,30000])
  for (const status of [200,401,403,404]) assert.equal(transient({status}),false)
  for (const status of [408,429,502,503]) assert.equal(transient({response:{status}}),true)
  assert.ok(transient(new Error('Network error')))
})
