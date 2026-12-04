<template>
  <div class="picture-upload">
    <a-upload-dragger
      :show-upload-list="false"
      :before-upload="beforeUpload"
      accept="image/*"
      multiple
      :class="{ 'compact-dragger': queue.length >= 2 }"
    >
      <!-- 单张：预览铺满拖拽区（沿用旧观感）；空：引导文案；多张：收成一条继续添加 -->
      <template v-if="queue.length === 1">
        <img :src="queue[0].picture?.url || queue[0].previewUrl" alt="picture" class="preview-image" />
      </template>
      <template v-else-if="queue.length === 0">
        <p class="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p class="ant-upload-text">{{ isMobile ? '点击选择相册或拍照' : '点击或拖拽图片到此处上传' }}</p>
        <p class="ant-upload-hint">支持一次选择多张，单张不超过 {{ maxSizeMb }}MB</p>
      </template>
      <template v-else>
        <p class="compact-text">
          <PlusOutlined />
          {{ isMobile ? '点击继续添加' : '点击或拖拽继续添加' }}
        </p>
      </template>
    </a-upload-dragger>

    <div v-if="queue.length === 1" class="tips">{{ singleTip }}</div>

    <!-- 裁剪/旋转只在单张时提供：多张逐张裁剪流程太重；失败项（如非图片）不给裁剪入口 -->
    <div v-if="file && queue.length === 1 && queue[0].status !== 'failed'" class="actions">
      <a-button size="small" :disabled="queue[0].status === 'uploading'" @click="showEditModal = true">
        <template #icon><EditOutlined /></template>
        编辑图片
      </a-button>
      <span class="actions-tip">支持裁剪、旋转</span>
    </div>

    <!-- 多张队列：点已上传项切换右侧表单；失败项可移除 -->
    <ul v-if="queue.length >= 2" class="queue">
      <li
        v-for="item in queue"
        :key="item.key"
        class="queue-item"
        :class="{ selected: item.key === selectedKey, clickable: item.status === 'done' }"
        @click="item.status === 'done' && selectItem(item)"
      >
        <img :src="item.picture?.thumbnailUrl || item.picture?.url || item.previewUrl" alt="" class="queue-thumb" />
        <div class="queue-body">
          <span class="queue-name" :title="item.file.name">{{ item.file.name }}</span>
          <span v-if="item.status === 'waiting'" class="queue-status">等待中</span>
          <span v-else-if="item.status === 'uploading'" class="queue-status">
            {{ item.percent >= 100 ? '处理中' : `上传中 ${item.percent}%` }}
          </span>
          <span v-else-if="item.status === 'done'" class="queue-status done">
            {{ savedIds.includes(String(item.picture?.id)) ? '已保存' : '已上传' }}
          </span>
          <span v-else class="queue-status failed">{{ item.error }}</span>
        </div>
        <a-button
          v-if="item.status === 'failed'"
          type="text"
          size="small"
          class="queue-remove"
          aria-label="移除"
          @click.stop="removeItem(item)"
        >
          <CloseOutlined />
        </a-button>
      </li>
    </ul>

    <BasicEditModal
      v-model:open="showEditModal"
      :file="file"
      :max-size-bytes="maxSizeBytes"
      @confirm="onEditConfirm"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import { CloseOutlined, EditOutlined, InboxOutlined, PlusOutlined } from '@ant-design/icons-vue'
import BasicEditModal from '@/components/BasicEditModal.vue'
import { useMobile } from '@/composables/useMobile'
import { getPictureUploadConfig, uploadPicture } from '@/api/pictureController'

const isMobile = useMobile()

// 后端未返回配置时用默认值，后端仍会兜底校验
const DEFAULT_MAX_SIZE_BYTES = 15 * 1024 * 1024
const maxSizeBytes = ref(DEFAULT_MAX_SIZE_BYTES)
const maxSizeMb = computed(() => Math.round(maxSizeBytes.value / 1024 / 1024))

onMounted(async () => {
  try {
    const res = await getPictureUploadConfig()
    if (res.data.code === 0 && res.data.data?.maxFileSizeBytes) {
      maxSizeBytes.value = res.data.data.maxFileSizeBytes
    }
  } catch {
    // 配置接口失败时保留默认值
  }
})

interface Props {
  /** 目标空间 id（上传到私有空间时传入） */
  spaceId?: number | string
  /** 本地待编辑文件，由父组件持有（便于在切到 URL 上传时清空） */
  file?: File
  /** 选中本地文件后回传；进入多张时回传 undefined 清掉裁剪源 */
  onFileSelect?: (file: File | undefined) => void
  /** 已保存信息的图片 id，队列里标"已保存" */
  savedIds?: string[]
}

const props = withDefaults(defineProps<Props>(), { savedIds: () => [] })

const emit = defineEmits<{
  (e: 'update:uploading', value: boolean): void
  (e: 'update:multi', value: boolean): void
  (e: 'select', picture: API.PictureVO): void
}>()

interface QueueItem {
  key: number
  file: File
  /** 本地预览（上传前/失败时显示），移除或卸载时释放 */
  previewUrl: string
  status: 'waiting' | 'uploading' | 'done' | 'failed'
  percent: number
  picture?: API.PictureVO
  error?: string
}

const queue = ref<QueueItem[]>([])
const selectedKey = ref<number | null>(null)
const showEditModal = ref(false)
let nextKey = 0
let processing = false

const singleTip = computed(() => {
  const item = queue.value[0]
  if (!item) return ''
  if (item.status === 'uploading') {
    return item.percent >= 100 ? '图片处理中，请稍候…' : `上传中 ${item.percent}%`
  }
  if (item.status === 'failed') return item.error ?? '上传失败'
  if (item.status === 'waiting') return '准备上传…'
  return '点击或拖拽可继续添加图片'
})

const selectItem = (item: QueueItem) => {
  if (!item.picture) return
  selectedKey.value = item.key
  emit('select', item.picture)
}

const removeItem = (item: QueueItem) => {
  URL.revokeObjectURL(item.previewUrl)
  queue.value = queue.value.filter((i) => i.key !== item.key)
  emit('update:multi', queue.value.length >= 2)
  if (queue.value.length === 1) props.onFileSelect?.(queue.value[0].file)
}

/** 单张上传/裁剪替换共用；多张时不弹 toast，状态看队列 */
const runUpload = async (item: QueueItem, id?: string) => {
  item.status = 'uploading'
  item.percent = 0
  try {
    const res = await uploadPicture({ id, spaceId: props.spaceId }, item.file, (percent) => {
      item.percent = percent
    })
    if (res.data.code === 0 && res.data.data) {
      item.picture = res.data.data
      item.status = 'done'
      if (queue.value.length === 1) message.success('图片上传成功')
      // 首张成功自动选中（右侧表单不空着）；裁剪替换选中项时刷新表单
      if (selectedKey.value === null || selectedKey.value === item.key) selectItem(item)
    } else {
      item.status = 'failed'
      item.error = res.data.message || '上传失败'
      if (queue.value.length === 1) message.error('图片上传失败：' + item.error)
    }
  } catch (e: any) {
    item.status = 'failed'
    item.error = e?.message ?? '网络错误'
    if (queue.value.length === 1) message.error('图片上传失败：' + item.error)
  }
}

/** 串行逐张上传；上传中继续添加的文件会在本轮末尾被捡起 */
const processQueue = async () => {
  if (processing) return
  processing = true
  emit('update:uploading', true)
  let next: QueueItem | undefined
  while ((next = queue.value.find((i) => i.status === 'waiting'))) {
    await runUpload(next)
  }
  processing = false
  emit('update:uploading', false)
}

/** 校验在入口做一次：不合格的直接落成失败项，不阻塞其余文件 */
const beforeUpload = (file: File) => {
  const item: QueueItem = {
    key: nextKey++,
    file,
    previewUrl: URL.createObjectURL(file),
    status: 'waiting',
    percent: 0,
  }
  if (!file.type.startsWith('image/')) {
    item.status = 'failed'
    item.error = '仅支持图片格式'
  } else if (file.size > maxSizeBytes.value) {
    item.status = 'failed'
    item.error = `超过 ${maxSizeMb.value}MB 限制`
  }
  queue.value.push(item)
  props.onFileSelect?.(queue.value.length === 1 ? file : undefined)
  emit('update:multi', queue.value.length >= 2)
  // 一次多选会同步触发多次 beforeUpload，微任务里等它们全部入队再开传
  queueMicrotask(processQueue)
  return false
}

/** 裁剪/旋转导出新文件：已建记录走替换上传，失败项重新排队 */
const onEditConfirm = async (edited: File) => {
  const item = queue.value[0]
  if (!item) return
  URL.revokeObjectURL(item.previewUrl)
  item.file = edited
  item.previewUrl = URL.createObjectURL(edited)
  item.error = undefined
  props.onFileSelect?.(edited)
  if (item.picture) {
    await runUpload(item, String(item.picture.id))
  } else {
    item.status = 'waiting'
    queueMicrotask(processQueue)
  }
}

/** 保存信息成功后由父组件写回，否则切走再切回会加载上传时的旧数据 */
const updatePicture = (p: API.PictureVO) => {
  const item = queue.value.find((i) => String(i.picture?.id) === String(p.id))
  if (item) item.picture = p
}

defineExpose({ updatePicture })

onBeforeUnmount(() => {
  queue.value.forEach((i) => URL.revokeObjectURL(i.previewUrl))
})
</script>

<style scoped>
.picture-upload :deep(.ant-upload-wrapper .ant-upload-drag) {
  padding: 8px;
}

/* 多张时拖拽区收成一条，把高度让给队列 */
.picture-upload :deep(.compact-dragger .ant-upload-drag) {
  padding: 10px 8px;
}

.compact-text {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.preview-image {
  max-width: 100%;
  max-height: 320px;
  margin: 0 auto;
  display: block;
}

@media (max-width: 768px) {
  .preview-image {
    /* 单列布局下给下方表单留出空间 */
    max-height: 45vh;
  }

  .queue-thumb {
    width: 56px;
    height: 56px;
  }
}

.tips {
  text-align: center;
  color: var(--color-text-tertiary);
  font-size: 12px;
  margin-top: 8px;
}

.actions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.actions-tip {
  color: var(--color-text-tertiary);
  font-size: 12px;
}

/* ---- 多张队列 ---- */
.queue {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border: 1px solid var(--color-border-secondary);
  border-radius: var(--radius-md);
  background: var(--color-bg-container);
}

.queue-item.clickable {
  cursor: pointer;
}

.queue-item.selected {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.queue-thumb {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: var(--color-bg-layout);
  flex: none;
}

.queue-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.queue-name {
  font-size: 13px;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.queue-status {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.queue-status.done {
  color: #52c41a;
}

.queue-status.failed {
  color: #ff4d4f;
  word-break: break-all;
}

.queue-remove {
  flex: none;
  color: var(--color-text-tertiary);
}
</style>
