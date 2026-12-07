<template>
  <a-modal
    :open="open"
    title="分享图片"
    :footer="null"
    :width="modalWidth"
    wrap-class-name="share-modal-wrap"
    @cancel="close"
  >
    <div class="share-body">
      <div class="card-shell">
        <img
          v-if="cardUrl"
          :src="cardUrl"
          alt="PixArk 云图库分享卡片"
          class="share-card"
        />
        <div v-else class="card-loading">
          {{ generating ? '正在生成分享图…' : '分享图生成失败，可直接复制下方链接' }}
        </div>
      </div>

      <div class="link-box" :title="url">
        <input
          class="link-text"
          :value="url"
          readonly
          aria-label="分享链接"
          @focus="selectLink"
        />
        <button type="button" class="copy-btn" @click="doCopy">复制链接</button>
      </div>

      <a-button
        block
        type="primary"
        class="save-btn"
        :loading="saving"
        :disabled="!cardBlob"
        @click="saveCard"
      >
        保存分享图
      </a-button>

      <p class="share-hint">扫码可打开图片详情；保存后可作为一张图片直接分享。</p>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { message } from 'ant-design-vue'
import { saveAs } from 'file-saver'
import QRCode from 'qrcode'
import { onBeforeUnmount, ref, watch } from 'vue'
import { copyText } from '@/utils'
import mountainBg from '@/assets/hero-mountain.jpg'

interface Props {
  open: boolean
  /** 分享链接 */
  url: string
  /** 被分享的图片，用于把作品本体画进分享卡 */
  picture?: API.PictureVO
}

const props = defineProps<Props>()
const emit = defineEmits(['update:open'])

const modalWidth = 'min(600px, 92vw)'
const brandImage = `${import.meta.env.BASE_URL}brand/og-card.jpg`
const logoImage = `${import.meta.env.BASE_URL}brand/logo-wordmark-share-dark.svg`

// 卡片纸面调色板：暖白底 + 石墨字 + 浅灰分隔，黑白品牌但不用死白
const PAPER = '#FAF9F7'
const INK = '#17191D'
const MUTED = '#737780'
const HAIR = '#E6E4E0'
// 2× 渲染保证导出高清；所有坐标仍按逻辑像素写
const SCALE = 2
// 字标 viewBox 高 92：LOGO_H 按 92/68 放大，保持图标在卡片上的视觉尺寸与旧版一致
const LOGO_RATIO = 353.61 / 92
const LOGO_H = 54
const LOGO_W = LOGO_H * LOGO_RATIO

const generating = ref(false)
const saving = ref(false)
const cardUrl = ref('')
const cardBlob = ref<Blob | null>(null)

let cardObjectUrl: string | null = null
let generation = 0

const close = () => {
  emit('update:open', false)
}

const selectLink = (event: Event) => {
  ;(event.target as HTMLInputElement).select()
}

const doCopy = async () => {
  try {
    await copyText(props.url)
    message.success('链接已复制')
  } catch {
    message.error('复制失败，请选中链接手动复制')
  }
}

const loadImage = (src: string, anonymous = false) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    // 远程图必须带 CORS 声明，否则画布被污染、toBlob 保存失败
    if (anonymous) image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`图片加载失败：${src}`))
    image.src = src
  })

// SVG 只有 viewBox 没有宽高，直接 drawImage 光栅化分辨率不可控；
// 注入目标像素尺寸后再加载，放大导出才不糊
const loadLogo = async (pixelWidth: number, pixelHeight: number) => {
  const svg = await (await fetch(logoImage)).text()
  const sized = svg.replace('<svg ', `<svg width="${pixelWidth}" height="${pixelHeight}" `)
  const blobUrl = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
  try {
    return await loadImage(blobUrl)
  } finally {
    URL.revokeObjectURL(blobUrl)
  }
}

const traceRoundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 按宽度换行，最多 maxLines 行，末行超长加省略号 */
const wrapText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
) => {
  const lines: string[] = []
  let rest = text
  while (rest.length && lines.length < maxLines) {
    if (ctx.measureText(rest).width <= maxWidth) {
      lines.push(rest)
      break
    }
    if (lines.length === maxLines - 1) {
      let last = rest
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1)
      }
      lines.push(`${last}…`)
      break
    }
    let cut = rest.length
    while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxWidth) {
      cut -= 1
    }
    lines.push(rest.slice(0, cut))
    rest = rest.slice(cut)
  }
  return lines
}

const buildShareCard = async () => {
  const current = ++generation
  if (!props.url) {
    return
  }

  generating.value = true
  cardBlob.value = null
  if (cardObjectUrl) {
    URL.revokeObjectURL(cardObjectUrl)
    cardObjectUrl = null
  }
  cardUrl.value = ''

  try {
    const pic = props.picture
    const heroSrc = pic?.url || pic?.thumbnailUrl
    // quiet zone 用纸面色而非纯白，二维码白边和卡片底自然衔接
    const qrDataUrl = await QRCode.toDataURL(props.url, {
      width: 420,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: INK, light: PAPER },
    })
    if (current !== generation) {
      return
    }

    // 作品图加载失败（网络/CORS）时回退品牌横幅，保证保存仍可用
    let hero: HTMLImageElement | null = null
    if (heroSrc) {
      try {
        hero = await loadImage(heroSrc, true)
      } catch {
        hero = null
      }
    }
    const brand = hero ? null : await loadImage(brandImage)
    const qr = await loadImage(qrDataUrl)
    const mountain = await loadImage(mountainBg).catch(() => null)
    const logo = await loadLogo(LOGO_W * SCALE, LOGO_H * SCALE)
    if (current !== generation) {
      return
    }

    // 同一套规范按作品比例自适应：横卡舒展、竖卡纵向，不用固定容器比例硬套
    const ratio = hero ? hero.width / hero.height : 16 / 9
    const landscape = ratio >= 1.4
    const cardWidth = landscape ? 1200 : 900
    const padding = 48
    const imageHeight = Math.min(
      Math.max(cardWidth / ratio, landscape ? 420 : 560),
      landscape ? 720 : 1080,
    )

    const author = pic?.user?.userName
    const titleText = pic?.name
      ? author
        ? `${pic.name} · ${author}`
        : pic.name
      : 'PixArk 云图库'

    const canvas = document.createElement('canvas')
    const probe = canvas.getContext('2d')
    if (!probe) {
      throw new Error('无法创建画布')
    }
    probe.font = '600 34px "PingFang SC", "Microsoft YaHei", sans-serif'
    const titleLines = wrapText(probe, titleText, cardWidth - padding * 2, 2)

    const fontFamily = '"PingFang SC", "Microsoft YaHei", sans-serif'
    const lineHeight = 46
    const qrSize = 150
    const titleTop = imageHeight + 56
    const qrRowY = titleTop + titleLines.length * lineHeight + 28
    const linkX = padding + qrSize + 56
    const brandBandTop = qrRowY + qrSize + 36
    const brandBandHeight = 96
    const cardHeight = landscape ? qrRowY + qrSize + 48 : brandBandTop + brandBandHeight
    const linkMaxWidth = landscape
      ? cardWidth - linkX - padding - LOGO_W - 24
      : cardWidth - linkX - padding

    canvas.width = cardWidth * SCALE
    canvas.height = cardHeight * SCALE
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('无法创建画布')
    }
    ctx.scale(SCALE, SCALE)

    traceRoundRect(ctx, 0, 0, cardWidth, cardHeight, 24)
    ctx.clip()
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, cardWidth, cardHeight)

    if (hero) {
      // 作品完整可见（contain），不裁切；空隙留给暖白底，不做模糊填充
      const fit = Math.min(cardWidth / hero.width, imageHeight / hero.height)
      const fw = hero.width * fit
      const fh = hero.height * fit
      ctx.drawImage(hero, (cardWidth - fw) / 2, (imageHeight - fh) / 2, fw, fh)
    } else if (brand) {
      const cover = Math.max(cardWidth / brand.width, imageHeight / brand.height)
      const bw = brand.width * cover
      const bh = brand.height * cover
      ctx.drawImage(brand, (cardWidth - bw) / 2, (imageHeight - bh) / 2, bw, bh)
    }

    // 淡山纹水印：复用首页同款山影，只取山脊一段并向左上渐隐，避免生硬灰块
    if (mountain) {
      const dw = landscape ? 520 : 420
      const dh = landscape ? 170 : brandBandHeight
      const dx = cardWidth - dw
      const dy = landscape ? cardHeight - dh : brandBandTop
      const off = document.createElement('canvas')
      off.width = dw * SCALE
      off.height = dh * SCALE
      const octx = off.getContext('2d')
      if (octx) {
        octx.scale(SCALE, SCALE)
        const sy = mountain.height * 0.18
        const sh = mountain.height * 0.62
        octx.drawImage(mountain, 0, sy, mountain.width, sh, 0, 0, dw, dh)
        octx.globalCompositeOperation = 'destination-in'
        const fade = octx.createLinearGradient(0, 0, dw, dh)
        fade.addColorStop(0, 'rgba(0,0,0,0)')
        fade.addColorStop(0.55, 'rgba(0,0,0,0.5)')
        fade.addColorStop(1, 'rgba(0,0,0,1)')
        octx.fillStyle = fade
        octx.fillRect(0, 0, dw, dh)
        ctx.globalAlpha = 0.1
        ctx.drawImage(off, dx, dy, dw, dh)
        ctx.globalAlpha = 1
      }
    }

    ctx.fillStyle = INK
    ctx.font = `600 34px ${fontFamily}`
    titleLines.forEach((line, i) => {
      ctx.fillText(line, padding, titleTop + i * lineHeight)
    })

    ctx.drawImage(qr, padding, qrRowY, qrSize, qrSize)
    ctx.strokeStyle = HAIR
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(padding + qrSize + 28, qrRowY)
    ctx.lineTo(padding + qrSize + 28, qrRowY + qrSize)
    ctx.stroke()

    ctx.fillStyle = MUTED
    ctx.font = `400 24px ${fontFamily}`
    ctx.fillText('扫码查看完整作品', linkX, qrRowY + 34)
    ctx.font = `400 22px ${fontFamily}`
    const urlLines = wrapText(ctx, props.url.replace(/^https?:\/\//, ''), linkMaxWidth, 2)
    urlLines.forEach((line, i) => {
      ctx.fillText(line, linkX, qrRowY + 76 + i * 30)
    })

    if (landscape) {
      ctx.drawImage(logo, cardWidth - padding - LOGO_W, qrRowY + qrSize - LOGO_H, LOGO_W, LOGO_H)
    } else {
      ctx.strokeStyle = HAIR
      ctx.beginPath()
      ctx.moveTo(0, brandBandTop)
      ctx.lineTo(cardWidth, brandBandTop)
      ctx.stroke()
      ctx.drawImage(logo, padding, brandBandTop + (brandBandHeight - LOGO_H) / 2, LOGO_W, LOGO_H)
    }

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png')
    })
    if (!blob) {
      throw new Error('分享图生成失败')
    }
    if (current !== generation) {
      return
    }

    cardObjectUrl = URL.createObjectURL(blob)
    cardUrl.value = cardObjectUrl
    cardBlob.value = blob
  } catch {
    if (current === generation) {
      message.error('分享图生成失败，可直接复制下方链接')
    }
  } finally {
    if (current === generation) {
      generating.value = false
    }
  }
}

const saveCard = () => {
  if (!cardBlob.value) {
    return
  }
  saving.value = true
  try {
    saveAs(cardBlob.value, `pixark-share-${Date.now()}.png`)
    message.success('分享图已保存')
  } catch {
    message.error('保存失败，请重试')
  } finally {
    saving.value = false
  }
}

watch(
  () => [props.open, props.url, props.picture?.url] as const,
  ([open]) => {
    if (open) {
      void buildShareCard()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  generation += 1
  if (cardObjectUrl) {
    URL.revokeObjectURL(cardObjectUrl)
  }
})
</script>

<style scoped>
.share-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 4px 0 0;
}

.card-shell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 220px;
  overflow: hidden;
  border: 1px solid #e6e4e0;
  border-radius: 12px;
  background: #ffffff;
  line-height: 0;
}

.share-card {
  display: block;
  width: 100%;
  height: auto;
}

.card-loading {
  padding: 70px 16px;
  color: #8a8f98;
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}

.link-box {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 42px;
  padding: 0 4px 0 14px;
  border: 1px solid #e6e4e0;
  border-radius: 8px;
  background: #ffffff;
}

.link-text {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  overflow: hidden;
  border: none;
  outline: none;
  background: transparent;
  color: #4a4f58;
  font-family: inherit;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.copy-btn {
  flex: none;
  height: 34px;
  padding: 0 14px;
  border: none;
  border-radius: 6px;
  background: #17191d;
  color: #ffffff;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.copy-btn:hover {
  opacity: 0.82;
}

.copy-btn:focus-visible {
  outline: 2px solid #17191d;
  outline-offset: 2px;
}

.save-btn.ant-btn-primary {
  height: 44px;
  border-color: #17191d;
  background: #17191d;
  color: #ffffff;
  font-size: 14px;
}

.save-btn.ant-btn-primary:not(:disabled):hover {
  border-color: #17191d;
  background: #17191d;
  opacity: 0.85;
  color: #ffffff;
}

.share-hint {
  margin: 0;
  color: #8a8f98;
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .copy-btn {
    transition: none;
  }
}
</style>

<style>
/* 分享卡是亮色纸面产物，弹窗在暗色主题下也保持纸面亮色，像打印预览 */
.share-modal-wrap .ant-modal-content {
  background: #faf9f7;
  color: #17191d;
}

.share-modal-wrap .ant-modal-header {
  background: transparent;
}

.share-modal-wrap .ant-modal-title {
  color: #17191d;
}

.share-modal-wrap .ant-modal-close {
  color: #737780;
}
</style>