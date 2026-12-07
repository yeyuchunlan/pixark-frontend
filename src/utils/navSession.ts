import { ref } from 'vue'

/**
 * 本次页面加载内渲染过几个路由。
 * history.state 会跨刷新保留，所以 window.history.state.back 不能证明"上一站是站内页面"：
 * 刷新后返回箭头还在，点下去会回到一个数据已经没了的首页。刷新后只有首个路由被渲染，计数为 1。
 */
const renderedRoutes = ref(0)

export const markRouteRendered = () => {
  renderedRoutes.value += 1
}

export const hasInAppHistory = () => renderedRoutes.value > 1
