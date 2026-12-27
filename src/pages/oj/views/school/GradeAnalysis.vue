<template>
  <div class="analysis">
    <div class="summary">
      <div v-for="item in metrics" :key="item[0]">
        <span class="muted">{{ item[0] }}</span>
        <strong>{{ item[1] ?? '—' }}</strong>
      </div>
    </div>
    <section class="bands">
      <div class="toolbar">
        <h3>分数段分布</h3>
        <span class="muted">按卷面满分折算百分制 · {{ stats.graded }} 人纳入统计</span>
      </div>
      <div v-for="(n, i) in stats.bands" :key="i" class="band">
        <span>{{ labels[i] }}</span>
        <div class="track"><i :style="{ width: percent(n), background: i === 0 ? '#cb8549' : '#436fc0' }"></i></div>
        <strong>{{ n }} 人</strong>
        <span class="muted">{{ percent(n) }}</span>
      </div>
    </section>
    <h3>逐题分析</h3>
    <p class="muted">缺考、未入场和待判不计入统计。各题按分配到该题的人数计算，未提交计零分。通过率按编程题 AC、客观题全对或简答题满分计算，得分率包含教师调分。</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>题目</th><th>满分</th><th>作答 / 应答</th><th>通过人数</th><th>通过率</th><th>得分率</th></tr></thead>
        <tbody>
          <tr v-for="q in stats.questions" :key="q.paper_index + '-' + q.problem_id">
            <td><span v-if="q.paper_index" class="badge">卷 {{ q.paper_index }}</span> {{ q._id }} · {{ q.title }}</td>
            <td>{{ q.score }}</td><td>{{ q.attempted }} / {{ q.count }}</td><td>{{ q.passed }}</td>
            <td v-for="key in ['pass_rate', 'score_rate']" :key="key">
              <div class="rate">
                <div class="track"><i :style="{ width: (q[key] || 0) + '%' }"></i></div>
                {{ fmt(q[key]) }}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
export default {
  props: { stats: { type: Object, required: true } },
  data: () => ({ labels: ['低于 60 分', '60 – 69 分', '70 – 79 分', '80 – 89 分', '90 – 100 分'] }),
  computed: {
    metrics () {
      return [['平均分', this.stats.average], ['最高分', this.stats.highest],
        ['及格率（≥ 60%）', this.fmt(this.stats.pass_rate)], ['迟交人数', this.stats.late]]
    }
  },
  methods: {
    fmt (v) { return v == null ? '—' : v + '%' },
    percent (n) { return this.stats.graded ? this.fmt(Math.round(n * 1000 / this.stats.graded) / 10) : '0%' }
  }
}
</script>

<style lang="less" scoped>
.summary, .bands { background: white; border: 1px solid var(--line); border-radius: 10px; padding: 20px 24px; margin-bottom: 20px; }
.summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.summary strong { display: block; font-size: 26px; font-variant-numeric: tabular-nums; }
.band { display: grid; align-items: center; grid-template-columns: 88px 1fr 54px 58px; gap: 8px; margin-top: 14px; }
.band strong, .band .muted { text-align: right; }
.track { height: 9px; background: #eaf0f8; border-radius: 3px; overflow: hidden; }
.track i { display: block; height: 100%; background: #317d78; }
.rate { display: flex; align-items: center; gap: 9px; }
.rate .track { width: 65px; height: 6px; }
p { margin: 5px 0 14px; }
@media (max-width: 650px) {
  .summary { grid-template-columns: 1fr 1fr; }
  .bands { padding: 14px; }
}
</style>
