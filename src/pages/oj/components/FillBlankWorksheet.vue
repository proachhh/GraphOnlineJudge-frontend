<template>
  <div class="fill-blank-worksheet">
    <div class="fbw-head">
      <span>{{ tip }}</span>
      <Button v-if="!disabled" size="small" @click="reset">清空空位</Button>
    </div>
    <div class="fbw-code">
      <div class="fbw-line" v-for="(line, li) in lines" :key="li">
        <span class="fbw-ln">{{ li + 1 }}</span>
        <span class="fbw-src">
          <template v-for="(seg, si) in line" :key="si">
            <span v-if="seg.text !== undefined" class="fbw-text">{{ seg.text }}</span>
            <el-input v-else :model-value="blanks[seg.index]" class="fbw-input" size="small"
                      :placeholder="'第 ' + (seg.index + 1) + ' 空'" :disabled="disabled"
                      @update:model-value="setBlank(seg.index, $event)"></el-input>
          </template>
        </span>
      </div>
    </div>
  </div>
</template>

<script>
// 编程填空题的作答区：把带空位（___）的代码模板按行显示，空位处渲染成输入框。
// 模板代码与学生输入都按纯文本渲染，不使用 v-html。
export default {
  name: 'FillBlankWorksheet',
  props: {
    // 带空位的代码模板
    template: { type: String, default: '' },
    // 每个空的内容，按空的先后顺序排列
    blanks: { type: Array, default: () => [] },
    disabled: { type: Boolean, default: false },
    tip: { type: String, default: '编程填空题：在空位中填写代码，提交后由判题机判分' }
  },
  emits: ['update:blanks'],
  computed: {
    // 按行切开，每行是一串片段：{text} 是固定的代码，{index} 是第几个空
    lines () {
      let index = 0
      return String(this.template || '').split('\n').map(line => {
        const segs = []
        const parts = line.split(/_{3,}/)
        parts.forEach((part, i) => {
          if (part) segs.push({ text: part })
          if (i < parts.length - 1) segs.push({ index: index++ })
        })
        return segs
      })
    }
  },
  methods: {
    setBlank (index, value) {
      const next = this.blanks.slice()
      next[index] = value
      this.$emit('update:blanks', next)
    },
    reset () {
      this.$emit('update:blanks', this.blanks.map(() => ''))
    }
  }
}
</script>

<style lang="less" scoped>
.fill-blank-worksheet {
  border: 1px solid #dcdee2;
  border-radius: 4px;
  overflow: hidden;
}
.fbw-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: #f8f8f9;
  font-size: 13px;
  color: #515a6e;
}
.fbw-code {
  max-height: 520px;
  overflow: auto;
  background: #fdfdfd;
  padding: 8px 0;
}
.fbw-line {
  display: flex;
  align-items: center;
  min-height: 30px;
  line-height: 22px;
  font-family: Consolas, Monaco, 'Courier New', monospace;
  font-size: 13px;
  white-space: pre;
}
.fbw-ln {
  flex: none;
  width: 44px;
  text-align: right;
  padding-right: 12px;
  color: #b5b5b5;
  user-select: none;
}
.fbw-src {
  white-space: pre-wrap;
  word-break: break-all;
  padding-right: 12px;
}
.fbw-input {
  width: 180px;
  margin: 2px 4px;
  display: inline-flex;
  font-family: inherit;
}
</style>
