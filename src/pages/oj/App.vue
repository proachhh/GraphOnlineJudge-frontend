<template>
  <div :class="{ 'focus-page': canFoldNav, 'nav-folded': navFolded }">
    <NavBar v-if="!isStandalonePage" v-show="!navFolded"></NavBar>
    <GlobalSidebar v-if="!isStandalonePage"></GlobalSidebar>
    <div class="content-app" :class="{ 'home-page': isHomePage, 'chat-page': isChatPage, 'full-screen-page': isFullWidthPage, 'standalone-page': isStandalonePage }">
      <router-view :key="$route.name === 'exam-page' ? $route.path : undefined"></router-view>
    </div>
    <div class="global-footer" v-if="!isStandalonePage" :class="{ 'home-page': isHomePage, 'chat-page': isChatPage, 'problem-page': isProblemPage, 'hide-footer': isFullWidthPage }">
      <p v-html="website.website_footer"></p>
    </div>
    <BackTop v-if="$route.name !== 'exam-page'"></BackTop>
  </div>
</template>

<script>
  import { mapActions, mapState } from 'vuex'
  import NavBar from '@oj/components/NavBar.vue'
  import GlobalSidebar from '@oj/components/GlobalSidebar.vue'

  export default {
    name: 'app',
    components: {
      NavBar,
      GlobalSidebar
    },
    provide () {
      return {
        workspaceMenu: {
          isFolded: () => this.navFolded,
          toggle: this.toggleNav
        }
      }
    },
    data () {
      return {
        preferFolded: false,
        version: process.env.VERSION
      }
    },
    created () {
      try { this.preferFolded = localStorage.getItem('oj_nav_folded') === '1' } catch { /* 默认展开 */ }
      try {
        document.body.removeChild(document.getElementById('app-loader'))
      } catch (e) {
      }
    },
    mounted () {
      this.getWebsiteConfig()
      this.toggleHomeBackground()
    },
    beforeUnmount () {
    },
    methods: {
      ...mapActions(['getWebsiteConfig', 'changeDomTitle']),
      toggleNav () {
        this.preferFolded = !this.preferFolded
        try { localStorage.setItem('oj_nav_folded', this.preferFolded ? '1' : '0') } catch { /* 仅本次访问生效 */ }
      },
      toggleHomeBackground () {
        const homeBg = document.getElementById('home-bg')
        if (homeBg) {
          if (this.isHomePage) {
            homeBg.classList.remove('hide')
          } else {
            homeBg.classList.add('hide')
          }
        }
      }
    },
    computed: {
      ...mapState(['website', 'sidebarCollapsed']),
      canFoldNav () {
        return this.isProblemPage || ['immersion-practice', 'algorithm-viz'].includes(this.$route.name)
      },
      navFolded () { return this.canFoldNav && this.preferFolded },
      isHomePage () {
        return this.$route.path === '/' || this.$route.path === '/home' || this.$route.path === '/knowledge-universe'
      },
      isChatPage () {
        return this.$route.path === '/ai-chat-fullscreen'
      },
      isProblemPage () {
        return this.$route.name === 'problem-details' || this.$route.name === 'contest-problem-details'
      },
      isFullWidthPage () {
        return this.$route.name === 'immersion-practice' || this.$route.path === '/knowledge-universe'
      },
      isStandalonePage () {
        return this.$route.name === 'exam-page' ||
               this.$route.path === '/teacher' ||
               this.$route.path === '/teacher/' ||
               this.$route.path === '/login' ||
               this.$route.path === '/register'
      }
    },
    watch: {
      'website' () {
        this.changeDomTitle()
      },
      '$route' () {
        this.changeDomTitle()
        this.toggleHomeBackground()
      }
    }
  }
</script>

<style lang="less">

  * {
    -webkit-box-sizing: border-box;
    -moz-box-sizing: border-box;
    box-sizing: border-box;
  }

  a {
    text-decoration: none;
    background-color: transparent;
    &:active, &:hover {
      outline-width: 0;
    }
  }


.focus-page {
  --oj-nav-height: 56px;
  &.nav-folded { --oj-nav-height: 0px; }
  > .content-app { min-height: 0; }
}
.content-app {
  min-height: 100vh;
  margin-top: var(--oj-nav-height, 56px);
  padding: 0 2%;
}

.content-app.home-page {
  margin-top: 0;
  padding: 0;
}

.content-app.full-screen-page {
  margin-top: 0;
  padding: 0;
  min-height: auto;
  overflow: hidden;
}

.content-app.standalone-page {
  margin-top: 0;
  padding: 0;
}

.global-footer {
  position: relative;
  z-index: 1;
  padding: 10px 2% 10px;
  text-align: center;
  font-size: 13px;
  background: #f5f7fa;
  border-top: 1px solid #e8eaec;
  color: #515a6e;

  a { color: #2d8cf0; text-decoration: none; }

  &.home-page {
    background: rgba(0, 0, 0, 0.6);
    border-top: 1px solid rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.7);
    z-index: 1;

    a { color: rgba(255, 255, 255, 0.85); }
  }

  &.chat-page {
    display: none;
  }

  &.hide-footer {
    display: none;
  }

  &.problem-page {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 30;
    /* 与题目页布局预留的底部 30px 完全等高，避免露出的间隙透出 body 灰底 */
    height: 30px;
    padding: 0 2%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f5f7fa;
    border-top: none;
  }
}



</style>
