<template>
  <div class="problem-tools">
    <button type="button" aria-label="缩小题面字号" :disabled="size <= 12" @click="set(size - 2)">A−</button>
    <button type="button" title="恢复默认字号" @click="set(16)">{{ size }}px</button>
    <button type="button" aria-label="放大题面字号" :disabled="size >= 26" @click="set(size + 2)">A+</button>
    <a v-if="problemId && $store.getters.isAdminRole" :href="editUrl" target="_blank" rel="noopener">编辑题目</a>
  </div>
</template>

<script>
export default {
  props: { size: Number, problemId: [String, Number], contestId: [String, Number] },
  emits: ['update:size'],
  computed: {
    editUrl () {
      return this.contestId ? '/admin/contest/' + this.contestId + '/problem/' + this.problemId + '/edit'
        : '/admin/problem/edit/' + this.problemId
    }
  },
  mounted () {
    try {
      const n = Number(localStorage.getItem('oj_statement_size'))
      if (n >= 12 && n <= 26 && n % 2 === 0) this.$emit('update:size', n)
    } catch { /* 保留默认字号 */ }
  },
  methods: {
    set (n) {
      this.$emit('update:size', n)
      try { localStorage.setItem('oj_statement_size', String(n)) } catch { /* 仅本页生效 */ }
    }
  }
}
</script>

<style scoped>
.problem-tools { display: flex; margin-left: auto; align-items: center; gap: 3px; flex-shrink: 0; }
.problem-tools button, .problem-tools a { border: 1px solid #e0e7ef; font: 500 13px/24px sans-serif; padding: 0 6px; cursor: pointer; background: white; color: #2758a1; border-radius: 5px; }
.problem-tools button:disabled { opacity: .45; }
</style>
