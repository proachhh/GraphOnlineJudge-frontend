<template>
  <label class="font-picker">
    字号
    <select :aria-label="label" :value="size" @change="$emit('change', Number($event.target.value))">
      <option v-for="n in 15" :key="n" :value="n + 11">{{ n + 11 }}px</option>
    </select>
  </label>
</template>

<script>
export default {
  props: { size: Number, label: String },
  emits: ['change']
}
</script>

<style scoped>
.font-picker { display: inline-flex; align-items: center; gap: 7px; line-height: 1.3; font-size: 14px; font-weight: 400; color: #475569; white-space: nowrap; }
.font-picker select { height: 32px; min-width: 76px; padding: 0 8px; border: 1px solid #d9dfe8; background: #fff; border-radius: 5px; color: #233956; font: 400 14px/1.3 system-ui,sans-serif; cursor: pointer; }
.font-picker select:hover, .font-picker select:focus-visible { border-color: #407be0; outline-color: #407be0; }
</style>
