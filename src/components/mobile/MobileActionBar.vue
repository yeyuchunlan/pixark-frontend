<template>
  <div class="mobile-action-bar">
    <slot />
  </div>
</template>

<style scoped>
.mobile-action-bar {
  display: none;
}

@media (max-width: 768px) {
  .mobile-action-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px calc(8px + env(safe-area-inset-bottom));
    background: var(--color-bg-container);
    border-top: 1px solid var(--color-border-secondary);
  }
}
</style>
