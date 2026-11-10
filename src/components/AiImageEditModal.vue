<template>
  <a-modal
    :open="open"
    title="AI 图片编辑"
    width="760px"
    :mask-closable="false"
    @update:open="(value: boolean) => emit('update:open', value)"
  >
    <a-row :gutter="16">
      <a-col :xs="24" :md="12">
        <div class="pane-title">原图</div>
        <div class="pane">
          <img :src="picture.url" :alt="picture.name" class="pane-img" />
        </div>
      </a-col>
      <a-col :xs="24" :md="12">
        <div class="pane-title">编辑结果</div>
        <div class="pane">
          <img v-if="resultImageUrl" :src="resultImageUrl" alt="AI 编辑结果" class="pane-img" />
          <div v-else class="pane-empty">{{ resultPlaceholder }}</div>
        </div>
      </a-col>
    </a-row>

    <a-alert v-if="errorText" type="error" show-icon class="status-alert" :message="errorText" />
    <a-alert v-else-if="phase === 'polling'" type="info" show-icon class="status-alert">
      <template #message>
        {{ statusText }}，已等待 {{ waitedSeconds }} 秒（通常 30~90 秒出图，排队时更久）
      </template>
    </a-alert>

    <a-form layout="vertical" class="edit-form">
      <a-form-item label="提示词" required>
        <a-textarea
          v-model:value="formData.prompt"
          :maxlength="AI_EDIT_PROMPT_MAX_LENGTH"
          :auto-size="{ minRows: 3, maxRows: 6 }"
          :disabled="formDisabled"
          show-count
          placeholder="例如：把背景换成海边日落，人物保持不变"
        />
      </a-form-item>

      <a-collapse v-model:activeKey="advancedActiveKey" ghost class="advanced-collapse">
        <a-collapse-panel key="advanced" header="高级设置">
          <a-form-item label="提示词增强">
            <div class="switch-row">
              <a-switch v-model:checked="advanced.promptExtend" :disabled="formDisabled" />
              <span class="field-tip">短提示词自动补全细节</span>
            </div>
          </a-form-item>
          <a-form-item label="高质量模式（更慢）">
            <div class="switch-row">
              <a-switch
                v-model:checked="advanced.enableThinking"
                :disabled="formDisabled || !advanced.promptExtend"
              />
              <span class="field-tip">
                {{ advanced.promptExtend ? '先思考再出图，细节更好' : '需先开启提示词增强' }}
              </span>
            </div>
          </a-form-item>
          <a-form-item label="排除内容（可选）">
            <a-textarea
              v-model:value="advanced.negativePrompt"
              :maxlength="AI_EDIT_NEGATIVE_PROMPT_MAX_LENGTH"
              :auto-size="{ minRows: 2, maxRows: 3 }"
              :disabled="formDisabled"
              show-count
              placeholder="例如：水印、文字、模糊"
            />
          </a-form-item>
        </a-collapse-panel>
      </a-collapse>

      <a-form-item label="图片名称">
        <a-input v-model:value="formData.picName" placeholder="留空自动生成" :disabled="formDisabled" />
      </a-form-item>
    </a-form>

    <template #footer>
      <div class="footer">
        <div class="footer-tips">
          <span class="quota-tip">{{ quotaTip }}</span>
          <span v-if="phase === 'success' && !allowReplace" class="quota-tip">
            公共图库的图片不支持覆盖，如需替换请另存为新图后删除原图
          </span>
        </div>
        <a-space wrap>
          <a-button :disabled="savingMode !== ''" @click="emit('update:open', false)">关闭</a-button>
          <a-button v-if="phase === 'success'" :disabled="savingMode !== ''" @click="backToForm">
            重新调整
          </a-button>
          <a-popconfirm
            v-if="phase === 'success' && allowReplace"
            title="覆盖后原图文件会被删除且不可恢复，确定吗？"
            ok-text="确定覆盖"
            cancel-text="取消"
            @confirm="doSave(true)"
          >
            <a-button :loading="savingMode === 'replace'" :disabled="savingMode === 'new'">覆盖原图</a-button>
          </a-popconfirm>
          <a-button
            v-if="phase === 'success'"
            type="primary"
            :loading="savingMode === 'new'"
            :disabled="savingMode === 'replace'"
            @click="doSave(false)"
          >
            保存为新图片
          </a-button>
          <a-button v-if="phase === 'polling'" type="primary" loading disabled>{{ statusText }}</a-button>
          <a-button
            v-else-if="phase === 'failed' && taskId"
            type="primary"
            :loading="querying"
            @click="requeryTask"
          >
            查询进度
          </a-button>
          <a-button
            v-else-if="phase !== 'success'"
            type="primary"
            :loading="creating"
            :disabled="createDisabled"
            @click="doCreateTask"
          >
            {{ phase === 'failed' ? '重新生成' : '生成' }}
          </a-button>
          <a-button v-if="phase === 'failed' && taskId" @click="backToForm">重新提交</a-button>
        </a-space>
      </div>
    </template>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import {
  createAiImageEditTask,
  getAiImageEditQuota,
  getAiImageEditTask,
  saveAiImageEditResult,
} from '@/api/pictureController'
import {
  AI_EDIT_ADVANCED_DEFAULTS,
  AI_EDIT_ADVANCED_STORAGE_KEY,
  AI_EDIT_MAX_SIDE_PIXEL,
  AI_EDIT_MIN_SIDE_PIXEL,
  AI_EDIT_NEGATIVE_PROMPT_MAX_LENGTH,
  AI_EDIT_POLL_INTERVAL_MS,
  AI_EDIT_POLL_MAX_TIMES,
  AI_EDIT_PROMPT_MAX_LENGTH,
  AI_EDIT_TASK_STATUS,
  type AiEditAdvancedSettings,
} from '@/constants/aiImageEdit'

type EditPhase = 'idle' | 'polling' | 'success' | 'failed'

const props = withDefaults(
  defineProps<{
    open: boolean
    picture: API.PictureVO
    /**
     * 是否允许覆盖原图。公共图库传 false：覆盖会把一张已过审的公开内容原地换掉并打回待审核，
     * 而首页列表有 5~10 分钟缓存，期间会出现"列表还是旧图、点进详情是新图"的错位
     */
    allowReplace?: boolean
  }>(),
  { allowReplace: true },
)

const emit = defineEmits<{
  (e: 'update:open', open: boolean): void
  (e: 'saved', payload: { picture?: API.PictureVO; replaced: boolean }): void
}>()

const phase = ref<EditPhase>('idle')
const formData = reactive({
  prompt: '',
  picName: '',
})
const advanced = reactive<AiEditAdvancedSettings>({ ...AI_EDIT_ADVANCED_DEFAULTS })
const advancedActiveKey = ref<string[]>([])

const taskId = ref('')
const statusText = ref('排队中')
const errorText = ref('')
const resultImageUrl = ref('')
const pollTimes = ref(0)
const creating = ref(false)
const querying = ref(false)
const savingMode = ref<'' | 'new' | 'replace'>('')
const quota = ref<API.AiImageEditQuotaVO>()

let timerId: number | undefined

const formDisabled = computed(() => phase.value === 'polling')
const waitedSeconds = computed(() => Math.round(pollTimes.value * (AI_EDIT_POLL_INTERVAL_MS / 1000)))
const quotaUsedUp = computed(() => (quota.value?.remaining ?? -1) === 0)
const createDisabled = computed(() => quotaUsedUp.value || !props.picture.id || !formData.prompt.trim())
const quotaTip = computed(() => {
  if (!quota.value) return '剩余额度：未知'
  const remaining = quota.value.remaining ?? 0
  if (remaining === 0) return '额度已用完，请联系管理员发放'
  const base = `剩余额度 ${remaining} 次`
  return phase.value === 'idle' || phase.value === 'failed' ? `${base}，每次生成消耗 1 次` : base
})
const resultPlaceholder = computed(() => {
  if (phase.value === 'polling') return '生成中…'
  if (phase.value === 'failed') return '本次未生成结果'
  return '输入提示词后点击「生成」开始 AI 编辑'
})

/** 高级设置存 localStorage，改一次下次默认沿用 */
const loadAdvanced = () => {
  try {
    const raw = localStorage.getItem(AI_EDIT_ADVANCED_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    advanced.promptExtend = parsed.promptExtend ?? AI_EDIT_ADVANCED_DEFAULTS.promptExtend
    advanced.enableThinking = parsed.enableThinking ?? AI_EDIT_ADVANCED_DEFAULTS.enableThinking
    advanced.negativePrompt = parsed.negativePrompt ?? AI_EDIT_ADVANCED_DEFAULTS.negativePrompt
  } catch {
    // 解析失败就用默认值，不阻塞弹窗
  }
}
loadAdvanced()
watch(
  advanced,
  () => {
    try {
      localStorage.setItem(AI_EDIT_ADVANCED_STORAGE_KEY, JSON.stringify(advanced))
    } catch {
      // 隐私模式等写入失败时忽略
    }
  },
  { deep: true },
)

const stopPolling = () => {
  if (timerId !== undefined) {
    clearTimeout(timerId)
    timerId = undefined
  }
}

const fetchQuota = async () => {
  try {
    const res = await getAiImageEditQuota()
    quota.value = res.data.data
  } catch {
    // 额度仅用于展示，取不到时不拦截用户操作，提交任务时后端仍会校验
    quota.value = undefined
  }
}

/**
 * 处理一次查询结果
 * @returns 任务是否已结束（成功或失败），结束则停止轮询
 */
const applyTask = (task?: API.AiImageEditTaskVO): boolean => {
  if (!task) return false
  const status = task.taskStatus
  if (status === AI_EDIT_TASK_STATUS.SUCCEEDED && task.imageUrl) {
    stopPolling()
    resultImageUrl.value = task.imageUrl
    errorText.value = ''
    phase.value = 'success'
    if (!props.open) {
      message.success('AI 编辑完成，打开弹窗即可查看结果')
    }
    return true
  }
  if (status === AI_EDIT_TASK_STATUS.FAILED || status === AI_EDIT_TASK_STATUS.CANCELED) {
    stopPolling()
    errorText.value = (task.failReason || '任务失败，请调整提示词后重试') + '（本次消耗的额度已退还）'
    phase.value = 'failed'
    // 后端在返回失败状态时已退还额度，刷新一次让上面的余量对上
    fetchQuota()
    return true
  }
  statusText.value = task.statusText || '处理中'
  return false
}

const schedulePoll = () => {
  stopPolling()
  timerId = window.setTimeout(runPoll, AI_EDIT_POLL_INTERVAL_MS)
}

const runPoll = async () => {
  timerId = undefined
  if (phase.value !== 'polling' || !taskId.value) return
  pollTimes.value += 1
  try {
    const res = await getAiImageEditTask({ taskId: taskId.value })
    if (applyTask(res.data.data)) return
  } catch (e: any) {
    stopPolling()
    errorText.value = '查询进度失败：' + (e?.message ?? '网络异常')
    phase.value = 'failed'
    return
  }
  if (pollTimes.value >= AI_EDIT_POLL_MAX_TIMES) {
    errorText.value = `已等待 ${waitedSeconds.value} 秒仍未出结果，任务可能仍在排队，可点「查询进度」继续确认`
    phase.value = 'failed'
    return
  }
  schedulePoll()
}

const startPolling = (id: string) => {
  taskId.value = id
  statusText.value = '排队中'
  pollTimes.value = 0
  errorText.value = ''
  resultImageUrl.value = ''
  phase.value = 'polling'
  schedulePoll()
}

const buildCreatePayload = (): API.AiImageEditCreateRequest => ({
  pictureId: props.picture.id,
  prompt: formData.prompt.trim(),
  promptExtend: advanced.promptExtend,
  // 增强关闭时思考模式不生效，显式传 false 与后端行为一致
  enableThinking: advanced.promptExtend && advanced.enableThinking,
  negativePrompt: advanced.negativePrompt.trim() || undefined,
})

/** 返回错误文案表示本地拦下，空串表示可以继续提交 */
const validateForm = (): string => {
  // 尺寸不合规时后端必然拒绝，先在本地挡掉，省一次必失败的往返
  const { picWidth, picHeight } = props.picture
  const badSize =
    !picWidth ||
    !picHeight ||
    picWidth < AI_EDIT_MIN_SIDE_PIXEL ||
    picWidth > AI_EDIT_MAX_SIDE_PIXEL ||
    picHeight < AI_EDIT_MIN_SIDE_PIXEL ||
    picHeight > AI_EDIT_MAX_SIDE_PIXEL
  if (badSize) {
    return `这张图 ${picWidth || '?'}×${picHeight || '?'}，AI 编辑要求宽高均在 ${AI_EDIT_MIN_SIDE_PIXEL}~${AI_EDIT_MAX_SIDE_PIXEL} 像素之间`
  }
  if (!formData.prompt.trim()) return '请先描述你想要的修改'
  return ''
}

const doCreateTask = async () => {
  if (!props.picture.id) {
    message.error('图片 id 不存在')
    return
  }
  const invalidMessage = validateForm()
  if (invalidMessage) {
    message.warning(invalidMessage)
    return
  }
  errorText.value = ''
  creating.value = true
  try {
    const res = await createAiImageEditTask(buildCreatePayload())
    await fetchQuota()
    const created = res.data.data
    if (!created?.taskId) {
      errorText.value = '任务创建失败：未返回任务 id'
      phase.value = 'failed'
      return
    }
    startPolling(created.taskId)
  } catch (e: any) {
    // 拦截器已把业务错误码转成 reject，这里统一展示后端返回的中文提示
    const tip = '提交失败：' + (e?.message ?? '网络异常')
    errorText.value = tip
    phase.value = 'failed'
    // 文案与上次完全相同时 Vue 不重绘常驻 alert，用户会以为没点上，所以再弹一条 toast
    message.error(tip)
  } finally {
    creating.value = false
  }
}

/** 轮询超时后手动续查，避免用户误以为要重新提交而再消耗一次额度 */
const requeryTask = async () => {
  if (!taskId.value) return
  querying.value = true
  try {
    const res = await getAiImageEditTask({ taskId: taskId.value })
    if (applyTask(res.data.data)) return
    startPolling(taskId.value)
  } catch (e: any) {
    message.error('查询进度失败：' + (e?.message ?? '网络异常'))
  } finally {
    querying.value = false
  }
}

const doSave = async (replace: boolean) => {
  if (!taskId.value || savingMode.value) return
  savingMode.value = replace ? 'replace' : 'new'
  try {
    const res = await saveAiImageEditResult({
      taskId: taskId.value,
      picName: formData.picName.trim() || undefined,
      replace,
    })
    message.success(replace ? '已覆盖原图' : '已保存为新图片')
    emit('saved', { picture: res.data.data, replaced: replace })
    backToForm()
    emit('update:open', false)
  } catch (e: any) {
    message.error('保存失败：' + (e?.message ?? '网络异常'))
  } finally {
    savingMode.value = ''
  }
}

const backToForm = () => {
  stopPolling()
  taskId.value = ''
  resultImageUrl.value = ''
  errorText.value = ''
  pollTimes.value = 0
  phase.value = 'idle'
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      // 失败态不该跨开关残留：提交失败说明参数本身不合法，重开只该看到干净的表单
      if (phase.value === 'failed') backToForm()
      fetchQuota()
    }
  },
  { immediate: true },
)

// 弹窗实例会被复用（空间页切换图片），换图后旧任务结果已不属于这张图
watch(
  () => props.picture.id,
  () => {
    backToForm()
  },
)

onBeforeUnmount(stopPolling)
</script>

<style scoped>
.pane-title {
  margin-bottom: 8px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.pane {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 260px;
  border: 1px solid var(--color-border-secondary);
  border-radius: 6px;
  background: var(--color-bg-subtle);
  overflow: hidden;
}

.pane-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.pane-empty {
  padding: 0 16px;
  color: var(--color-text-placeholder);
  font-size: 13px;
  text-align: center;
}

.status-alert {
  margin-top: 16px;
}

.edit-form {
  margin-top: 16px;
}

.advanced-collapse {
  margin-bottom: 8px;
}

.advanced-collapse :deep(.ant-collapse-header) {
  padding: 4px 0 !important;
  color: var(--color-text-secondary) !important;
  font-size: 13px;
}

.advanced-collapse :deep(.ant-collapse-content-box) {
  padding: 8px 0 0 !important;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.field-tip {
  color: var(--color-text-tertiary);
  font-size: 12px;
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.footer-tips {
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: left;
}

.quota-tip {
  color: var(--color-text-tertiary);
  font-size: 12px;
}
</style>