<template>
  <div class="picture-detail-page">
    <!-- 移动端返回条 -->
    <div class="mobile-back">
      <button v-if="canGoBack" type="button" class="mobile-back-btn" aria-label="返回" @click="goBack">
        <ArrowLeftOutlined />
      </button>
      <span class="mobile-back-title">{{ picture.name || '图片详情' }}</span>
    </div>

    <!-- 桌面端返回：同一个 goBack，有站内来源就后退并恢复滚动位置 -->
    <button v-if="canGoBack" type="button" class="desktop-back" @click="goBack">
      <ArrowLeftOutlined />
      返回
    </button>
    <a-spin :spinning="loading">
      <div class="detail-layout">
        <!-- 图片展示：浅灰底衬，竖图横图都居中完整显示 -->
        <div class="image-panel">
          <a-image :src="picture.url" :alt="picture.name" class="detail-image" />
        </div>

        <!-- 图片信息 -->
        <div class="info-panel">
          <h1 class="pic-name">{{ picture.name || '未命名' }}</h1>
          <p class="pic-intro">{{ picture.introduction || '暂无简介' }}</p>

          <div class="uploader">
            <a-avatar :size="28" :src="picture.user?.userAvatar">
              {{ picture.user?.userName?.[0] ?? picture.user?.userAccount?.[0] }}
            </a-avatar>
            <span class="uploader-name">{{ picture.user?.userName ?? picture.user?.userAccount ?? '-' }}</span>
            <span class="uploader-dot">·</span>
            <span class="uploader-time">
              {{ picture.createTime ? dayjs(picture.createTime).format('YYYY-MM-DD HH:mm:ss') : '-' }}
            </span>
          </div>

          <div v-if="picture.category || picture.tags?.length" class="tags">
            <span v-if="picture.category" class="tag-chip category">{{ picture.category }}</span>
            <span v-for="tag in picture.tags ?? []" :key="tag" class="tag-chip">{{ tag }}</span>
          </div>

          <dl class="meta-grid">
            <div class="meta-item">
              <dt>格式</dt>
              <dd>{{ picture.picFormat ?? '-' }}</dd>
            </div>
            <div class="meta-item">
              <dt>尺寸</dt>
              <dd>{{ picture.picWidth ?? '-' }} × {{ picture.picHeight ?? '-' }}</dd>
            </div>
            <div class="meta-item">
              <dt>大小</dt>
              <dd>{{ formatSize(picture.picSize) }}</dd>
            </div>
          </dl>

          <!-- 操作按钮：下载/分享是主路径，其余收进「更多」，避免一排按钮抢走图片的注意力 -->
          <a-space class="actions desktop-actions" wrap>
            <!-- 下载：所有用户可用，直接从对象存储 URL 下载 -->
            <a-button type="primary" size="large" @click="doDownload">
              <DownloadOutlined />
              免费下载
            </a-button>
            <!-- 分享：空间图受 checkPictureAuth 保护；公共图也只允许审核通过后分享 -->
            <a-button v-if="canShare" size="large" @click="openShare">
              <ShareAltOutlined />
              分享
            </a-button>
            <a-dropdown v-if="isLoggedIn" trigger="click">
              <a-button size="large">
                <EllipsisOutlined />
                更多
              </a-button>
              <template #overlay>
                <a-menu>
                  <!-- 以图搜图：需登录（后端校验登录态） -->
                  <a-menu-item key="search" @click="openImageSearch">
                    <SearchOutlined />
                    以图搜图
                  </a-menu-item>
                  <!-- AI 编辑/编辑/删除：后端统一用 checkPictureAuth 校验 -->
                  <a-menu-item v-if="canEdit" key="aiEdit" @click="aiEditOpen = true">
                    <RobotOutlined />
                    AI 编辑
                  </a-menu-item>
                  <a-menu-item v-if="canEdit" key="edit" @click="doEdit">
                    <EditOutlined />
                    编辑
                  </a-menu-item>
                  <a-menu-divider v-if="canEdit" />
                  <a-menu-item v-if="canEdit" key="delete" danger @click="confirmDelete">
                    <DeleteOutlined />
                    删除
                  </a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </a-space>
        </div>
      </div>
    </a-spin>

    <!-- 相关图片：详情页内容只有顶上一条，补一段“继续看”，浏览不会在页尾断掉 -->
    <section v-if="relatedPictures.length" class="related">
      <h2 class="related-title">{{ relatedTitle }}</h2>
      <div class="related-grid">
        <button
          v-for="item in relatedPictures"
          :key="item.id"
          type="button"
          class="related-card"
          @click="goRelated(item)"
        >
          <span class="related-cover">
            <img :src="item.thumbnailUrl || item.url" :alt="item.name" loading="lazy" decoding="async" />
          </span>
          <span class="related-name" :title="item.name">{{ item.name || '未命名' }}</span>
        </button>
      </div>
    </section>

    <!-- 以图搜图弹窗 -->
    <a-modal
      v-model:open="showImageSearchModal"
      title="以图搜图（全网相似图片）"
      width="760px"
      wrap-class-name="image-search-modal"
      :footer="null"
    >
      <a-space style="margin-bottom: 12px" wrap>
        <a-button type="primary" :loading="imageSearchPhase === 'polling'" @click="doImageSearch">开始搜索</a-button>
        <a-button v-if="imageSearchTaskId && imageSearchPhase === 'failed'" @click="startImageSearchPolling">
          继续查询
        </a-button>
        <span class="search-tip">走百度识图，任务在服务端排队串行执行，可能需要数十秒</span>
      </a-space>
      <a-alert
        v-if="imageSearchPhase === 'polling'"
        type="info"
        show-icon
        :message="`${imageSearchStatusText}，已等待 ${waitedSeconds} 秒`"
        style="margin-bottom: 12px"
      />
      <a-alert
        v-else-if="imageSearchPhase === 'failed'"
        type="error"
        show-icon
        :message="imageSearchError"
        style="margin-bottom: 12px"
      />
      <a-list :grid="{ gutter: 12, xs: 2, sm: 2, md: 4, lg: 4 }" :data-source="imageSearchResults">
        <template #renderItem="{ item }">
          <a-list-item>
            <a-card hoverable :body-style="{ padding: '8px' }">
              <template #cover>
                <!-- 点击图片区域：查看图片本身 -->
                <a :href="item.imageUrl" target="_blank" rel="noopener noreferrer">
                  <img :src="item.imageUrl" :alt="item.title ?? '相似图片'" class="search-thumb" />
                </a>
              </template>
              <!-- 百度结果经常没有标题，空着不占位，移动端能省一行高度 -->
              <a-card-meta v-if="item.title">
                <template #description>{{ item.title }}</template>
              </a-card-meta>
              <template #actions>
                <!-- 仅百度结果有来源页；阿里结果无 sourceUrl，不展示该入口 -->
                <a v-if="item.sourceUrl" :href="item.sourceUrl" target="_blank" rel="noopener noreferrer">
                  查看来源
                </a>
                <span v-else class="no-source">无来源页</span>
              </template>
            </a-card>
          </a-list-item>
        </template>
      </a-list>
      <a-empty v-if="imageSearchPhase === 'done' && !imageSearchResults.length" description="未找到相似图片" />
    </a-modal>

    <!-- 移动端底部操作条：主操作常驻，不被信息区滚动带走 -->
    <MobileActionBar class="detail-actions-bar">
      <a-button type="primary" class="bar-btn" @click="doDownload">
        <DownloadOutlined />
        下载
      </a-button>
      <a-button v-if="canShare" class="bar-btn" @click="openShare">
        <ShareAltOutlined />
        分享
      </a-button>
      <a-dropdown v-if="isLoggedIn" trigger="click" placement="topRight">
        <a-button class="bar-more">
          <EllipsisOutlined />
          更多
        </a-button>
        <template #overlay>
          <a-menu>
            <a-menu-item key="search" @click="openImageSearch">
              <SearchOutlined />
              以图搜图
            </a-menu-item>
            <a-menu-item v-if="canEdit" key="aiEdit" @click="aiEditOpen = true">
              <RobotOutlined />
              AI 编辑
            </a-menu-item>
            <a-menu-item v-if="canEdit" key="edit" @click="doEdit">
              <EditOutlined />
              编辑
            </a-menu-item>
            <a-menu-divider v-if="canEdit" />
            <a-menu-item v-if="canEdit" key="delete" danger @click="confirmDelete">
              <DeleteOutlined />
              删除
            </a-menu-item>
          </a-menu>
        </template>
      </a-dropdown>
    </MobileActionBar>

    <!-- 分享弹窗：两端统一，手机也使用分享卡片 + 二维码 + 复制链接 -->
    <SharePictureModal v-model:open="shareOpen" :url="shareUrl" :picture="picture" />

    <!-- AI 编辑弹窗 -->
    <AiImageEditModal
      v-model:open="aiEditOpen"
      :picture="picture"
      :allow-replace="!!picture.spaceId"
      @saved="onAiEditSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  EditOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EllipsisOutlined,
  RobotOutlined,
  SearchOutlined,
  ShareAltOutlined,
} from '@ant-design/icons-vue'
import dayjs from 'dayjs'
import { createImageSearchTask, deletePicture, getImageSearchTask, getPictureVOById, listPictureVOByPage } from '@/api/pictureController'
import { IMAGE_SEARCH_POLL_INTERVAL_MS, IMAGE_SEARCH_POLL_MAX_TIMES, IMAGE_SEARCH_TASK_STATUS } from '@/constants/imageSearch'
import { useLoginUserStore } from '@/stores/useLoginUserStore'
import { downloadImage, formatSize } from '@/utils'
import AiImageEditModal from '@/components/AiImageEditModal.vue'
import SharePictureModal from '@/components/SharePictureModal.vue'
import MobileActionBar from '@/components/mobile/MobileActionBar.vue'
import { useMobile } from '@/composables/useMobile'
import { hasInAppHistory } from '@/utils/navSession'

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()
const isMobile = useMobile()

const picture = ref<API.PictureVO>({ id: '' })
const loading = ref(true)

/** 是否已登录 */
const isLoggedIn = computed(() => {
  const loginUser = loginUserStore.loginUser
  return !!loginUser.id && loginUser.userRole !== 'notLogin'
})

/** 当前登录用户是否有编辑/删除权限（本人或管理员，对应后端校验逻辑） */
const canEdit = computed(() => {
  const loginUser = loginUserStore.loginUser
  if (!loginUser.id || loginUser.userRole === 'notLogin') {
    return false
  }
  return loginUser.userRole === 'admin' || String(picture.value.userId) === String(loginUser.id)
})

/** 分享按钮：空间图受 checkPictureAuth 保护；公共图只允许审核通过后分享 */
const canShare = computed(() => !picture.value.spaceId && picture.value.reviewStatus === 1)

/** 相关图片：同分类优先，没有分类就按上传者兜底 */
const relatedPictures = ref<API.PictureVO[]>([])
const relatedTitle = computed(() =>
  picture.value.category ? `更多「${picture.value.category}」图片` : '更多图片',
)

const fetchRelatedPictures = async () => {
  const current = picture.value
  // 空间图不在公开列表里，拿公共接口兜底只会混进无关图片
  if (!current.id || current.spaceId) {
    return
  }
  const params: API.PictureQueryRequest = {
    current: 1,
    pageSize: 8,
    sortField: 'createTime',
    sortOrder: 'descend',
  }
  if (current.category) {
    params.category = current.category
  } else if (current.userId !== undefined) {
    // userId 是雪花 id 字符串，转 Number 会丢精度，原样透传
    params.userId = current.userId
  }
  try {
    const res = await listPictureVOByPage(params)
    if (res.data.code === 0 && res.data.data) {
      relatedPictures.value = (res.data.data.records ?? [])
        .filter((item) => String(item.id) !== String(current.id))
        .slice(0, 6)
    }
  } catch {
    // 相关图是附加内容，失败就整块隐藏，不打扰主信息
    relatedPictures.value = []
  }
}

const goRelated = (item: API.PictureVO) => {
  router.push(`/picture/${item.id}`)
}

/** 下载图片：移动端浏览器保存位置因系统而异，补一句提示 */
const doDownload = () => {
  downloadImage(picture.value.url, picture.value.name)
  if (isMobile.value) {
    message.info('若未自动保存，可在图片预览中长按选择「存储到照片」')
  }
}

/**
 * 有没有站内来源可退回。history.state 会跨刷新保留，光看 back 会让刷新后的详情页
 * 还留着返回箭头，点下去回到一个数据已经没了的首页（并被钳到页底），所以再叠一层会话判据。
 */
const canGoBack = computed(() => !!window.history.state?.back && hasInAppHistory())

/** 返回：有站内来源就后退并恢复滚动位置，直接打开链接则回图片所属列表 */
const goBack = () => {
  if (canGoBack.value) {
    router.back()
    return
  }
  router.push(picture.value.spaceId ? `/space/${picture.value.spaceId}` : '/')
}

/** 获取图片详情 */
const fetchPicture = async () => {
  const id = route.params.id as string
  if (!id) {
    message.error('图片 id 不存在')
    return
  }
  loading.value = true
  relatedPictures.value = []
  try {
    const res = await getPictureVOById({ id })
    if (res.data.code === 0 && res.data.data) {
      picture.value = res.data.data
      document.title = `${picture.value.name || '图片详情'} · PixArk.cloud`
      fetchRelatedPictures()
    } else {
      message.error('获取图片详情失败：' + res.data.message)
    }
  } catch (e: any) {
    message.error('获取图片详情失败：' + (e?.message ?? '网络错误'))
  } finally {
    loading.value = false
  }
}

/** 跳转编辑页 */
const doEdit = () => {
  router.push(`/picture/edit/${picture.value.id}`)
}

/** 删除图片 */
const doDelete = async () => {
  try {
    const res = await deletePicture({ id: picture.value.id })
    if (res.data.code === 0) {
      message.success('删除成功')
      // 空间图删完回到它所属的空间列表，公共图库才回首页
      const spaceId = picture.value.spaceId
      router.push(spaceId ? `/space/${spaceId}` : '/')
    } else {
      message.error('删除失败：' + res.data.message)
    }
  } catch (e: any) {
    message.error('删除失败：' + (e?.message ?? '网络错误'))
  }
}

/** 删除是破坏性操作，收进「更多」后仍保留二次确认 */
const confirmDelete = () => {
  Modal.confirm({
    title: '确定要删除这张图片吗？',
    okText: '删除',
    okType: 'danger',
    cancelText: '取消',
    onOk: doDelete,
  })
}

// ===== 以图搜图：提交任务 + 轮询（消费者串行爬取，排队是常态）=====
const showImageSearchModal = ref(false)
/** idle 未开始 / polling 等结果 / done 已出结果 / failed 失败或等待超时 */
const imageSearchPhase = ref<'idle' | 'polling' | 'done' | 'failed'>('idle')
const imageSearchTaskId = ref('')
const imageSearchStatusText = ref('')
const imageSearchError = ref('')
const imageSearchResults = ref<API.ImageSearchResult[]>([])
let imageSearchPollTimes = 0
let imageSearchTimer: number | undefined

const waitedSeconds = computed(() => Math.round((imageSearchPollTimes * IMAGE_SEARCH_POLL_INTERVAL_MS) / 1000))

const stopImageSearchPolling = () => {
  if (imageSearchTimer !== undefined) {
    window.clearTimeout(imageSearchTimer)
    imageSearchTimer = undefined
  }
}

const openImageSearch = () => {
  stopImageSearchPolling()
  imageSearchResults.value = []
  imageSearchPhase.value = 'idle'
  imageSearchTaskId.value = ''
  imageSearchError.value = ''
  imageSearchStatusText.value = ''
  showImageSearchModal.value = true
}

/** @returns 任务是否已结束（成功或失败），结束就停止轮询 */
const applyImageSearchTask = (task?: API.ImageSearchTaskVO) => {
  if (!task) return false
  if (task.taskStatus === IMAGE_SEARCH_TASK_STATUS.SUCCEEDED) {
    stopImageSearchPolling()
    imageSearchResults.value = task.results ?? []
    imageSearchPhase.value = 'done'
    return true
  }
  if (task.taskStatus === IMAGE_SEARCH_TASK_STATUS.FAILED) {
    stopImageSearchPolling()
    imageSearchError.value = task.failReason ?? '搜索失败，请稍后重试'
    imageSearchPhase.value = 'failed'
    return true
  }
  imageSearchStatusText.value = task.statusText ?? '排队中'
  return false
}

const runImageSearchPoll = async () => {
  imageSearchTimer = undefined
  if (imageSearchPhase.value !== 'polling' || !imageSearchTaskId.value) return
  imageSearchPollTimes += 1
  try {
    const res = await getImageSearchTask({ taskId: imageSearchTaskId.value })
    if (res.data.code !== 0) throw new Error(res.data.message)
    if (applyImageSearchTask(res.data.data)) return
  } catch (e: any) {
    stopImageSearchPolling()
    imageSearchError.value = '查询进度失败：' + (e?.message ?? '网络异常')
    imageSearchPhase.value = 'failed'
    return
  }
  if (imageSearchPollTimes >= IMAGE_SEARCH_POLL_MAX_TIMES) {
    stopImageSearchPolling()
    imageSearchError.value = `已等待 ${waitedSeconds.value} 秒仍未出结果，任务可能还在排队，点「继续查询」可接着看`
    imageSearchPhase.value = 'failed'
    return
  }
  imageSearchTimer = window.setTimeout(runImageSearchPoll, IMAGE_SEARCH_POLL_INTERVAL_MS)
}

const startImageSearchPolling = () => {
  imageSearchPollTimes = 0
  imageSearchError.value = ''
  imageSearchStatusText.value = '排队中'
  imageSearchPhase.value = 'polling'
  imageSearchTimer = window.setTimeout(runImageSearchPoll, IMAGE_SEARCH_POLL_INTERVAL_MS)
}

const doImageSearch = async () => {
  try {
    const res = await createImageSearchTask({ pictureId: picture.value.id })
    if (res.data.code !== 0 || !res.data.data) throw new Error(res.data.message || '任务创建失败')
    imageSearchTaskId.value = res.data.data.taskId
    // 命中结果缓存时后端直接返回已完成任务，不用轮询
    if (applyImageSearchTask(res.data.data)) return
    startImageSearchPolling()
  } catch (e: any) {
    message.error('以图搜图失败：' + (e?.message ?? '网络错误'))
  }
}

// 关掉弹窗只是停止轮询，任务还在队列里跑；重新打开点「继续查询」能接着看
watch(showImageSearchModal, opened => {
  if (!opened) stopImageSearchPolling()
})

onBeforeUnmount(stopImageSearchPolling)

// ===== 分享 =====
const shareOpen = ref(false)
const shareUrl = ref('')

const openShare = () => {
  // 以路由参数为准，避免详情数据还没加载完时生成空 id
  const id = route.params.id as string
  shareUrl.value = `${window.location.origin}/picture/${id}`
  shareOpen.value = true
}

// ===== AI 编辑 =====
const aiEditOpen = ref(false)

const onAiEditSaved = (payload: { picture?: API.PictureVO; replaced: boolean }) => {
  if (payload.replaced || !payload.picture?.id) {
    fetchPicture()
    return
  }
  router.push(`/picture/${payload.picture.id}`)
}

onMounted(() => {
  fetchPicture()
})
</script>

<style scoped>
.picture-detail-page {
  max-width: 1080px;
  margin: 0 auto;
}

.mobile-back {
  display: none;
}

.desktop-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 12px;
  padding: 4px 0;
  border: none;
  background: none;
  color: var(--color-text-secondary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.desktop-back:hover {
  color: var(--color-text);
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 32px;
  align-items: start;
}

/* 图片落在白色衬底上，带一圈极浅描边。
   原来用 bg-subtle(#FAFAFB) 和页底(#F7F7F8)几乎同色，那层“底板”根本看不出来；
   白色才像一个明确的装裱面，且不是瓦片那种卡片外壳 */
.image-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 320px;
  padding: 24px;
  border: 1px solid var(--color-border-secondary);
  border-radius: var(--radius-lg);
  background: var(--color-bg-container);
}

.detail-image {
  max-width: 100%;
  max-height: 72vh;
}

.detail-image :deep(img) {
  border-radius: var(--radius-md);
}

/* ---- 信息列 ---- */
/* sticky 只在双栏区块内生效：信息卡比图板矮时，滚到图板底部前它先停住。
   top 让出吸顶导航的高度 + 内容区上边距。外壳与左侧图板同一套装裱面样式，左右对称 */
.info-panel {
  position: sticky;
  top: calc(var(--nav-height) + 24px);
  padding: 24px;
  border: 1px solid var(--color-border-secondary);
  border-radius: var(--radius-lg);
  background: var(--color-bg-container);
}

.pic-name {
  margin: 0;
  font-size: 24px;
  line-height: 32px;
  font-weight: 700;
  color: var(--color-text);
  word-break: break-all;
}

.pic-intro {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--color-text-secondary);
  word-break: break-all;
}

.uploader {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 18px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.uploader-name {
  font-weight: 500;
  color: var(--color-text);
}

.uploader-dot,
.uploader-time {
  color: var(--color-text-tertiary);
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 16px;
}

/* 和首页筛选胶囊同一套语言：分类实心、标签描边 */
.tag-chip {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-bg-container);
  color: var(--color-text-secondary);
  font-size: 12px;
}

.tag-chip.category {
  background: var(--color-text);
  border-color: var(--color-text);
  color: var(--color-bg-container);
}

/* 三格元数据：标签小字 + 值，不用带边框的描述列表 */
.meta-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin: 20px 0 0;
  padding: 16px 0;
  border-top: 1px solid var(--color-border-secondary);
  border-bottom: 1px solid var(--color-border-secondary);
}

.meta-item dt {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.meta-item dd {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--color-text);
}

.actions {
  margin-top: 20px;
}

.search-thumb {
  display: block;
  width: 100%;
  /* 缩略图按宽度自适应高度：手机两列时能撑满卡片，不再是一条细缝 */
  aspect-ratio: 16 / 10;
  height: auto;
  object-fit: contain;
  background: var(--color-bg-subtle);
}

.search-tip {
  color: var(--color-text-tertiary);
  font-size: 12px;
}

.no-source {
  color: var(--color-text-tertiary);
}

/* ---- 相关图片：桌面 6 列、平板 4 列、手机 3 列 ---- */
.related {
  margin-top: 48px;
}

.related-title {
  margin: 0 0 16px;
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text);
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
}

.related-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  border: none;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.related-cover {
  display: block;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-md);
  background: var(--color-bg-layout);
  /* 白底图在浅色页底上边界不可见，和瓦片一样只加内描边 */
  box-shadow: inset 0 0 0 1px rgba(23, 25, 29, 0.08);
}

.dark-theme .related-cover {
  box-shadow: none;
}

.related-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s ease;
}

.related-card:hover .related-cover img {
  transform: scale(1.03);
}

.related-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
  border-radius: var(--radius-md);
}

.related-name {
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (prefers-reduced-motion: reduce) {
  .related-cover img {
    transition: none;
  }

  .related-card:hover .related-cover img {
    transform: none;
  }
}

@media (max-width: 1100px) {
  .related-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

/* 移动端：单列，图片在上 */
@media (max-width: 768px) {
  .picture-detail-page {
    /* 给固定底部操作条 + 安全区让位 */
    padding-bottom: calc(64px + env(safe-area-inset-bottom));
  }

  .desktop-back {
    display: none;
  }

  .mobile-back {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 12px;
  }

  .mobile-back-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 1px solid var(--color-border);
    border-radius: 50%;
    background: var(--color-bg-container);
    color: var(--color-text);
    font-size: 16px;
    cursor: pointer;
  }

  .mobile-back-title {
    min-width: 0;
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .desktop-actions {
    display: none;
  }

  .detail-actions-bar .bar-btn {
    flex: 1;
    height: 40px;
  }

  .detail-actions-bar .bar-more {
    height: 40px;
  }

  .detail-layout {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  /* 单列上下排布没有“旁栏跟随”场景，sticky 反而会让信息栏盖住下方内容 */
  .info-panel {
    position: static;
    padding: 12px;
  }

  .image-panel {
    min-height: 0;
    padding: 12px;
  }

  .detail-image {
    max-height: 56vh;
  }

  .pic-name {
    font-size: 20px;
    line-height: 28px;
  }

  .related {
    margin-top: 32px;
  }

  .related-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
}
</style>

<style>
/* 以图搜图弹窗在手机上接近全屏，避免 760px 固定宽度被压缩后内容溢出 */
@media (max-width: 768px) {
  .image-search-modal .ant-modal {
    top: 8px;
    max-width: calc(100vw - 16px);
    margin: 0 auto;
    padding-bottom: 0;
  }

  .image-search-modal .ant-modal-content {
    max-height: calc(100dvh - 32px);
    overflow-y: auto;
  }
}
</style>
