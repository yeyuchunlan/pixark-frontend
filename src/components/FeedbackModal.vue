<template>
  <a-modal v-model:open="open" title="意见反馈" :footer="null" width="420px" destroy-on-close>
    <p class="feedback-tip">使用中遇到问题、或有功能建议，欢迎邮件联系我。</p>
    <div class="feedback-email">{{ email }}</div>
  </a-modal>
</template>

<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

// 邮箱在组件渲染时才拼接，页面初始 HTML 里没有完整地址
const email = ['pixarkcloud', '163.com'].join('@')
</script>

<style scoped>
.feedback-tip {
  margin: 0 0 12px;
  font-size: 14px;
  color: var(--color-text-secondary);
}

.feedback-email {
  padding: 12px 14px;
  border: 1px solid var(--color-border-secondary);
  border-radius: var(--radius-sm);
  background: var(--color-bg-layout);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
  color: var(--color-text);
  text-align: center;
  word-break: break-all;
  /* 点一下整段选中，省得手动拖 */
  user-select: all;
}
</style>
