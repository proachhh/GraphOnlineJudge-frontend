<template>
  <el-dialog v-model="dialogVisible" title="从试题库挑选题目" width="880px" top="6vh" custom-class="dash-dialog">
    <div class="picker-filters">
      <el-select v-model="filters.question_type" size="small" clearable placeholder="全部题型" style="width:120px" @change="load">
        <el-option label="选择题" value="choice"></el-option>
        <el-option label="填空题" value="fill_blank"></el-option>
        <el-option label="简答题" value="short_answer"></el-option>
      </el-select>
      <el-select v-model="filters.topic" size="small" clearable filterable placeholder="全部知识点" style="width:150px" @change="load">
        <el-option v-for="t in topics" :key="t" :label="t" :value="t"></el-option>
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
    <el-table :data="list" v-loading="loading" height="400" row-key="id" @selection-change="onSelectionChange">
      <el-table-column type="selection" width="45"></el-table-column>
      <el-table-column label="题型" width="80">
        <template #default="{row}">
          <el-tag size="mini" :type="typeTag(row.question_type)" effect="plain">{{ typeText(row.question_type) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="题干" min-width="300" show-overflow-tooltip prop="content"></el-table-column>
      <el-table-column label="知识点" width="120" show-overflow-tooltip>
        <template #default="{row}">{{ row.topic || '-' }}</template>
      </el-table-column>
      <el-table-column label="难度" width="70">
        <template #default="{row}">{{ difficultyText(row.difficulty) }}</template>
      </el-table-column>
      <el-table-column label="默认分值" width="90" prop="default_score"></el-table-column>
      <el-table-column label="已被引用" width="90" prop="ref_count"></el-table-column>
    </el-table>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :disabled="!selected.length" @click="confirm">添加 {{ selected.length }} 道题</el-button>
    </template>
  </el-dialog>
</template>

<script>
import api from '@oj/api'

// 从试题库挑选题目加入题集的弹窗
export default {
  name: 'QuestionPicker',
  props: {
    visible: { type: Boolean, default: false }
  },
  emits: ['close', 'select'],
  data () {
    return {
      loading: false,
      list: [],
      topics: [],
      selected: [],
      filters: { question_type: '', topic: '', difficulty: '', keyword: '' }
    }
  },
  computed: {
    dialogVisible: {
      get () {
        return this.visible
      },
      set (value) {
        if (!value) {
          this.$emit('close')
        }
      }
    }
  },
  watch: {
    // 每次打开都重新加载，避免看到过期数据
    visible (value) {
      if (value) {
        this.selected = []
        this.load()
      }
    }
  },
  methods: {
    load () {
      this.loading = true
      const params = {}
      Object.keys(this.filters).forEach(k => {
        if (this.filters[k]) params[k] = this.filters[k]
      })
      api.getBankQuestions(params).then(res => {
        this.list = (res.data.data || []).filter(q => !['multiple_choice', 'true_false'].includes(q.question_type))
        this.topics = res.data.topics || []
      }).catch(() => { this.$message.error('加载试题库失败') })
        .finally(() => { this.loading = false })
    },
    onSelectionChange (rows) {
      this.selected = rows
    },
    confirm () {
      this.$emit('select', this.selected)
      this.$emit('close')
    },
    typeText (t) {
      return { choice: '选择题', fill_blank: '填空题', short_answer: '简答题' }[t] || t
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
.picker-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
</style>
