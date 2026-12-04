import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { AntDesignVueResolver } from 'unplugin-vue-components/resolvers'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    // 本地组件都显式 import，这里只负责按需注册模板里的 a-* 组件；
    // antd v4 走 CSS-in-JS，不再单独引入组件样式
    Components({
      dirs: [],
      dts: 'src/components.d.ts',
      resolvers: [AntDesignVueResolver({ importStyle: false })],
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // 后端 context-path 已经是 /api，所以不用 rewrite，直接转
    proxy: {
      '/api': {
        target: 'http://localhost:8123',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // 函数式：只给「真正被 import 到的模块」贴 chunk 标签。
        // 用对象式 manualChunks: { echarts: ['echarts', ...] } 会把 echarts 主入口整个拉进来，按需注册白做
        manualChunks(id) {
          if (/node_modules\/(echarts|echarts-wordcloud|vue-echarts|zrender)\//.test(id)) {
            return 'echarts'
          }
          // Vue 运行时单独成块：否则 vue-echarts 会把 Vue 拉进图表块，
          // 入口再反向 import 图表块，首屏就把 631KB 的 echarts 预载了
          if (/node_modules\/(@vue|vue|vue-router|pinia)\//.test(id)) {
            return 'vue'
          }
        },
      },
    },
  },
})
