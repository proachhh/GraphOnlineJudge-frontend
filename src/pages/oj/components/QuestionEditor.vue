<template>
  <div class="question-editor">
    <!-- 代码题：关联题库中的编程题，由判题机判分 -->
    <div v-if="q.question_type === 'code'" class="qe-problem">
      <el-select v-model="q.problem_id" filterable remote clearable size="small" style="width:100%"
                 :remote-method="searchProblems" :loading="problemSearching"
                 placeholder="输入题号或标题，搜索要关联的题目">
        <el-option v-for="p in problemOptions" :key="p.id" :value="p.id" :label="problemLabel(p)"></el-option>
      </el-select>
      <div class="form-hint">代码题由判题机判分，学生提交的代码会作为该题的一次正式提交。</div>
    </div>

    <el-input v-model="q.content" type="textarea" :rows="2" size="small" class="qe-input"
              :placeholder="q.question_type === 'code' ? '作答说明（可选）' : '题干内容'"></el-input>

    <!-- 选择题选项 -->
    <div v-if="['choice', 'multiple_choice', 'true_false'].includes(q.question_type)" class="qe-choices">
      <div class="qe-choice" v-for="(c, ci) in q.choices" :key="ci">
        <label v-if="q.question_type === 'multiple_choice'"><input type="checkbox" v-model="multipleKeys" :value="c.key" /> {{ c.key }}</label>
        <el-radio v-else v-model="q.correct_answer" :label="c.key">{{ c.key }}</el-radio>
        <el-input :readonly="q.question_type === 'true_false'" v-model="c.text" placeholder="选项内容" size="mini" style="flex:1"></el-input>
        <el-button v-if="q.question_type !== 'true_false'" size="mini" type="danger" plain icon="el-icon-close" circle @click="removeChoice(ci)"></el-button>
      </div>
      <el-button v-if="q.question_type !== 'true_false'" :disabled="q.choices.length >= 26" size="mini" type="primary" plain icon="el-icon-plus" @click="addChoice">添加选项</el-button>
    </div>

    <!-- 填空题答案与判分规则 -->
    <div v-if="q.question_type === 'fill_blank'" class="qe-fill">
      <el-input v-model="q.correct_answer" type="textarea" :rows="3" size="small" class="qe-input"
                placeholder="每个空一行答案；一个空有多个可选答案时用 | 分隔，例如 array|数组"></el-input>
      <div class="form-hint">
        题干中用 ___（三个下划线）表示空；当前题干 {{ blankCount }} 个空，已填 {{ blankAnswerCount }} 个答案
        <span v-if="blankCount !== blankAnswerCount" class="qe-warn">（数量需一致）</span>
      </div>
      <div class="fb-rule">
        <el-checkbox v-model="q.rule_override">{{ ruleLabel }}</el-checkbox>
        <template v-if="q.rule_override">
          <el-checkbox v-model="q.grading_rule.per_blank">按空给分</el-checkbox>
          <el-checkbox v-model="q.grading_rule.ignore_case">忽略大小写</el-checkbox>
          <el-select v-model="q.grading_rule.space_mode" size="mini" style="width:140px">
            <el-option label="忽略首尾空格" value="trim"></el-option>
            <el-option label="忽略所有空格" value="ignore"></el-option>
            <el-option label="严格比对空格" value="strict"></el-option>
          </el-select>
        </template>
      </div>
    </div>

    <!-- 参考答案 (简答题) -->
    <el-input v-if="q.question_type === 'short_answer'" v-model="q.correct_answer" type="textarea" :rows="2"
              placeholder="参考答案" size="small" class="qe-input"></el-input>

    <el-input v-if="q.question_type !== 'code'" v-model="q.explanation" type="textarea" :rows="2"
              placeholder="解析 (可选)" size="small" class="qe-input"></el-input>
  </div>
</template>

<script>
import api from '@oj/api'

// 题目的内容编辑区（题干、选项、答案、解析），题集编辑器和试题库共用。
// 题目对象由父组件传入并在原地修改。
export default {
  name: 'QuestionEditor',
  props: {
    question: { type: Object, required: true },
    // 填空题判分规则开关的说明文字：题集里是"单独设置"，试题库里是"设置判分规则"
    ruleLabel: { type: String, default: '单独设置本题判分规则' }
  },
  data () {
    return {
      problemOptions: [],
      problemSearching: false
    }
  },
  computed: {
    multipleKeys: {
      get () { return String(this.q.correct_answer || '').split(',').filter(Boolean) },
      set (keys) { this.q.correct_answer = keys.join(',') }
    },
    q () {
      return this.question
    },
    blankCount () {
      const m = String(this.q.content || '').match(/_{3,}/g)
      return m ? m.length : 0
    },
    blankAnswerCount () {
      return String(this.q.correct_answer || '').split('\n').map(s => s.trim()).filter(Boolean).length
    }
  },
  watch: {
    // 切换题型时补齐该题型需要的字段
    'q.question_type' () {
      this.ensureTypeFields()
    }
  },
  created () {
    this.ensureTypeFields()
    // 编辑已有的代码题时，让下拉框能显示当前关联的题目
    if (this.q.problem && !this.problemOptions.some(p => p.id === this.q.problem_id)) {
      this.problemOptions.push(this.q.problem)
    }
  },
  methods: {
    ensureTypeFields () {
      const q = this.q
      if (['choice', 'multiple_choice', 'true_false'].includes(q.question_type)) {
        if (!q.choices || !q.choices.length) {
          q.choices = [{ key: 'A', text: '' }, { key: 'B', text: '' }]
          q.correct_answer = ''
        }
      }
      if (q.question_type === 'fill_blank' && Array.isArray(q.correct_answer)) {
        // 试题库返回的填空题答案是数组，编辑时转成每行一个空
        q.correct_answer = q.correct_answer.join('\n')
      }
      if (q.question_type !== 'code') {
        q.problem_id = null
      }
    },
    addChoice () {
      const choices = this.q.choices
      choices.push({ key: String.fromCharCode(65 + choices.length), text: '' })
    },
    removeChoice (index) {
      const choices = this.q.choices
      const selected = choices.filter(c => this.multipleKeys.includes(c.key))
      choices.splice(index, 1)
      choices.forEach((c, i) => { c.key = String.fromCharCode(65 + i) })
      this.multipleKeys = choices.filter(c => selected.includes(c)).map(c => c.key)
    },
    problemLabel (p) {
      const type = { function: '函数题', fill_blank: '编程填空题' }[p.problem_type] || '编程题'
      return `#${p._id} ${p.title}（${type}，${(p.languages || []).join(' / ')}）`
    },
    searchProblems (keyword) {
      if (!keyword) {
        return
      }
      this.problemSearching = true
      api.teacherProblemLookup(keyword).then(res => {
        const list = res.data.data || []
        // 保留当前已选题目，避免搜索结果里没有它时下拉框只显示数字
        const selected = this.problemOptions.filter(p => p.id === this.q.problem_id)
        this.problemOptions = selected.concat(list.filter(p => p.id !== this.q.problem_id))
      }).finally(() => { this.problemSearching = false })
    }
  }
}
</script>

<style scoped>
.question-editor { margin-bottom: 4px; }
.qe-problem { margin-bottom: 8px; }
.qe-problem .form-hint { margin: 4px 0 0; }
.qe-input { margin-bottom: 8px; }
.qe-choices { margin-bottom: 8px; }
.qe-choice {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.qe-choice :deep(.el-radio) { margin-right: 0; }
.form-hint { font-size: 12px; color: #909399; margin-left: 8px; }
.fb-rule {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 14px;
}
.qe-warn { color: #e6a23c; }
</style>
