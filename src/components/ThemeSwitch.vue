<template>
  <button
    type="button"
    class="theme-switch"
    :data-surface="surface"
    role="switch"
    :aria-checked="themeStore.isDark"
    aria-label="切换明暗主题"
    @click="onClick"
  >
    <span class="knob">
      <!-- 太阳：实心圆 + 八根芒，四长四短交替、芒尖收细。
           等长的芒在 22px 下会被读成齿轮，长短交替才像太阳 -->
      <svg
        class="glyph sun"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="0.5"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="5" />
        <path d="M11.2 5L12 1L12.8 5Z" />
        <path d="M11.2 19L12 23L12.8 19Z" />
        <path d="M5 11.2L1 12L5 12.8Z" />
        <path d="M19 11.2L23 12L19 12.8Z" />
        <path d="M17.798 7.192L19.071 4.929L16.808 6.202Z" />
        <path d="M6.202 7.192L4.929 4.929L7.192 6.202Z" />
        <path d="M17.798 16.808L19.071 19.071L16.808 17.798Z" />
        <path d="M6.202 16.808L4.929 19.071L7.192 17.798Z" />
      </svg>
      <!-- 月亮：外圆减去右上角的咬合圆，挖出月牙；再叠两个环形山 -->
      <svg class="glyph moon" viewBox="0 0 24 24" aria-hidden="true">
        <mask :id="moonMaskId" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" />
          <circle cx="15.5" cy="8.5" r="7.5" fill="#000" />
        </mask>
        <circle cx="12" cy="12" r="8.5" fill="currentColor" :mask="`url(#${moonMaskId})`" />
        <circle class="crater" cx="8.5" cy="14.5" r="1.3" />
        <circle class="crater" cx="12" cy="17.5" r="0.9" />
      </svg>
    </span>
    <span class="stars" aria-hidden="true"><i></i><i></i><i></i></span>
  </button>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { useThemeStore } from '@/stores/useThemeStore'
import { toggleThemeWithReveal } from '@/utils/themeTransition'

/** dark：放在恒深色的顶栏上；page（默认）：槽和滑块跟随主题 */
withDefaults(defineProps<{ surface?: 'dark' | 'page' }>(), { surface: 'page' })

const themeStore = useThemeStore()
// 顶栏和抽屉各有一个实例，mask id 必须互不重复
const moonMaskId = useId()

// 扩散圆心取被点的整个开关；currentTarget 必须同步取，异步后会被置空
const onClick = (event: MouseEvent) => toggleThemeWithReveal(event.currentTarget)
</script>

<style scoped>
/* 槽是凹进去的一小格，不描边 —— 描边在深色顶栏上会变成一圈浅色轮廓 */
.theme-switch {
  --ts-slot: var(--color-border-secondary);
  --ts-slot-shadow: rgba(0, 0, 0, 0.08);
  --ts-knob: var(--color-text);
  --ts-crater: var(--color-bg-container);
  --ts-crater-opacity: 0.4;

  position: relative;
  display: inline-flex;
  align-items: center;
  width: 56px;
  height: 30px;
  padding: 2px;
  border: none;
  border-radius: 999px;
  background: var(--ts-slot);
  box-shadow: inset 0 1px 2px var(--ts-slot-shadow);
  color: var(--ts-knob);
  cursor: pointer;
  transition:
    background-color 0.25s ease,
    color 0.2s ease;
}

.theme-switch[data-surface='dark'] {
  --ts-slot: rgba(255, 255, 255, 0.04);
  --ts-slot-shadow: rgba(0, 0, 0, 0.45);
  --ts-knob: var(--color-text-on-dark-secondary);
  --ts-crater: #17191d;
  --ts-crater-opacity: 0.28;
}

.theme-switch:hover {
  background: var(--color-border);
}

/* 槽底只比顶栏亮 4%，凹槽感交给内阴影；图标与顶栏其它图标同亮度，hover 才提亮 */
.theme-switch[data-surface='dark']:hover {
  --ts-knob: var(--color-text-on-dark);
  background: rgba(255, 255, 255, 0.08);
}

.theme-switch:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.theme-switch[data-surface='dark']:focus-visible {
  outline-color: rgba(255, 255, 255, 0.7);
}

.knob {
  position: relative;
  z-index: 1;
  width: 26px;
  height: 26px;
  transition: transform 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}

.dark-theme .knob {
  transform: translateX(26px);
}

.glyph {
  position: absolute;
  inset: 0;
  width: 22px;
  height: 22px;
  margin: auto;
  transition:
    opacity 0.2s ease,
    transform 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}

.sun {
  opacity: 1;
  transform: rotate(0deg) scale(1);
}

.moon {
  opacity: 0;
  transform: rotate(-60deg) scale(0.4);
}

.dark-theme .sun {
  opacity: 0;
  transform: rotate(90deg) scale(0.4);
}

.dark-theme .moon {
  opacity: 1;
  transform: rotate(0deg) scale(1);
}

.crater {
  fill: var(--ts-crater);
  fill-opacity: var(--ts-crater-opacity);
}

/* 星点只占槽的左半（暗色时滑块停在右侧），三颗大小高度都错开，
   排成等距一行会被读成省略号 */
.stars {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.stars i {
  position: absolute;
  border-radius: 50%;
  background: var(--ts-knob);
  opacity: 0;
  transform: scale(0.4);
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}

.stars i:nth-child(1) {
  left: 9px;
  top: 9px;
  width: 2px;
  height: 2px;
}

.stars i:nth-child(2) {
  left: 16px;
  top: 19px;
  width: 2px;
  height: 2px;
}

.stars i:nth-child(3) {
  left: 22px;
  top: 12px;
  width: 1.5px;
  height: 1.5px;
}

.dark-theme .stars i {
  opacity: 0.75;
  transform: scale(1);
}

.dark-theme .stars i:nth-child(2) {
  transition-delay: 0.06s;
}

.dark-theme .stars i:nth-child(3) {
  transition-delay: 0.12s;
}

@media (prefers-reduced-motion: reduce) {
  .theme-switch,
  .knob,
  .glyph,
  .stars i {
    transition: none;
  }
}
</style>
