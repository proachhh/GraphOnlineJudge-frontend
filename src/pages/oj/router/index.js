import { createRouter, createWebHistory } from 'vue-router'
import { LoadingBar, Message } from 'view-ui-plus'
import routes from './routes'
import storage from '@/utils/storage'
import {STORAGE_KEY} from '@/utils/constants'
import {types, default as store, setAppRouter} from '../../../store'

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior (to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return {left: 0, top: 0}
    }
  },
  routes
})

// 全局身份确认
router.beforeEach(async (to, from, next) => {
  LoadingBar.start()
  if (to.matched.some(record => record.meta.requiresAuth)) {
    if (!storage.get(STORAGE_KEY.AUTHED)) {
      Message.error('Please login first')
      store.commit(types.CHANGE_MODAL_STATUS, {mode: 'login', visible: true})
      next({
        name: 'home'
      })
    } else {
      // 工作台是独立页面，没有导航栏代为获取用户信息。直接刷新班级页也要先确认角色。
      if (to.meta.school || to.name === 'teacher-dashboard' || to.name === 'immersion-practice') {
        if (!store.getters.isAuthenticated) {
          try {
            await store.dispatch('getProfile')
          } catch {
            return next({ name: 'home' })
          }
        }
        if (!store.getters.isAuthenticated) return next({ name: 'login' })
        if (to.meta.school && !store.getters.schoolEnabled) {
          Message.info('班级与考试暂未开放')
          return next({ name: 'home' })
        }
        if (to.name === 'exam-create' && !store.getters.isTeacher && !store.getters.isAdminRole) {
          return next({ name: 'class-list' })
        }
      }
      next()
    }
  } else {
    next()
  }
})

router.afterEach((to, from, next) => {
  LoadingBar.finish()
})

router.onError(() => {
  LoadingBar.error()
  Message.error('页面加载失败，请检查网络或刷新页面后重试')
})

// 注入 router 实例供 store.changeDomTitle 使用（替代已废弃的 vuex-router-sync）
setAppRouter(router)

export default router
