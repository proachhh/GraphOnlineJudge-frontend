<template>
  <div class="workspace-actions">
    <el-button icon="el-icon-arrow-left" size="small" plain @click="$router.back()">返回</el-button>
    <el-button class="nav-fold-button" size="small" plain :aria-expanded="!folded"
               aria-controls="header" @click="workspaceMenu.toggle()">
      <Icon :type="folded ? 'ios-arrow-down' : 'ios-arrow-up'" size="15" />
      {{ folded ? '展开菜单' : '收起菜单' }}
    </el-button>
  </div>
</template>

<script>
export default {
  name: 'WorkspaceActions',
  inject: ['workspaceMenu'],
  computed: {
    folded () { return this.workspaceMenu.isFolded() }
  }
}
</script>

<style scoped>
.workspace-actions {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 8px;
  white-space: nowrap;
}
.workspace-actions .nav-fold-button { margin-left: 0; }
</style>
