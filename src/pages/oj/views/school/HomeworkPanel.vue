<template>
  <section class="homework-panel">
    <div class="toolbar">
      <div class="actions">
        <input v-model.trim="query" type="search" aria-label="搜索学生" placeholder="姓名、学号或用户名" />
        <label><input v-model="unfinished" type="checkbox" /> 仅看本页有未完成作业的学生</label>
      </div>
      <div class="actions">
        <button class="text-action" :disabled="loading" @click="load(page)">刷新</button>
        <button class="class-submit" @click="$emit('create')">布置作业</button>
      </div>
    </div>
    <div v-if="loading || !data" class="empty">{{ loading ? '正在读取作业记录…' : '无法获取作业记录，请刷新重试。' }}</div>
    <div v-else-if="!data.total" class="empty">本班还没有已发布的作业。作业草稿可在「考试与作业」中继续编辑。</div>
    <template v-else>
      <p class="muted">进度按已作答题数统计，全部作答记为完成。截止且阅卷完成后显示得分率。横线表示未分配，点击作业名称查看详情。</p>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>学生 / 学号<small>当前 {{ students.length }} 人</small></th>
            <th v-for="t in data.tasks" :key="t.id">
              <span v-if="t.phase === 'published'">{{ t.title }}</span>
              <button v-else class="text-action" @click="$emit('score', t)">{{ t.title }}</button>
              <small>{{ phases[t.phase] }}<br />截止 {{ t.deadline.slice(0, 16) }}</small>
              <div class="line">完成 {{ t.done }} / {{ t.count }}</div>
              <small>已作答 {{ t.started }} 人 · 迟交 {{ t.late }} 人</small>
            </th>
          </tr></thead>
          <tbody>
            <tr v-for="s in students" :key="s.user_id">
              <td>{{ s.real_name || s.username }}<small>{{ s.student_id || s.username }}</small></td>
              <td v-for="t in data.tasks" :key="t.id">
                <template v-if="s.tasks[t.id]">
                  <span v-if="s.tasks[t.id].total" class="badge" :class="s.tasks[t.id].answered === s.tasks[t.id].total ? 'running' : 'pending'">
                    {{ s.tasks[t.id].answered }} / {{ s.tasks[t.id].total }}
                  </span>
                  <span v-if="s.tasks[t.id].late" class="late">迟交</span>
                  <small v-if="s.tasks[t.id].rate != null && s.tasks[t.id].answered">得分率 {{ s.tasks[t.id].rate }}%</small>
                  <small v-else-if="!s.tasks[t.id].answered">{{ t.phase === 'published' ? '未开始' : '未作答' }}</small>
                </template>
                <span v-else class="muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="!students.length" class="empty">暂无符合条件的学生</div>
      <div class="toolbar pages">
        <span class="muted">共 {{ data.total }} 份作业 · 第 {{ page }} / {{ Math.ceil(data.total / 8) }} 页</span>
        <div class="actions">
          <button class="text-action" :disabled="page <= 1" @click="load(page - 1)">上一页</button>
          <button class="text-action" :disabled="page * 8 >= data.total" @click="load(page + 1)">下一页</button>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import api from '@oj/api'
import { phases } from './examPlan'

const props = defineProps({ classId: [Number, String] })
defineEmits(['score', 'create'])
const query = ref('')
const unfinished = ref(false)
const data = ref(null)
const loading = ref(true)
const page = ref(1)
const students = computed(() => (data.value?.students || []).filter(s =>
  (!unfinished.value || data.value.tasks.some(t => t.phase !== 'published' && s.tasks[t.id] &&
    (!s.tasks[t.id].total || s.tasks[t.id].answered < s.tasks[t.id].total))) &&
  [s.student_id, s.real_name, s.username].some(v => v?.toLowerCase().includes(query.value.toLowerCase()))))
onMounted(() => load(1))
async function load (n) {
  loading.value = true
  try {
    data.value = (await api.classHomework(props.classId, n)).data.data
    page.value = n
  } catch { data.value = null } finally { loading.value = false }
}
</script>

<style scoped>
.homework-panel p, .pages { margin: 15px 0; }
.homework-panel input[type=search] { width: min(240px, 100%); border: 1px solid #cad7e7; border-radius: 5px; padding: 7px 10px; }
.homework-panel :is(td, th) { min-width: 180px; vertical-align: top; }
.homework-panel :is(td, th):first-child { position: sticky; left: 0; z-index: 1; min-width: 126px; box-shadow: 1px 0 var(--line); }
.homework-panel td:first-child { background: white; }
.homework-panel th button { text-align: left; overflow-wrap: anywhere; }
.homework-panel small { display: block; color: var(--muted); margin-top: 4px; }
.line { margin-top: 8px; font-weight: 600; color: var(--ink); }
.late { margin-left: 6px; color: #ab5018; }
</style>
