<template>
  <a-config-provider :locale="zhCN" :theme="themeConfig">
    <div id="app">
      <!-- 不要给 BasicLayout 加 key：ConfigProvider 支持动态换主题，加了会让切主题重挂载页面，丢掉未提交的上传/表单状态 -->
      <BasicLayout />
    </div>
  </a-config-provider>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { theme } from 'ant-design-vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import BasicLayout from '@/layouts/BasicLayout.vue'
import { THEME_SEED, THEME_SEED_DARK } from '@/constants/theme'
import { useThemeStore } from '@/stores/useThemeStore'

dayjs.locale('zh-cn')

const themeStore = useThemeStore()

// 主色随主题翻转：亮色近黑、暗色浅灰（色板本身是黑白灰，算法只负责派生梯度）
// Button 的硬偏移阴影来自 outline 系派生色；组件级置透明去掉它，
// 不动全局 controlOutlineWidth，输入框焦点环不受影响
const themeConfig = computed(() => ({
  token: themeStore.isDark ? { ...THEME_SEED_DARK } : { ...THEME_SEED },
  algorithm: themeStore.isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
  components: {
    Button: {
      controlOutline: 'transparent',
      controlTmpOutline: 'transparent',
      colorErrorOutline: 'transparent',
    },
  },
}))
</script>

<style>
#app {
  min-height: 100vh;
}
</style>
