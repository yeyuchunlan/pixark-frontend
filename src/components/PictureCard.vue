<template>
  <div
    class="picture-card"
    :class="{ selected, selectable }"
    :style="{ width: width + 'px' }"
    @click="onClick"
  >
    <div class="cover" :style="{ height: height + 'px' }">
      <!-- 列表一律加载缩略图，无缩略图时回退原图。
           不要加 ?${Date.now()} 之类的缓存串，那会让每次重渲染都重新下一遍图 -->
      <img
        v-if="!loadError"
        :src="picture.thumbnailUrl || picture.url"
        :alt="picture.name"
        loading="lazy"
        decoding="async"
        :class="{ loaded }"
        @load="loaded = true"
        @error="loadError = true"
      />
      <!-- 加载失败的统一占位：品牌状态插画，不显示破图 -->
      <div v-else class="cover-fallback">
        <img class="fallback-img" :src="loadFailImg" alt="" />
        <span class="fallback-text">图片加载失败</span>
      </div>

      <a-checkbox
        v-if="selectable"
        class="select-box"
        :checked="selected"
        @click.stop
        @change="onToggle"
      />

      <!-- 悬停快捷动作：不进详情页就能下载/复制链接。
           放右下角，避开左上的批量勾选和右上管理页的 actions 插槽 -->
      <div v-if="!selectable" class="quick-actions" @click.stop>
        <button type="button" class="quick-btn" title="下载" aria-label="下载图片" @click="doDownload">
          <DownloadOutlined />
        </button>
        <button type="button" class="quick-btn" title="复制链接" aria-label="复制图片链接" @click="doCopyLink">
          <LinkOutlined />
        </button>
      </div>

      <span v-if="isGif && !selectable" class="gif-badge">GIF</span>

      <div v-if="showActions" class="actions" @click.stop>
        <slot name="actions" :picture="picture" />
      </div>
    </div>

    <div class="caption">
      <div class="name" :title="picture.name">{{ picture.name || '未命名' }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { message } from 'ant-design-vue'
import { DownloadOutlined, LinkOutlined } from '@ant-design/icons-vue'
import { copyText, downloadImage } from '@/utils'
import loadFailImg from '@/assets/states/state-load-fail.svg'

interface Props {
  picture: API.PictureVO
  /** 所在瀑布流列的宽度（同一断点下所有卡片一致） */
  width: number
  /** 图片区高度，按图片真实宽高比换算；标题区在它下方 */
  height: number
  selectable?: boolean
  selected?: boolean
  /** 批量模式下隐藏操作按钮 */
  showActions?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  selectable: false,
  selected: false,
  showActions: false,
})

const emit = defineEmits<{ click: [picture: API.PictureVO]; toggleSelect: [id: number | string] }>()

/** 缩略图加载失败：换成统一占位，同一批数据里只记当前这张 */
const loadError = ref(false)

/** 加载完成才淡入，COS 大图不突然弹出 */
const loaded = ref(false)

const onClick = () => emit('click', props.picture)

/** 动图角标：缩略图可能被转成 webp，所以按原图 URL 判断 */
const isGif = computed(() => /\.gif(\?|$)/i.test(props.picture.url ?? ''))

const doDownload = () => {
  downloadImage(props.picture.url, props.picture.name)
}

const doCopyLink = async () => {
  if (props.picture.id === undefined) {
    return
  }
  try {
    await copyText(`${window.location.origin}/picture/${props.picture.id}`)
    message.success('链接已复制')
  } catch {
    message.error('复制失败，请进详情页手动复制')
  }
}

// PictureVO.id 在生成的类型里是可选的，这里挡一下再往外抛，
// 免得 undefined 流进 selectedIds 变成"能勾上一个没有 id 的项"
const onToggle = () => {
  if (props.picture.id !== undefined) {
    emit('toggleSelect', props.picture.id)
  }
}
</script>

<style scoped>
/*
 * 刻意不做卡片外壳（无边框、无填充底）。
 * 一旦给每张图套一个白底描边的盒子，眼睛先看到盒子再看到图，整页就变成"面板阵列"；
 * 花瓣和悦木都是让图直接落在页面底色上，才连成一面图墙。
 */
.picture-card {
  flex: none;
  cursor: pointer;
}

.cover {
  position: relative;
  overflow: hidden;
  display: flex;
  border-radius: var(--radius-md);
  background: var(--color-bg-layout);
  /* 白底图在浅色页底上边界不可见：仅浅色加 1px 内描边。
     不是卡片外壳——无底色、无外阴影，暗色下清零 */
  box-shadow: inset 0 0 0 1px rgba(23, 25, 29, 0.08);
  transition: box-shadow 0.2s ease;
}

.dark-theme .cover {
  box-shadow: none;
}

.cover img {
  width: 100%;
  height: 100%;
  /* 瓦片宽高来自图片自身比例，cover 在这里只是兜住取整误差，不会真的裁掉画面 */
  object-fit: cover;
  display: block;
  opacity: 0;
  transition: transform 0.25s ease, opacity 0.3s ease;
}

.cover img.loaded {
  opacity: 1;
}

/* 加载失败占位：和图片同高，灰底品牌插画居中 */
.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--color-text-disabled);
  background: var(--color-bg-subtle);
}

.fallback-img {
  width: 72px;
  height: auto;
}

.fallback-text {
  font-size: 12px;
}

.picture-card:hover .cover {
  box-shadow: inset 0 0 0 1px rgba(23, 25, 29, 0.08), 0 4px 14px var(--color-shadow-header);
}

/* 暗色下黑影落在近黑底上看不见，hover 改用浅灰描边保持可感知反馈 */
.dark-theme .picture-card:hover .cover {
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.22);
}

.picture-card:hover .cover img {
  /* 在框内轻微放大，替代原来"边框变蓝"的反馈 */
  transform: scale(1.025);
}

/* 选中态只圈图片，不圈下方标题 */
.picture-card.selected .cover {
  box-shadow: 0 0 0 2px var(--color-primary), 0 0 0 5px var(--color-primary-ring);
}

@media (prefers-reduced-motion: reduce) {
  .picture-card:hover .cover img {
    transform: none;
  }

  .cover img {
    transition: none;
  }
}

.select-box {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 2;
  background: var(--color-bg-container);
  border-radius: 4px;
  padding: 2px;
  line-height: 1;
}

.actions {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: flex;
  gap: 8px;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--color-bg-container);
}

/* 悬停快捷动作：默认隐藏且不可点，避免触屏上 invisible 按钮截胡点击 */
.quick-actions {
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 2;
  display: flex;
  gap: 6px;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.15s ease;
}

@media (hover: hover) {
  .picture-card:hover .quick-actions,
  .quick-actions:focus-within {
    opacity: 1;
    visibility: visible;
  }
}

.quick-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: #17191d;
  font-size: 14px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
}

.quick-btn:hover {
  background: #ffffff;
}

.quick-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.gif-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 2;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(23, 25, 29, 0.72);
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  line-height: 1.4;
}

/*
 * 标题区不再有卡片底，直接落在页面底色上，所以左内边距归零、和图片左边缘对齐。
 * 这里的数值和 PictureListView 的 CAPTION_HEIGHT 必须一致 —— 行高预留靠它，
 * 差 3px 滚动条就会在行挂载/卸载时跳一下。改这里记得改那边。
 */
.caption {
  padding: 8px 0 0;
}

.name {
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
