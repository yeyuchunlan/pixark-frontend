import { onBeforeUnmount, ref } from 'vue'

// 与全站 @media (max-width: 768px) 移动断点一致
const MOBILE_QUERY = '(max-width: 768px)'

export function useMobile() {
  const mql = window.matchMedia(MOBILE_QUERY)
  const isMobile = ref(mql.matches)
  const onChange = (e: MediaQueryListEvent) => {
    isMobile.value = e.matches
  }
  mql.addEventListener('change', onChange)
  onBeforeUnmount(() => mql.removeEventListener('change', onChange))
  return isMobile
}
