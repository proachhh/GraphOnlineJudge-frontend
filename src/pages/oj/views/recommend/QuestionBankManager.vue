<template>
  <div class="bank-manager">
    <div class="bank-toolbar">
      <h2 class="bank-title">试题库</h2>
      <div>
        <el-button size="small" type="success" plain icon="el-icon-magic-stick" @click="openAiDialog">AI 生成入库</el-button>
        <el-button size="small" type="primary" icon="el-icon-plus" @click="openEdit(null)">新建题目</el-button>
      </div>
    </div>
    <p class="bank-tip">
      班级考试与作业可在组卷时选择这里的题目。已发布的试卷保留原题与原答案。多选题和判断题仅用于班级考试与作业。
      在试题库里修改题目会同步到所有引用它的题集；在题集里修改来自试题库的题目，只影响该题集。
    </p>

    <div class="bank-filters">
      <el-select v-model="filters.question_type" size="small" clearable placeholder="全部题型" style="width:120px" @change="load">
        <el-option label="单选题" value="choice"></el-option>
        <el-option label="多选题" value="multiple_choice"></el-option>
        <el-option label="判断题" value="true_false"></el-option>
        <el-option label="填空题" value="fill_blank"></el-option>
        <el-option label="简答题" value="short_answer"></el-option>
      </el-select>
      <el-select v-model="filters.topic" size="small" clearable filterable placeholder="全部知识点" style="width:160px" @change="load">
        <el-option v-for="t in bankTopics" :key="t" :label="t" :value="t"></el-option>
      </el-select>
      <el-select v-model="filters.difficulty" size="small" clearable placeholder="全部难度" style="width:120px" @change="load">
        <el-option label="简单" value="Low"></el-option>
        <el-option label="中等" value="Mid"></el-option>
        <el-option label="困难" value="High"></el-option>
      </el-select>
      <el-input v-model="filters.keyword" size="small" clearable placeholder="搜索题干" style="width:240px"
                @keyup.enter="load" @clear="load"></el-input>
      <el-button size="small" type="primary" plain @click="load">搜索</el-button>
    </div>

    <el-table :data="list" v-loading="loading" style="width:100%">
      <el-table-column label="题型" width="80">
        <template #default="{row}">
          <el-tag size="mini" :type="typeTag(row.question_type)" effect="plain">{{ typeText(row.question_type) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="题干" min-width="260" show-overflow-tooltip>
        <template #default="{row}">{{ plainText(row.content) }}</template>
      </el-table-column>
      <el-table-column label="答案" width="170" show-overflow-tooltip>
        <template #default="{row}">{{ answerText(row) }}</template>
      </el-table-column>
      <el-table-column label="知识点" width="120" show-overflow-tooltip>
        <template #default="{row}">{{ row.topic || '-' }}</template>
      </el-table-column>
      <el-table-column label="难度" width="70">
        <template #default="{row}">{{ difficultyText(row.difficulty) }}</template>
      </el-table-column>
      <el-table-column label="默认分值" width="90" prop="default_score"></el-table-column>
      <el-table-column label="引用题集数" width="105" prop="ref_count"></el-table-column>
      <el-table-column label="操作" width="150">
        <template #default="{row}">
          <el-button size="mini" type="primary" plain :disabled="!row.can_edit" @click="openEdit(row)">编辑</el-button>
          <el-button size="mini" type="danger" plain :disabled="!row.can_edit" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 新建 / 编辑题目 -->
    <el-dialog v-model="editVisible" :title="editForm.id ? '编辑题目' : '新建题目'" width="760px" top="6vh"
               custom-class="dash-dialog" :close-on-click-modal="false">
      <el-form label-width="90px" size="small">
        <el-form-item label="题型">
          <el-select v-model="editForm.question_type" @change="resetAnswer" style="width:160px">
            <el-option label="单选题" value="choice"></el-option>
            <el-option label="多选题" value="multiple_choice" :disabled="editRefCount > 0"></el-option>
            <el-option label="判断题" value="true_false" :disabled="editRefCount > 0"></el-option>
            <el-option label="填空题" value="fill_blank"></el-option>
            <el-option label="简答题" value="short_answer"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="知识点">
          <el-select v-model="editForm.topic" filterable allow-create default-first-option clearable
                     placeholder="选择或输入知识点" style="width:100%">
            <el-option v-for="t in bankTopics" :key="t" :label="t" :value="t"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="难度">
          <el-select v-model="editForm.difficulty" style="width:160px">
            <el-option label="简单" value="Low"></el-option>
            <el-option label="中等" value="Mid"></el-option>
            <el-option label="困难" value="High"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="默认分值">
          <el-input-number v-model="editForm.default_score" :min="1" :max="100"></el-input-number>
          <span class="form-hint">组卷时可重新设置分值</span>
        </el-form-item>
        <el-form-item label="题目内容">
          <question-editor :question="editForm" rule-label="设置本题的判分规则"></question-editor>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- AI 生成题目并存入试题库 -->
    <el-dialog v-model="aiVisible" title="AI 生成题目并存入试题库" width="760px" top="6vh"
               custom-class="dash-dialog" :close-on-click-modal="false">
      <el-form label-width="90px" size="small">
        <el-form-item label="知识点">
          <el-select v-model="aiForm.topic" filterable allow-create default-first-option style="width:100%"
                     placeholder="选择或输入知识点"></el-select>
        </el-form-item>
        <el-form-item label="难度">
          <el-select v-model="aiForm.difficulty" style="width:160px">
            <el-option label="简单" value="Low"></el-option>
            <el-option label="中等" value="Mid"></el-option>
            <el-option label="困难" value="High"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="题型">
          <el-select v-model="aiForm.question_type" style="width:160px">
            <el-option label="选择题" value="choice"></el-option>
            <el-option label="填空题" value="fill_blank"></el-option>
            <el-option label="简答题" value="short_answer"></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="数量">
          <el-input-number v-model="aiForm.count" :min="1" :max="10"></el-input-number>
        </el-form-item>
      </el-form>
      <div v-if="aiQuestions.length" class="ai-preview">
        <div class="ai-q" v-for="(q, qi) in aiQuestions" :key="qi">
          <el-tag size="mini" :type="typeTag(q.question_type)" effect="plain">{{ typeText(q.question_type) }}</el-tag>
          <span class="ai-q-text">{{ q.content }}</span>
          <span class="ai-q-answer">答案：{{ answerText(q) }}</span>
        </div>
      </div>
      <div v-else-if="aiGenerated" class="ai-empty">AI 未生成有效题目，请调整条件后重试</div>
      <template #footer>
        <el-button @click="aiVisible = false">关闭</el-button>
        <el-button :loading="aiGenerating" @click="runAiGenerate">生成</el-button>
        <el-button type="primary" :loading="aiSaving" :disabled="!aiQuestions.length" @click="saveAiQuestions">存入试题库</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import api from '@oj/api'
import QuestionEditor from '@oj/components/QuestionEditor.vue'

export default {
  name: 'QuestionBankManager',
  components: {
    QuestionEditor
  },
  data () {
    return {
      loading: false,
      list: [],
      // 整个试题库里出现过的知识点，用作筛选和编辑时的选项
      bankTopics: [],
      filters: { question_type: '', topic: '', difficulty: '', keyword: '' },
      editVisible: false,
      saving: false,
      // 正在编辑的题目被多少个题集引用
      editRefCount: 0,
      editForm: this.emptyForm(),
      aiVisible: false,
      aiGenerating: false,
      aiSaving: false,
      aiGenerated: false,
      aiQuestions: [],
      aiForm: { topic: '', difficulty: 'Mid', question_type: 'choice', count: 5 }
    }
  },
  created () {
    this.load()
  },
  methods: {
    emptyForm () {
      return {
        id: null,
        question_type: 'choice',
        content: '',
        choices: [{ key: 'A', text: '' }, { key: 'B', text: '' }],
        correct_answer: '',
        grading_rule: { per_blank: true, ignore_case: false, space_mode: 'trim' },
        rule_override: false,
        explanation: '',
        default_score: 10,
        topic: '',
        difficulty: 'Mid'
      }
    },
    load () {
      this.loading = true
      const params = {}
      Object.keys(this.filters).forEach(k => {
        if (this.filters[k]) params[k] = this.filters[k]
      })
      api.getBankQuestions(params).then(res => {
        this.list = res.data.data || []
        this.bankTopics = res.data.topics || []
      }).catch(() => { this.$message.error('加载试题库失败') })
        .finally(() => { this.loading = false })
    },
    openEdit (row) {
      const form = this.emptyForm()
      if (row) {
        form.id = row.id
        form.question_type = row.question_type
        form.content = row.content
        form.choices = (row.choices || []).map(c => ({ key: c.key, text: c.text }))
        form.correct_answer = Array.isArray(row.correct_answer) ? row.correct_answer.join('\n') : (row.correct_answer || '')
        form.grading_rule = Object.assign(form.grading_rule, row.grading_rule || {})
        form.rule_override = Object.keys(row.grading_rule || {}).length > 0
        form.explanation = row.explanation || ''
        form.default_score = row.default_score
        form.topic = row.topic || ''
        form.difficulty = row.difficulty
      }
      this.editRefCount = row ? row.ref_count : 0
      this.editForm = form
      this.editVisible = true
    },
    editPayload () {
      const q = this.editForm
      const data = {
        question_type: q.question_type,
        content: q.content,
        explanation: q.explanation,
        default_score: q.default_score,
        topic: q.topic,
        difficulty: q.difficulty,
        grading_rule: q.question_type === 'fill_blank' && q.rule_override ? Object.assign({}, q.grading_rule) : {}
      }
      if (['choice', 'multiple_choice', 'true_false'].includes(q.question_type)) {
        data.choices = (q.choices || []).filter(c => c.text && c.text.trim()).map(c => ({ key: c.key, text: c.text }))
        data.correct_answer = q.correct_answer
      } else if (q.question_type === 'fill_blank') {
        data.correct_answer = String(q.correct_answer || '').split('\n').map(s => s.trim()).filter(Boolean)
      } else {
        data.correct_answer = q.correct_answer
      }
      return data
    },
    resetAnswer (type) {
      const q = this.editForm
      q.correct_answer = ''
      if (type === 'true_false') q.choices = [{ key: 'A', text: '正确' }, { key: 'B', text: '错误' }]
      else if (q.choices?.[0]?.text === '正确' && q.choices?.[1]?.text === '错误') q.choices = this.emptyForm().choices
    },
    saveEdit () {
      const q = this.editPayload()
      if (!q.content.trim()) return this.$message.warning('请填写题干')
      if (q.choices) {
        const keys = q.correct_answer.split(',').filter(Boolean)
        if (q.choices.length < 2 || keys.length < (q.question_type === 'multiple_choice' ? 2 : 1) ||
            keys.some(k => !q.choices.find(c => c.key === k))) {
          return this.$message.warning('请补全选项和正确答案，多选题至少选中两项')
        }
      }
      const request = () => {
        this.saving = true
        const req = this.editForm.id
          ? api.updateBankQuestion(this.editForm.id, this.editPayload())
          : api.createBankQuestion(this.editPayload())
        req.then(() => {
          this.$message.success('已保存')
          this.editVisible = false
          this.load()
        }).catch((err) => {
          const msg = (err && err.response && err.response.data && err.response.data.error) || '保存失败'
          this.$message.error(msg)
        }).finally(() => { this.saving = false })
      }
      if (this.editForm.id && this.editRefCount > 0) {
        this.$confirm(`该题被 ${this.editRefCount} 个题集引用，修改会同步到这些题集，确定保存吗？`, '提示', { type: 'warning' })
          .then(request)
          .catch(() => {})
      } else {
        request()
      }
    },
    remove (row) {
      const tip = row.ref_count > 0
        ? `该题被 ${row.ref_count} 个题集引用，删除后这些题集会保留各自的题目副本。确定删除吗？`
        : '确定删除这道题目吗？'
      this.$confirm(tip, '提示', { type: 'warning' }).then(() => {
        api.deleteBankQuestion(row.id).then(() => {
          this.$message.success('已删除')
          this.load()
        }).catch((err) => {
          const msg = (err && err.response && err.response.data && err.response.data.error) || '删除失败'
          this.$message.error(msg)
        })
      }).catch(() => {})
    },
    openAiDialog () {
      this.aiQuestions = []
      this.aiGenerated = false
      this.aiVisible = true
    },
    runAiGenerate () {
      if (!this.aiForm.topic || !this.aiForm.topic.trim()) {
        this.$message.warning('请选择或输入知识点')
        return
      }
      this.aiGenerating = true
      api.aiGenerateQuestions(this.aiForm).then(res => {
        const d = res.data.data || res.data
        this.aiQuestions = (d && d.questions) || []
        this.aiGenerated = true
      }).catch(() => { this.$message.error('AI 生成失败，请稍后重试') })
        .finally(() => { this.aiGenerating = false })
    },
    saveAiQuestions () {
      this.aiSaving = true
      api.bulkCreateBankQuestions(this.aiQuestions.map(q => Object.assign({}, q, {
        topic: this.aiForm.topic,
        difficulty: this.aiForm.difficulty
      }))).then(() => {
        this.$message.success(`已存入 ${this.aiQuestions.length} 道题`)
        this.aiVisible = false
        this.load()
      }).catch((err) => {
        const msg = (err && err.response && err.response.data && err.response.data.error) || '保存失败'
        this.$message.error(msg)
      }).finally(() => { this.aiSaving = false })
    },
    plainText (html) {
      return String(html || '').replace(/<[^>]+>/g, '')
    },
    answerText (q) {
      if (q.question_type === 'fill_blank') {
        const answers = Array.isArray(q.correct_answer) ? q.correct_answer : String(q.correct_answer || '').split('\n')
        return answers.filter(Boolean).map((a, i) => `第${i + 1}空: ${String(a).split('|').join(' / ')}`).join('；')
      }
      return q.correct_answer || '-'
    },
    typeText (t) {
      return { choice: '单选题', multiple_choice: '多选题', true_false: '判断题', fill_blank: '填空题', short_answer: '简答题' }[t] || t
    },
    typeTag (t) {
      return { choice: '', fill_blank: 'success', short_answer: 'info' }[t] || 'info'
    },
    difficultyText (d) {
      return { Low: '简单', Mid: '中等', High: '困难' }[d] || d
    }
  }
}
</script>

<style scoped>
.bank-manager { padding: 16px 20px; }
.bank-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.bank-title { margin: 0; font-size: 18px; color: #1e3a8a; }
.bank-tip {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.6;
  color: #606266;
}
.bank-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.form-hint { font-size: 12px; color: #909399; margin-left: 8px; }
.ai-preview {
  max-height: 360px;
  overflow: auto;
  margin-top: 10px;
}
.ai-q {
  padding: 8px 10px;
  border-bottom: 1px solid #ebeef5;
  font-size: 13px;
  line-height: 1.6;
}
.ai-q-text { margin: 0 8px; }
.ai-q-answer { color: #67c23a; }
.ai-empty { padding: 24px 0; text-align: center; color: #909399; font-size: 13px; }
</style>
