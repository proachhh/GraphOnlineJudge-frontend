<template>
  <el-dialog :model-value="true" :title="group ? '编辑班级' : '创建班级'" width="min(460px, 92vw)"
             append-to-body :close-on-click-modal="false" :before-close="close">
    <form class="group-form" @submit.prevent="save">
      <label>班级名称
        <el-input v-model="form.name" maxlength="64" placeholder="例如：数据结构 2 班" />
      </label>
      <label>学期
        <el-select v-model="form.semester" clearable filterable allow-create default-first-option
                   placeholder="选择或输入学期（选填）" style="width: 100%">
          <el-option v-for="semester in semesters" :key="semester" :label="semester" :value="semester" />
        </el-select>
      </label>
      <label>班级简介
        <el-input v-model="form.description" type="textarea" :rows="3" placeholder="课程安排或入班说明（选填）" />
      </label>
      <fieldset>
        <legend>入班方式</legend>
        <label><input type="radio" v-model="form.join_method" value="code"> 凭邀请码直接加入</label>
        <label><input type="radio" v-model="form.join_method" value="approval"> 提交邀请码后需审核</label>
      </fieldset>
      <div class="buttons">
        <el-button :disabled="saving" @click="close">取消</el-button>
        <button class="class-submit" type="submit" :disabled="saving || !form.name.trim()">
          {{ group ? '保存修改' : '创建班级' }}
        </button>
      </div>
    </form>
  </el-dialog>
</template>

<script>
import api from '@oj/api'

export default {
  name: 'ClassForm',
  props: { group: { type: Object, default: null } },
  emits: ['close', 'saved'],
  data () {
    const group = this.group || {}
    return {
      saving: false,
      form: {
        name: group.name || '',
        semester: group.semester || '',
        description: group.description || '',
        join_method: group.join_method || 'code'
      }
    }
  },
  computed: {
    semesters () {
      const year = new Date().getFullYear()
      const result = []
      for (let base = year + 1; base >= year - 2; base--) {
        result.push(`${base}-${base + 1}-2`, `${base}-${base + 1}-1`)
      }
      return result
    }
  },
  methods: {
    close () {
      if (!this.saving) this.$emit('close')
    },
    async save () {
      if (this.saving || !this.form.name.trim()) return
      this.saving = true
      try {
        const form = { ...this.form, name: this.form.name.trim(), semester: this.form.semester || '' }
        const res = this.group ? await api.editClass({ id: this.group.id, ...form }) : await api.createClass(form)
        this.$Message.success(this.group ? '班级信息已更新' : '班级创建成功')
        this.$emit('saved', res.data.data)
      } catch {
        // 请求层提示错误，保留表单供重试。
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style scoped>
.group-form { display: grid; gap: 16px; color: #334155; }
.group-form > label { display: grid; gap: 6px; }
fieldset { border: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 18px; }
legend { margin-bottom: 6px; }
fieldset label { cursor: pointer; }
.buttons { display: flex; justify-content: flex-end; gap: 10px; padding-top: 6px; }
</style>
