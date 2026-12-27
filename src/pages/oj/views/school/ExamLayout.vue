<template>
  <div class="exam-layout" :style="{gridTemplateColumns: layout.width + '% 10px minmax(0, 1fr)'}">
    <div v-for="side in ['left', 'right']" :key="side" class="pane" :class="side"
         :style="{gridTemplateRows: layout[side] + '% 10px minmax(0, 1fr)'}">
      <slot :name="side + 'Top'"></slot>
      <div class="grip horizontal" role="separator" tabindex="0" aria-orientation="horizontal"
           :aria-label="side === 'left' ? '调节题面和提交记录高度' : '调节编辑器和自测区高度'"
           :aria-valuenow="layout[side]" @pointerdown="start(side, $event)" @keydown="adjust(side, $event)"
           @dblclick="$emit('resize', side, defaults[side])"></div>
      <slot :name="side + 'Bottom'"></slot>
    </div>
    <div class="grip vertical" role="separator" aria-label="调节左右栏宽度" tabindex="0" aria-orientation="vertical"
         :aria-valuenow="layout.width" @pointerdown="start('width', $event)" @keydown="adjust('width', $event)"
         @dblclick="$emit('resize', 'width', defaults.width)"></div>
  </div>
</template>

<script>
export const defaults = { width: 46, left: 69, right: 69, font: 16, collapsed: false }

export default {
  name: 'ExamLayout',
  props: { layout: { type: Object, required: true } },
  emits: ['resize'],
  data () { return { defaults } },
  beforeUnmount () { this.stop?.() },
  methods: {
    adjust (key, e) {
      const delta = { ArrowLeft: -2, ArrowRight: 2, ArrowUp: -2, ArrowDown: 2 }[e.key]
      if (!delta) return
      e.preventDefault()
      this.$emit('resize', key, this.layout[key] + delta)
    },
    start (key, e) {
      if (e.button !== 0) return
      e.preventDefault()
      this.stop?.()
      const grip = e.currentTarget
      const rect = grip.parentElement.getBoundingClientRect()
      const move = ev => {
        const ratio = key === 'width' ? (ev.clientX - rect.left) / rect.width : (ev.clientY - rect.top) / rect.height
        this.$emit('resize', key, Math.round(100 * ratio))
      }
      this.stop = () => {
        grip.classList.remove('dragging')
        grip.removeEventListener('pointermove', move)
        grip.removeEventListener('lostpointercapture', this.stop)
        this.stop = null
      }
      grip.classList.add('dragging')
      grip.addEventListener('pointermove', move)
      grip.addEventListener('lostpointercapture', this.stop)
      grip.setPointerCapture(e.pointerId)
    }
  }
}
</script>

<style scoped lang="less">
.exam-layout { display: grid; grid-template-rows: minmax(0, 1fr); flex: 1; min-height: 0; }
.pane { display: grid; min-width: 0; min-height: 0; grid-template-columns: minmax(0, 1fr); }
.right { grid-area: 1 / 3; }
.grip {
  touch-action: none; display: grid; place-items: center; user-select: none;
  &::before { content: ''; background: #acbacb; border-radius: 3px; }
  &:hover, &:focus-visible, &.dragging { background: #cbdff8; &::before { background: #2455af; } }
}
.vertical { grid-area: 1 / 2; cursor: col-resize; &::before { width: 3px; height: 38px; } }
.horizontal { cursor: row-resize; &::before { height: 3px; width: 38px; } }
</style>
