<template>
  <aside class="problem-navigator" :class="{ compact }" :aria-label="heading">
    <header>
      <template v-if="!compact">
        <strong>{{ heading }}</strong>
        <span class="count">{{ problems.length }}</span>
      </template>
      <button type="button" class="fold" :aria-expanded="!compact" :title="toggleLabel"
              :aria-label="toggleLabel" @click="toggle">
        <Icon :type="compact ? 'ios-arrow-forward' : 'ios-arrow-back'" size="17" />
      </button>
    </header>
    <div class="items" ref="items">
      <button v-for="row in rows" :key="row.id" type="button" class="item"
              :class="row.state" :aria-current="row.active ? 'step' : undefined"
              :title="row.label" :aria-label="row.label" @click="$emit('select', row.index)">
        <span class="number">{{ row.number }}</span>
        <span v-if="!compact" class="name">{{ row.title }}</span>
        <span class="mark" v-if="row.mark" aria-hidden="true">{{ row.mark }}</span>
      </button>
    </div>
    <footer><slot :compact="compact" /></footer>
  </aside>
</template>

<script>
import { verdictState } from './problemVerdict.js'

export default {
  props: {
    heading: String,
    problems: { type: Array, required: true },
    activeIndex: Number,
    numbered: Boolean,
    showResults: Boolean,
    verdicts: Object
  },
  emits: ['select'],
  data () {
    let compact = false
    try { compact = localStorage.getItem('oj_problem_list_compact') === '1' } catch { /* 使用展开布局 */ }
    return { compact }
  },
  computed: {
    toggleLabel () { return this.compact ? '展开题目列表' : '收起题目列表' },
    rows () {
      return this.problems.map((problem, index) => {
        const number = this.numbered ? index + 1 : problem._id
        const title = (problem.title || '').replace(/^「[^」]*」\s*/, '')
        const status = this.verdicts?.[problem.id] ?? problem.my_status
        const { state, mark, text } = verdictState(status, this.showResults)
        const label = [number, title, text, problem.reason].filter(Boolean).join(' · ')
        return { index, number, title, label, state, mark, id: problem.id ?? number, active: index === this.activeIndex }
      })
    }
  },
  mounted () { this.revealActive() },
  watch: { activeIndex: 'revealActive' },
  methods: {
    toggle () {
      this.compact = !this.compact
      try { localStorage.setItem('oj_problem_list_compact', this.compact ? '1' : '0') } catch { /* 保留本页状态 */ }
      this.revealActive()
    },
    revealActive () {
      this.$nextTick(() => {
        this.$refs.items?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
      })
    }
  }
}
</script>

<style lang="less" scoped>
.problem-navigator {
  position: fixed;
  left: 0;
  top: var(--oj-nav-height, 56px);
  bottom: 0;
  z-index: 99;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
  border-right: 1px solid #dee5ef;
  button { color: inherit; cursor: pointer; border: 0; background: transparent; font: inherit; }
  button:focus-visible { outline: 2px solid #245ac7; outline-offset: -2px; }
  header { display: flex; align-items: center; gap: 8px; padding: 0 10px 0 14px; height: 48px; flex: none; color: #1e3a8a; border-bottom: 1px solid #e8edf5; font-size: 14px; }
  .count { background: #eff3f8; border-radius: 12px; font-size: 12px; padding: 2px 8px; color: #546984; }
  .fold { display: grid; place-items: center; margin-left: auto; width: 30px; height: 30px; border-radius: 6px; background: #f3f6fb; }
  .fold:hover { background: #e1eaff; }
  .items { flex: 1; min-height: 0; overflow-y: auto; padding: 5px 0; scrollbar-width: thin; }
  .item {
    display: flex; align-items: center; gap: 7px; width: 100%; min-height: 37px;
    padding: 5px 9px; font-size: 13px; color: #334155; text-align: left;
    border-left: 3px solid transparent;
    &:hover { background: #f2f6fc; }
    &[aria-current] { color: #163f9c; border-left-color: #255ac6; background: #eaf1ff; font-weight: 600; }
    .name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .number {
      font-variant-numeric: tabular-nums; font-size: 12px; font-weight: 600;
      min-width: 35px; max-width: 50%; text-align: center; border-radius: 5px;
      line-height: 1.45; padding: 3px 4px; overflow-wrap: anywhere; flex: none;
      color: #546984; background: #f1f4f8;
    }
    &[aria-current] .number { color: #1641a4; background: #d9e6ff; }
    .mark { margin-left: auto; font-weight: 700; }
    &.accepted { .number { background: #dcf7e8; color: #087040; } .mark { color: #087040; } }
    &.failed { .number { background: #ffe4e5; color: #b42324; } .mark { color: #b42324; } }
  }
  footer { flex: none; border-top: 1px solid #e8edf5; padding: 10px; font-size: 13px; }
  &.compact {
    header { padding: 0; justify-content: center; }
    .fold { margin: 0; }
    .item { padding: 5px 4px; justify-content: center; }
    .number { max-width: 100%; min-width: min(42px, 100%); }
    .mark { display: none; }
    footer { padding: 8px 4px; }
  }
}
</style>

<style>
/* 同一宽度用于侧栏和相邻答题区，收起后释放整个题名列。 */
.problem-page-root > .problem-navigator,
.problem-page-root > .problem-navigator + .flex-container { --list-width: 220px; }
.problem-page-root > .problem-navigator.compact,
.problem-page-root > .problem-navigator.compact + .flex-container { --list-width: 72px; }
.problem-page-root > .problem-navigator { width: var(--list-width); }
.problem-page-root > .problem-navigator + .flex-container.full-width-layout { left: var(--list-width); width: auto; }
</style>
