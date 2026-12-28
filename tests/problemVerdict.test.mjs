// node --experimental-default-type=module tests/problemVerdict.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceStatus, verdictState, recordedVerdict } from '../src/pages/oj/components/problemVerdict.js'

test('通过与未通过按正式判题结果标记', () => {
  assert.equal(verdictState(0, true).state, 'accepted')
  for (const status of [-2, -1, 1, 2, 3, 4, 8]) assert.equal(verdictState(status, true).state, 'failed')
})
test('未答、系统错误和未完成的判题不显示为答错', () => {
  for (const status of [null, undefined, '', 5]) assert.equal(verdictState(status, true).state, '')
  for (const status of [6, 7, 9]) assert.equal(verdictState(status, true).state, 'pending')
})
test('隐藏结果时不通过样式、提示或辅助文字泄露判题信息', () => {
  for (const status of [-1, 0, 7, 8]) assert.deepEqual(verdictState(status, false), { state: '', mark: '', text: '' })
})
test('推荐列表按题目内部 ID 取个人记录，优先采用详情中的判题结果', () => {
  const profile = {
    acm_problems_status: { problems: { 1: { status: -1 } }, contest_problems: { 3: { status: 0 } } },
    oi_problems_status: { problems: { 2: { status: 0 } } }
  }
  assert.equal(practiceStatus(profile, { id: 1, _id: '2' }), -1)
  assert.equal(practiceStatus(profile, { id: 2 }), 0)
  assert.equal(practiceStatus(profile, { id: 3 }), undefined)
  assert.equal(practiceStatus(profile, { id: 1, my_status: 0 }), 0)
})
test('ACM 保留 AC，OI 竞赛使用最新结果，系统错误不覆盖记录', () => {
  assert.equal(recordedVerdict(0, -1, true), 0)
  assert.equal(recordedVerdict(0, -1, false), -1)
  assert.equal(recordedVerdict(-1, 0, true), 0)
  assert.equal(recordedVerdict(-1, 5, false), -1)
})
