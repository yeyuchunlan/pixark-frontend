<template>
  <div class="m-card">
    <!-- 点主体原地展开详情；操作区 stop 冒泡避免误触展开 -->
    <div class="m-card-head" @click="emit('toggle')">
      <img class="m-card-cover" :src="picture.thumbnailUrl || picture.url" alt="" loading="lazy" />
      <div class="m-card-info">
        <div class="m-card-title-row">
          <span class="m-card-title">{{ picture.name || '未命名' }}</span>
          <a-tag :color="statusColor">{{ statusText }}</a-tag>
        </div>
        <div class="m-card-meta">
          <slot name="meta" />
        </div>
      </div>
      <DownOutlined class="m-card-caret" :class="{ open: expanded }" />
    </div>
    <div class="m-card-actions" @click.stop>
      <slot name="actions" />
      <a-dropdown v-if="$slots.more" trigger="click">
        <a-button type="text" size="small" class="m-card-more" aria-label="更多操作">
          <EllipsisOutlined />
        </a-button>
        <template #overlay>
          <a-menu>
            <slot name="more" />
          </a-menu>
        </template>
      </a-dropdown>
    </div>
    <div v-if="expanded" class="m-card-detail">
      <slot name="detail" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { DownOutlined, EllipsisOutlined } from '@ant-design/icons-vue'
import { PIC_REVIEW_STATUS_ENUM, PIC_REVIEW_STATUS_MAP } from '@/constants/picture'

interface Props {
  /** 管理端是 Picture 原始实体、用户端是 PictureVO，公共字段足够卡片壳使用 */
  picture: API.Picture | API.PictureVO
  expanded?: boolean
}

const props = withDefaults(defineProps<Props>(), { expanded: false })

const emit = defineEmits<{
  (e: 'toggle'): void
}>()

const statusText = computed(() => PIC_REVIEW_STATUS_MAP[props.picture.reviewStatus as number] ?? '-')

const statusColor = computed(() => {
  if (props.picture.reviewStatus === PIC_REVIEW_STATUS_ENUM.PASS) return 'green'
  if (props.picture.reviewStatus === PIC_REVIEW_STATUS_ENUM.REJECT) return 'red'
  return 'orange'
})
</script>

<style scoped>
.m-card {
  border: 1px solid var(--color-border-secondary);
  border-radius: var(--radius-md);
  background: var(--color-bg-container);
  overflow: hidden;
}

.m-card-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  cursor: pointer;
}

.m-card-cover {
  width: 72px;
  height: 54px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: var(--color-bg-layout);
  flex: none;
}

.m-card-info {
  flex: 1;
  min-width: 0;
}

.m-card-title-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.m-card-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  word-break: break-all;
}

.m-card-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.m-card-caret {
  flex: none;
  margin-top: 4px;
  font-size: 10px;
  color: var(--color-text-tertiary);
  transition: transform 0.2s ease;
}

.m-card-caret.open {
  transform: rotate(180deg);
}

/* 操作按钮对齐标题列（封面 72 + 间距 12 + 内边距 12） */
.m-card-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px 10px 96px;
}

.m-card-more {
  margin-left: auto;
  color: var(--color-text-tertiary);
}

.m-card-detail {
  padding: 12px;
  border-top: 1px solid var(--color-border-secondary);
  background: var(--color-bg-layout);
}
</style>
