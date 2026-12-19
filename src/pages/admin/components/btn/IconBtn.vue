<template>
  <div style="display: inline-block;">
    <el-tooltip class="item" effect="dark" :content="name" placement="top">
      <el-button plain :icon="mappedIcon" size="small" @click="$emit('click', $event)">
      </el-button>
    </el-tooltip>
  </div>
</template>

<script>
  // 旧 view-ui/ios 图标名 → elementIcons 插件全局注册的 el-icon-* 组件名
  const IOS_ICON_MAP = {
    'ios-create': 'el-icon-edit',
    'ios-trash': 'el-icon-delete',
    'ios-copy': 'el-icon-copy-document',
    'ios-download': 'el-icon-download',
    'ios-list': 'el-icon-list',
    'ios-information-circle': 'el-icon-info-filled',
    'ios-refresh': 'el-icon-refresh',
    'ios-search': 'el-icon-search',
    'ios-add': 'el-icon-plus',
    'ios-remove': 'el-icon-minus',
    'ios-eye': 'el-icon-view',
    'ios-settings': 'el-icon-setting'
  }

  export default {
    name: 'IconBtn',
    emits: ['click'],
    props: {
      name: {
        type: String,
        required: true
      },
      icon: {
        type: String,
        required: true
      }
    },
    computed: {
      mappedIcon () {
        if (IOS_ICON_MAP[this.icon]) return IOS_ICON_MAP[this.icon]
        // 兼容传入完整注册名或 fa 图标名
        if (this.icon.startsWith('el-icon-')) return this.icon
        return 'el-icon-more'
      }
    }
  }
</script>
