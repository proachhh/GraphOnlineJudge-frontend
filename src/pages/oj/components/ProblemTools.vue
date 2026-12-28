<template>
  <div class="problem-tools">
    <FontSizeSelect :size="size" label="题面字号" @change="set" />
    <a v-if="problemId && $store.getters.isAdminRole" :href="editUrl" target="_blank" rel="noopener">编辑题目</a>
  </div>
</template>

<script>
import FontSizeSelect from './FontSizeSelect.vue'

export default {
  components: { FontSizeSelect },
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
      if (n >= 12 && n <= 26) this.$emit('update:size', n)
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
.problem-tools { display: flex; margin-left: auto; align-items: center; gap: 10px; flex-shrink: 0; }
.problem-tools a { border: 1px solid #e0e7ef; font: 500 13px/30px sans-serif; padding: 0 6px; cursor: pointer; background: white; color: #2758a1; border-radius: 5px; }
.problem-tools a:hover { background: #eff6ff; }
</style>
