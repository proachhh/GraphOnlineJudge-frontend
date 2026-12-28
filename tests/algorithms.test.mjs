// node --experimental-default-type=module --test tests/algorithms.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { ALGORITHMS, DEFAULT_GRAPH, DAG_GRAPH } from '../src/pages/oj/views/algorithm/algorithms.js'
import { bellmanFord } from '../src/pages/oj/views/algorithm/extraAlgorithms.js'

const run = (key, options = {}) => ALGORITHMS[key].run({
  graph: key === 'topologicalSort' ? DAG_GRAPH : DEFAULT_GRAPH,
  start: 'A', array: [4, 1, 2, 2, -4, 3], target: 2, ...options
})
const end = (key, options) => run(key, options).at(-1)

for (const { key, name, code, type, category } of Object.values(ALGORITHMS)) {
  test(name, () => {
    const frames = run(key)
    assert.ok(frames.length >= 2)
    for (const frame of frames) {
      assert.ok(code[frame.codeLine - 1], frame.desc)
      assert.ok(frame[type], frame.desc)
      if (type === 'table') {
        const { cells, highlight, rowLabels, colLabels } = frame.table
        assert.equal(cells.length, rowLabels.length)
        assert.ok(cells.every(row => row.length === colLabels.length))
        for (const [r, c] of highlight.deps || []) assert.notEqual(cells[r][c], undefined)
      }
    }
    if (category === 'sort' || category === 'search') {
      for (const array of [[-3], [2, 2, 2], [4, -3, 0, 4, 2, -1], [0, 1, 2], [4, 3, 2, 1]]) {
        const original = [...array]
        const sorted = [...array].sort((a, b) => a - b)
        if (category === 'sort') {
          assert.deepEqual(end(key, { array }).array, sorted)
        } else {
          for (const target of [-5, -3, 0, 2, 4, 5]) {
            const frame = end(key, { array, target })
            if (key === 'lowerBound') assert.equal(frame.highlight.boundary, sorted.filter(v => v < target).length)
            else if (array.includes(target)) assert.equal(frame.array[frame.highlight.found], target)
            else assert.equal(frame.highlight.found, undefined)
          }
        }
        assert.deepEqual(array, original)
      }
    }
  })
}

test('归并比较始终对应当前帧的元素，计数排序拒绝不安全的桶范围', () => {
  for (const { highlight, array, desc } of run('mergeSort')) {
    if (highlight.compare) assert.equal(desc, '比较 ' + highlight.compare.map(i => array[i]).join(' 和 '))
    assert.deepEqual([...array].sort((a, b) => a - b), [-4, 1, 2, 2, 3, 4])
  }
  for (const array of [[0, 1.1], [0, 1e6]]) assert.throws(() => run('countingSort', { array }), RangeError)
})

test('遍历次序、递归回溯和拓扑方向', () => {
  assert.equal(end('bfs').highlight.visited.join(''), 'ABDCEF')
  assert.equal(end('dfs').highlight.visited.join(''), 'ABCEDF')
  const stacks = run('dfs').filter(s => s.highlight.stack)
  assert.ok(stacks.some(s => s.stats.stack > 2))
  assert.ok(stacks.every(s => s.stats.stack === s.highlight.stack.length))
  assert.equal(stacks.at(-1).stats.stack, 0)
  const order = end('topologicalSort').highlight.visited
  for (const { from, to } of DAG_GRAPH.edges) assert.ok(order.indexOf(from) < order.indexOf(to))
})

test('最短路、不可达、可达负环与生成树', () => {
  const floyd = end('floydWarshall').table.cells
  for (const [i, { id: start }] of DEFAULT_GRAPH.nodes.entries()) {
    const dist = end('dijkstra', { start }).highlight.dist
    assert.deepEqual(DEFAULT_GRAPH.nodes.map(n => dist[n.id]), floyd[i].map(Number))
    assert.equal(end('prim', { start }).stats.totalWeight, 14)
  }
  assert.equal(end('kruskal').stats.totalWeight, 14)
  assert.deepEqual(end('bellmanFord').highlight.dist, { A: 0, B: 4, C: 9, D: 2, E: 5, F: 9 })
  assert.equal(end('bellmanFord', { start: 'F' }).highlight.dist.A, Infinity)
  const graph = { nodes: DEFAULT_GRAPH.nodes, edges: [{ from: 'A', to: 'B', weight: -1 }, { from: 'B', to: 'A', weight: 0 }] }
  assert.equal(bellmanFord(graph, 'A').at(-1).highlight.cycle, true)
  assert.equal(bellmanFord(graph, 'F').at(-1).highlight.cycle, false)
})

test('背包转移行、网格、字符串与序列结果', () => {
  for (const [key, row, value] of [['knapsack', 0, 10], ['completeKnapsack', 1, 12]]) {
    assert.deepEqual(run(key)[2].table.highlight.deps, [[0, 2], [row, 0]])
    assert.equal(end(key).stats.maxValue, value)
  }
  assert.equal(end('minPathSum').table.cells.at(-1).at(-1), 8)
  assert.equal(end('lis').stats.lisLength, 3)
  assert.equal(end('lcs').stats.lcsLength, 4)
  assert.equal(end('editDistance').stats.edits, 3)
  assert.equal(end('coinChange').stats.coins, 3)
  assert.equal(end('maxSubarray', { array: [-5, -1, -3] }).stats.best, -1)
  assert.deepEqual(end('nextGreater', { array: [2, 2, -1, 3, 1] }).highlight.result, [3, 3, 3, '—', '—'])
})
