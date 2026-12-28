// 每帧保留当时的数组或距离快照，支持向后单步和时间轴跳转。
export function lowerBound (array, target) {
  const a = [...array].sort((x, y) => x - y)
  const steps = []
  let lo = 0; let hi = a.length; let comparisons = 0
  const record = (codeLine, desc, highlight = {}) => steps.push({
    array: a, codeLine, desc, stats: { comparisons },
    highlight: { target, left: lo, right: hi - 1, ...highlight }
  })
  record(1, '先升序排列，查找第一个大于或等于目标值的位置')
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    comparisons++
    record(3, `检查 a[${mid}] = ${a[mid]}，当前区间 [${lo}, ${hi})`, { mid })
    if (a[mid] < target) {
      lo = mid + 1
      record(4, `${a[mid]} < ${target}，排除左半段和中点`)
    } else {
      hi = mid
      record(5, `下标 ${mid} 满足条件，继续向左找更早的位置`, { pivot: mid })
    }
  }
  record(6, lo < a.length ? `左边界为 ${lo}，a[${lo}] = ${a[lo]}` : `所有值均小于目标，插入位置为 ${lo}`,
    { boundary: lo, ...(lo < a.length ? { pivot: lo } : {}) })
  return steps
}

export function maxSubarray (array) {
  let sum = array[0]; let best = sum; let start = 0; let range = [0, 0]
  const steps = []
  const record = (i, codeLine, desc) => steps.push({
    array, codeLine, desc, stats: { sum, best }, highlight: { range: [start, i], current: i }
  })
  record(0, 1, '从首个元素开始，子数组至少包含一个元素')
  for (let i = 1; i < array.length; i++) {
    const restart = sum < 0
    if (restart) { start = i; sum = array[i] } else sum += array[i]
    record(i, restart ? 3 : 4, restart ? `此前的和为负，从下标 ${i} 重新开始` : `延长区间 [${start}, ${i}]，和为 ${sum}`)
    if (sum > best) {
      best = sum; range = [start, i]
      record(i, 5, `更新最优区间 [${range.join(', ')}]，最大和为 ${best}`)
    }
  }
  steps.push({ array, codeLine: 6, desc: `最大子数组和为 ${best}，区间 [${range.join(', ')}]`, stats: { best },
    highlight: { range, sorted: array.map((_, i) => i).slice(range[0], range[1] + 1) } })
  return steps
}

export function nextGreater (array) {
  const stack = []; const steps = []; const result = array.map(() => '—')
  const record = (codeLine, desc, highlight = {}) => steps.push({
    array, codeLine, desc, stats: { stack: stack.length },
    highlight: { stack: [...stack], result: [...result], ...highlight }
  })
  record(1, '栈中存放尚未找到右侧更大值的下标')
  array.forEach((value, i) => {
    while (stack.length && value > array[stack[stack.length - 1]]) {
      const j = stack.pop()
      result[j] = value
      record(4, `弹出下标 ${j}，${array[j]} 右边首个更大的数是 ${value}`, { compare: [j, i] })
    }
    stack.push(i)
    record(5, `下标 ${i} 入栈，栈内对应的值从底到顶单调不增`, { current: i })
  })
  record(6, '扫描完成，— 表示右边没有更大的数')
  return steps
}

export function minPathSum (grid) {
  const rows = grid.length; const cols = grid[0].length
  const cells = grid.map(row => row.map(v => '权 ' + v))
  const rowLabels = grid.map((_, i) => i); const colLabels = grid[0].map((_, i) => i)
  const steps = []
  const record = (codeLine, desc, highlight, filled) => steps.push({
    table: { cells: cells.map(row => [...row]), rowLabels, colLabels, highlight },
    codeLine, desc, stats: { filled, total: rows * cols }
  })
  record(1, '从左上走到右下，每步向右或向下。灰色格标注原始权重。', {}, 0)
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const deps = []
      if (i) deps.push([i - 1, j])
      if (j) deps.push([i, j - 1])
      const prev = deps.length ? Math.min(...deps.map(([r, c]) => cells[r][c])) : 0
      cells[i][j] = prev + grid[i][j]
      record(deps.length ? 4 : 2, `到达 (${i}, ${j}) 的最小代价为 ${prev} + ${grid[i][j]} = ${cells[i][j]}`,
        { row: i, col: j, deps }, i * cols + j + 1)
    }
  }
  record(5, `最小路径和为 ${cells[rows - 1][cols - 1]}`, { row: rows - 1, col: cols - 1, match: true }, rows * cols)
  return steps
}

export function bellmanFord (graph, start) {
  const steps = []
  const dist = Object.fromEntries(graph.nodes.map(n => [n.id, n.id === start ? 0 : Infinity]))
  let round = 0
  const record = (codeLine, desc, highlight = {}) => steps.push({
    graph, codeLine, desc, stats: { round }, highlight: { dist: { ...dist }, ...highlight }
  })
  record(1, `起点 ${start} 的距离为 0，沿箭头松弛有向边`, { current: start })
  for (let i = 1; i < graph.nodes.length; i++) {
    round = i
    let changed = false
    for (const { from, to, weight } of graph.edges) {
      if (dist[from] === Infinity) continue
      const via = dist[from] + weight
      const h = { current: from, visiting: to, edge: [from, to] }
      if (via < dist[to]) {
        dist[to] = via; changed = true
        record(4, `${from} → ${to}，更新距离为 ${dist[from]} + (${weight}) = ${via}`, h)
      } else record(3, `${from} → ${to}，${via} ≥ ${dist[to]}，保留原值`, h)
    }
    if (!changed) { record(5, '本轮没有更新，提前结束'); break }
  }
  const cycle = graph.edges.some(e => dist[e.from] + e.weight < dist[e.to])
  record(cycle ? 6 : 7, cycle ? '存在从起点可达的负权环' : '最短距离已确定，∞ 表示不可达', { cycle })
  return steps
}
