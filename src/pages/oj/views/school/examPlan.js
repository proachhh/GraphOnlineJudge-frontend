export const phases = {
  draft: '草稿', published: '已发布 · 未开始', running: '进行中', ended: '已结束 · 待公布',
  grading: '阅卷中', scored: '成绩已公布', archived: '已归档'
}

export const difficulties = { Low: '简单', Mid: '中等', High: '困难' }

export function paperItems (form, paper) {
  return form.problems.filter(item => item.paper_index === (form.paper_count === 1 ? 0 : paper))
}

export function totalScore (items) {
  return items.reduce((total, item) => total + (Number(item.score) || 0), 0)
}

export const types = {
  oj: { traditional: '编程题', function: '函数题', fill_blank: '编程填空题' },
  bank: { choice: '单选题', multiple_choice: '多选题', true_false: '判断题', fill_blank: '填空题', short_answer: '简答题' }
}

export function typeName (q) {
  return types[q?.bank_question ? 'bank' : 'oj'][q?.problem_type] || '编程题'
}
