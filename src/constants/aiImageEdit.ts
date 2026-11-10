/** AI 图片编辑（单提示框）前端常量 */

/** 轮询间隔（毫秒） */
export const AI_EDIT_POLL_INTERVAL_MS = 2000
/** 最多轮询次数，2s × 90 = 3 分钟，给提示词增强和思考模式留时间 */
export const AI_EDIT_POLL_MAX_TIMES = 90

/** 提示词最大长度，与后端 ai-image-edit.prompt-max-length 一致 */
export const AI_EDIT_PROMPT_MAX_LENGTH = 800
/** 排除内容最大长度，模型限制 500 */
export const AI_EDIT_NEGATIVE_PROMPT_MAX_LENGTH = 500

/** 输入图宽高下限/上限（像素），与后端 validPictureForAi 一致 */
export const AI_EDIT_MIN_SIDE_PIXEL = 512
export const AI_EDIT_MAX_SIDE_PIXEL = 4096

export const AI_EDIT_TASK_STATUS = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  SUCCEEDED: 'SUCCEEDED',
  FAILED: 'FAILED',
  CANCELED: 'CANCELED',
  UNKNOWN: 'UNKNOWN',
} as const

/** 高级设置 localStorage key */
export const AI_EDIT_ADVANCED_STORAGE_KEY = 'pixark:aiEdit:advanced'

export interface AiEditAdvancedSettings {
  promptExtend: boolean
  enableThinking: boolean
  negativePrompt: string
}

export const AI_EDIT_ADVANCED_DEFAULTS: AiEditAdvancedSettings = {
  promptExtend: true,
  enableThinking: true,
  negativePrompt: '',
}