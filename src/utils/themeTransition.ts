import { nextTick } from 'vue'
import { useThemeStore } from '@/stores/useThemeStore'

type ViewTransition = { ready: Promise<void>; finished: Promise<void> }
type DocumentWithViewTransition = Document & {
  startViewTransition?: (update: () => Promise<void> | void) => ViewTransition
}

const REVEAL_DURATION = 620

/**
 * 切换明暗主题，并从触发元素的位置圆形扩散覆盖整页（View Transitions）。
 * 浏览器不支持、或用户要求减少动效时，退化成直接切换。
 */
export async function toggleThemeWithReveal(origin: EventTarget | null) {
  const themeStore = useThemeStore()
  const doc = document as DocumentWithViewTransition
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (!doc.startViewTransition || reduceMotion || !(origin instanceof HTMLElement)) {
    themeStore.toggleTheme()
    return
  }

  const rect = origin.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  // 圆要盖到视口最远的那一角
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

  const transition = doc.startViewTransition(async () => {
    themeStore.toggleTheme()
    // antd 的主题令牌靠 Vue 响应式注入，等重渲染完再截新图，
    // 否则扩散圈内会闪过一帧「令牌已暗、组件还亮」的中间态
    await nextTick()
  })

  try {
    await transition.ready
    document.documentElement.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      },
      {
        duration: REVEAL_DURATION,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        pseudoElement: '::view-transition-new(root)',
      },
    )
  } catch {
    // 连点或页面被切走时过渡会被跳过，主题已经切好了，不用处理
  }
}
