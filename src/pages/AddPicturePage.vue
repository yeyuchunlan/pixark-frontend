<template>
  <div class="add-picture-page">
    <a-card :title="pictureId ? '编辑图片' : spaceId ? '上传图片到空间' : '创建图片'">
      <a-row :gutter="[24, 24]">
        <!-- 图片上传（后端 /picture/upload 与 /picture/upload/url 登录即可使用） -->
        <!-- 左栏：编辑模式只读预览；创建模式上传（带 ?spaceId= 即上传到该空间） -->
        <a-col :xs="24" :md="10">
          <div v-if="pictureId" class="edit-preview">
            <a-image :src="picture?.url" alt="图片预览" style="max-width: 100%" />
            <div class="preview-tip">编辑模式仅修改图片信息，如需换图请删除后重新上传</div>
          </div>
          <a-tabs v-else v-model:active-key="uploadType">
            <a-tab-pane key="file" tab="文件上传">
              <PictureUpload
                ref="pictureUploadRef"
                :space-id="spaceId"
                :file="localFile"
                :saved-ids="savedIds"
                :on-file-select="onFileSelect"
                @update:uploading="fileUploading = $event"
                @update:multi="multiMode = $event"
                @select="onSelectPicture"
              />
            </a-tab-pane>
            <a-tab-pane key="url" tab="URL 上传" force-render>
              <UrlPictureUpload
                :picture="picture"
                :space-id="spaceId"
                :on-success="onUrlUploadSuccess"
                @update:uploading="urlUploading = $event"
              />
            </a-tab-pane>
          </a-tabs>
          <!-- 多张模式：记录已逐张建好，"完成"只是离开本页，未保存的信息按默认文件名留存 -->
          <a-button v-if="multiMode" block class="finish-btn" @click="finishMulti">完成</a-button>
        </a-col>
        <!-- 图片信息表单（上传图片后才展示） -->
        <a-col v-if="picture" :xs="24" :md="14">
          <a-form :model="pictureForm" layout="vertical" @finish="handleSubmit">
            <a-form-item label="图片 id" v-if="pictureId">
              <a-input :value="pictureId" disabled />
            </a-form-item>
            <a-form-item name="name" label="图片名称">
              <a-input v-model:value="pictureForm.name" placeholder="请输入图片名称" />
            </a-form-item>
            <a-form-item name="introduction" label="图片简介">
              <a-textarea
                v-model:value="pictureForm.introduction"
                placeholder="请输入图片简介"
                :auto-size="{ minRows: 2, maxRows: 5 }"
              />
            </a-form-item>
            <!-- 分类：AutoComplete 支持自由输入，同时给出候选提示 -->
            <a-form-item name="category" label="图片分类">
              <a-auto-complete
                v-model:value="pictureForm.category"
                placeholder="请输入图片分类"
                allow-clear
                :options="categoryOptions"
              />
            </a-form-item>
            <!-- 标签：mode="tags" 支持自由输入和多选 -->
            <a-form-item name="tags" label="图片标签">
              <a-select
                v-model:value="pictureForm.tags"
                mode="tags"
                placeholder="请输入图片标签"
                allow-clear
                :options="tagOptions"
              />
            </a-form-item>
            <a-form-item class="submit-item">
              <div class="submit-row">
                <a-button
                  type="primary"
                  html-type="submit"
                  class="submit-primary"
                  :loading="submitLoading"
                  :disabled="!picture?.id"
                >
                  {{ pictureId ? '保存修改' : multiMode ? '保存信息' : '创建图片' }}
                </a-button>
                <a-button
                  html-type="button"
                  :loading="aiLoading"
                  :disabled="!picture?.id || aiLoading"
                  @click="handleAiGenerateClick"
                >
                  AI 生成信息
                </a-button>
              </div>
            </a-form-item>
          </a-form>
        </a-col>
      </a-row>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import PictureUpload from '@/components/PictureUpload.vue'
import UrlPictureUpload from '@/components/UrlPictureUpload.vue'
import {
  createPictureAiInfo,
  editPicture,
  getPictureAiInfo,
  getPictureVOById,
  listPictureTagCategory,
} from '@/api/pictureController'
import { useLoginUserStore } from '@/stores/useLoginUserStore'

const route = useRoute()
const router = useRouter()
const loginUserStore = useLoginUserStore()

// 编辑场景：路由 /picture/edit/:id 携带 id
const pictureId = computed(() => route.params.id as string | undefined)
// 空间场景：/add_picture?spaceId=xxx 由空间页「+ 上传图片」跳过来，上传与额度都落到该空间
const spaceId = computed(() => (route.query.spaceId as string) || undefined)

// 上传方式：文件上传 / URL 上传
const uploadType = ref<'file' | 'url'>('file')

// 上传请求不会随路由切换中断，离开前要等它结束
const fileUploading = ref(false)
const urlUploading = ref(false)
const uploading = computed(() => fileUploading.value || urlUploading.value)

// 上传请求不会随路由切换中断；上传中直接拦住，避免用户以为没传成功而重复创建
onBeforeRouteLeave(() => {
  if (!uploading.value) {
    return true
  }
  message.warning('图片正在上传，请等待上传完成后再离开')
  return false
})

const picture = ref<API.PictureVO>()
const submitLoading = ref(false)
// 多张模式：队列 ≥2 张时由 PictureUpload 置真；保存后留在本页逐张填信息
const multiMode = ref(false)
const savedIds = ref<string[]>([])
const pictureUploadRef = ref<InstanceType<typeof PictureUpload>>()
/** 公共图库的图被非管理员编辑后会重新进入待审核，首页暂时看不到，提示要讲清这不是丢了 */
const needReReview = computed(
  () => loginUserStore.loginUser.userRole !== 'admin' && !picture.value?.spaceId,
)
/** 基础编辑（裁剪/旋转）的源文件：只有本地选中的那份能进 canvas，URL 上传拿不到字节 */
const localFile = ref<File>()

// 表单数据（对应后端 PictureEditRequest）
const pictureForm = reactive<API.PictureEditRequest>({
  id: '',
})

// 分类与标签选项
const categoryOptions = ref<{ value: string; label: string }[]>([])
const tagOptions = ref<{ value: string; label: string }[]>([])

/** 加载标签分类选项 */
const loadTagCategory = async () => {
  try {
    const res = await listPictureTagCategory()
    if (res.data.code === 0 && res.data.data) {
      categoryOptions.value = (res.data.data.categoryList ?? []).map((v) => ({ value: v, label: v }))
      tagOptions.value = (res.data.data.tagList ?? []).map((v) => ({ value: v, label: v }))
    }
  } catch {
    // 忽略，不阻塞主流程
  }
}

/** 编辑场景：加载已有图片数据 */
const loadPicture = async () => {
  if (!pictureId.value) return
  try {
    const res = await getPictureVOById({ id: pictureId.value })
    if (res.data.code === 0 && res.data.data) {
      const data = res.data.data
      picture.value = data
      pictureForm.id = data.id
      pictureForm.name = data.name
      pictureForm.introduction = data.introduction
      pictureForm.category = data.category
      pictureForm.tags = data.tags
    } else {
      message.error('获取图片信息失败：' + res.data.message)
    }
  } catch (e: any) {
    message.error('获取图片信息失败：' + (e?.message ?? '网络错误'))
  }
}

/** 上传成功：回填图片信息 */
const onUploadSuccess = (newPicture: API.PictureVO) => {
  // 换了图就停掉上一张图的 AI 轮询，避免结果回填到新图
  stopAiPolling()
  aiLoading.value = false
  picture.value = newPicture
  pictureForm.id = newPicture.id
  if (!pictureForm.name) {
    pictureForm.name = newPicture.name
  }
}

// AI 生成图片信息：提交后轮询任务，成功则回填表单
const aiLoading = ref(false)
let aiPollTimer: number | undefined

/** 停止轮询，切换图片或离开页面时调用 */
const stopAiPolling = () => {
  if (aiPollTimer !== undefined) {
    window.clearTimeout(aiPollTimer)
    aiPollTimer = undefined
  }
}

/** 轮询任务结果；只回填发起任务时的那张图，避免上传换图后结果错位 */
const pollAiInfo = (taskId: string, pictureId: number | string, elapsed: number) => {
  aiPollTimer = window.setTimeout(async () => {
    try {
      const res = await getPictureAiInfo({ taskId })
      const data = res.data.data
      if (res.data.code !== 0 || !data) {
        aiLoading.value = false
        message.error('获取生成结果失败：' + res.data.message)
        return
      }
      if (data.status === 'SUCCEEDED') {
        if (String(picture.value?.id) === String(pictureId)) {
          if (data.name) pictureForm.name = data.name
          if (data.introduction) pictureForm.introduction = data.introduction
          if (data.category) pictureForm.category = data.category
          if (data.tags?.length) pictureForm.tags = data.tags
        }
        aiLoading.value = false
        message.success('AI 已生成图片信息，可继续修改')
        return
      }
      if (data.status === 'FAILED') {
        aiLoading.value = false
        message.error(data.failReason || 'AI 生成失败，请重试')
        return
      }
      if (elapsed >= 60000) {
        aiLoading.value = false
        message.warning('AI 生成超时，请稍后重试')
        return
      }
      pollAiInfo(taskId, pictureId, elapsed + 1000)
    } catch (e: any) {
      aiLoading.value = false
      message.error('获取生成结果失败：' + (e?.message ?? '网络错误'))
    }
  }, 1000)
}

/** 提交 AI 生成任务 */
const handleAiGenerate = async () => {
  const id = picture.value?.id
  if (!id) {
    message.warning('请先上传图片')
    return
  }
  aiLoading.value = true
  try {
    const res = await createPictureAiInfo({ pictureId: id })
    if (res.data.code === 0 && res.data.data?.taskId) {
      pollAiInfo(res.data.data.taskId, id, 0)
    } else {
      aiLoading.value = false
      message.error('提交失败：' + res.data.message)
    }
  } catch (e: any) {
    aiLoading.value = false
    message.error('提交失败：' + (e?.message ?? '网络错误'))
  }
}

/** 编辑页已经有手写内容时先确认，避免误点把原内容覆盖掉；创建页直接生成 */
const handleAiGenerateClick = () => {
  if (!pictureId.value) {
    handleAiGenerate()
    return
  }
  const hasContent = Boolean(
    pictureForm.name ||
      pictureForm.introduction ||
      pictureForm.category ||
      (pictureForm.tags && pictureForm.tags.length > 0),
  )
  if (!hasContent) {
    handleAiGenerate()
    return
  }
  Modal.confirm({
    title: '覆盖当前内容？',
    content: 'AI 生成结果会替换表单里已有的名称、简介、分类和标签，保存前仍可修改。',
    okText: '覆盖',
    cancelText: '取消',
    onOk: () => handleAiGenerate(),
  })
}

const onFileSelect = (file: File | undefined) => {
  localFile.value = file
}

/** 队列点选/首张自动选中：表单整份切到该图，停掉上一张的 AI 轮询 */
const onSelectPicture = (p: API.PictureVO) => {
  stopAiPolling()
  aiLoading.value = false
  picture.value = p
  pictureForm.id = p.id
  pictureForm.name = p.name
  pictureForm.introduction = p.introduction
  pictureForm.category = p.category
  pictureForm.tags = p.tags
}

const finishMulti = () => {
  router.push(spaceId.value ? `/space/${spaceId.value}` : '/my_pictures')
}

/** URL 上传后本地文件已不是当前这张图的来源，必须清掉，否则「编辑图片」会拿旧文件覆盖新图 */
const onUrlUploadSuccess = (newPicture: API.PictureVO) => {
  localFile.value = undefined
  onUploadSuccess(newPicture)
}

/** 提交表单（编辑图片信息） */
const handleSubmit = async (values: API.PictureEditRequest) => {
  const id = picture.value?.id ?? pictureId.value
  if (!id) {
    message.warning('请先上传图片')
    return
  }
  submitLoading.value = true
  try {
    const res = await editPicture({ ...values, id })
    if (res.data.code === 0) {
      // 多张模式：保存不离开，标"已保存"后手动点下一张
      if (!pictureId.value && multiMode.value) {
        if (!savedIds.value.includes(String(id))) {
          savedIds.value.push(String(id))
        }
        // 表单值写回队列，切走再切回能加载到已保存的内容
        pictureUploadRef.value?.updatePicture({ ...picture.value, ...values })
        message.success(needReReview.value ? '已保存，审核通过后在首页展示' : '已保存，可继续编辑下一张')
        return
      }
      const successTip = !pictureId.value
        ? '图片创建成功'
        : needReReview.value
          ? '已保存，图片将重新提交审核，通过后在首页展示'
          : '图片信息已保存'
      message.success(successTip)
      // 空间上传后回到空间列表，方便继续传下一张
      if (spaceId.value) {
        router.push(`/space/${spaceId.value}`)
        return
      }
      router.push(`/picture/${id}`)
    } else {
      message.error('操作失败：' + res.data.message)
    }
  } catch (e: any) {
    message.error('操作失败：' + (e?.message ?? '网络错误'))
  } finally {
    submitLoading.value = false
  }
}

onMounted(() => {
  loadTagCategory()
  loadPicture()
})

onUnmounted(stopAiPolling)
</script>

<style scoped>
.add-picture-page {
  max-width: 960px;
  margin: 0 auto;
}

.edit-preview {
  text-align: center;
}

.preview-tip {
  margin-top: 8px;
  color: var(--color-text-tertiary);
  font-size: 12px;
}

.finish-btn {
  margin-top: 12px;
}

.submit-row {
  display: flex;
  gap: 8px;
}

@media (max-width: 768px) {
  .add-picture-page :deep(.ant-card-body) {
    padding: 16px;
  }

  /* 信息表单较长，提交入口吸底，滚到哪里都能点到 */
  .submit-item {
    position: sticky;
    bottom: calc(8px + env(safe-area-inset-bottom));
    z-index: 10;
    margin-top: 4px;
    padding: 10px 0;
    background: var(--color-bg-container);
  }

  .submit-primary {
    flex: 1;
  }
}
</style>
