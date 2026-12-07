<template>
  <a-layout class="basic-layout">
    <a-layout-header class="header">
      <GlobalHeader />
    </a-layout-header>
    <a-layout-content class="content">
      <!-- key 绑定路由 path：同组件跨路由（如 创建/编辑图片）切换时强制重新挂载，避免旧状态残留 -->
      <router-view :key="route.path" />
    </a-layout-content>
    <a-layout-footer class="footer">
      <div class="footer-inner">
        <div class="footer-main">
          <div class="footer-brand" @click="router.push('/')">
            <img class="footer-wordmark on-light" :src="`${brandBase}logo-wordmark-dark.svg`" alt="PixArk.cloud" />
            <img class="footer-wordmark on-dark" :src="`${brandBase}logo-wordmark-light.svg`" alt="" aria-hidden="true" />
          </div>
          <p class="footer-tagline">Your Visual Universe · 用像素，承载无限的想象。</p>
        </div>
        <p class="footer-legal">
          <span>© 2026 PixArk.cloud. All rights reserved.</span>
          <span class="footer-sep" aria-hidden="true">·</span>
          <span>
            部分图片素材来自
            <a href="https://pixabay.com/" target="_blank" rel="noopener noreferrer">Pixabay</a>
            和
            <a href="https://www.pexels.com/" target="_blank" rel="noopener noreferrer">Pexels</a>
          </span>
          <span class="footer-sep" aria-hidden="true">·</span>
          <a
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            title="工业和信息化部备案管理系统"
          >
            鲁ICP备2026064796号-1
          </a>
        </p>
      </div>
    </a-layout-footer>
  </a-layout>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import GlobalHeader from '@/components/GlobalHeader.vue'

const route = useRoute()
const router = useRouter()

// public 下的品牌素材走 BASE_URL，部署到子路径时不会断
const brandBase = `${import.meta.env.BASE_URL}brand/`

// Ctrl/Cmd+K 全局直达搜索：复用首页 ?focus=search 的聚焦机制（回顶+聚焦+清 query）
const onSearchShortcut = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    router.push({ path: '/', query: { focus: 'search' } })
  }
}

onMounted(() => window.addEventListener('keydown', onSearchShortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', onSearchShortcut))
</script>

<style scoped>
/* 只给真正会变色的面加过渡，不用全局 * { transition: all }：
   后者会让 hover、路由切换、图片淡入全都跟着延迟。
   顶栏两主题恒深色、无变色，不参与过渡 */
.content,
.footer {
  transition:
    background-color 0.25s ease,
    color 0.25s ease;
}

.basic-layout {
  min-height: 100vh;
}

.header {
  padding: 0;
  height: var(--nav-height);
  line-height: normal;
  background: var(--color-bg-nav);
  position: sticky;
  top: 0;
  /* 高于页面内容即可，必须低于 antd 弹层（dropdown/modal 从 1000 起），否则菜单会被导航盖住 */
  z-index: 100;
}

.content {
  padding: 24px;
  background: var(--color-bg-layout);
}

.footer {
  background: var(--color-bg-footer);
  border-top: 1px solid var(--color-border-secondary);
  padding: 32px 24px;
}

.footer-inner {
  max-width: var(--page-max-width);
  margin: 0 auto;
}

/* 品牌与标语一行、版权/来源/备案一行：原来五段竖排堆叠，视觉上像一列链接 */
.footer-main {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.footer-brand {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.footer-wordmark {
  height: 24px;
  width: auto;
  display: block;
}

/* 页脚在暗色主题下也是深色底，组合标志要换成浅色版 */
.on-dark {
  display: none;
}

/*
 * 这里不能用 :global()。scoped 转换器只把 [data-v-x] 加在最后一个复合选择器上，
 * 祖先 .dark-theme 本来就不会被加作用域，直接写后代即可。
 * 写成 :global(.dark-theme) .on-dark 时转换器会把后代整段丢掉，规则退化成裸的
 * .dark-theme —— 而这个类挂在 <html> 上，等于给根元素设 display:none，整页塌成 0×0。
 */
.dark-theme .on-dark {
  display: block;
}

.dark-theme .on-light {
  display: none;
}

.footer-tagline {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.footer-legal {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--color-text-tertiary);
}

.footer-legal a {
  color: var(--color-text-tertiary);
}

.footer-legal a:hover,
.footer-legal a:focus-visible {
  color: var(--color-text-secondary);
}

.footer-sep {
  color: var(--color-text-disabled);
}

/* 移动端：收窄页边距，底部给 Tab Bar 让位（含安全区） */
@media (max-width: 768px) {
  .content {
    /* 手机端无底部导航，只留安全区；二级页的固定操作条由页面自己补底部留白 */
    padding: 16px 16px calc(16px + env(safe-area-inset-bottom));
  }

  .footer {
    /* 移动端由底部 Tab 承担导航，页脚整块收起，避免和 Tab 抢占空间 */
    display: none;
  }
}
</style>
