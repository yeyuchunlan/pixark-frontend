<template>
  <div class="auth-shell">
    <!-- 左半屏只负责品牌氛围：桌面端让登录页也像图片站，移动端整块隐藏 -->
    <div
      class="auth-visual"
      :style="{ backgroundImage: `linear-gradient(180deg, rgba(17, 19, 24, 0.18), rgba(17, 19, 24, 0.74)), url(${authBg})` }"
      aria-hidden="true"
    >
      <div class="visual-copy">
        <p class="visual-title">你的视觉宇宙</p>
        <p class="visual-en">Your Visual Universe.</p>
        <p class="visual-note">用像素，承载无限的想象。</p>
      </div>
    </div>
    <div class="auth-panel">
      <div class="brand-block">
        <PixArkLogo :size="26" class="brand-logo" />
        <h2 class="title">登录 PixArk<span class="title-light">.cloud</span></h2>
        <div class="desc">登录后管理你的图片与私有空间</div>
      </div>
      <a-form :model="formState" name="login" autocomplete="off" size="large" @finish="handleSubmit">
        <a-form-item name="userAccount" :rules="[{ required: true, message: '请输入账号' }]">
          <a-input v-model:value="formState.userAccount" placeholder="请输入账号" />
        </a-form-item>
        <a-form-item
          name="userPassword"
          :rules="[
            { required: true, message: '请输入密码' },
            { min: 8, message: '密码不能小于 8 位' },
          ]"
        >
          <a-input-password v-model:value="formState.userPassword" placeholder="请输入密码" />
        </a-form-item>
        <div class="tips">
          没有账号？
          <RouterLink to="/user/register">去注册</RouterLink>
        </div>
        <a-form-item>
          <a-button type="primary" html-type="submit" :loading="loading" style="width: 100%">
            登录
          </a-button>
        </a-form-item>
      </a-form>
      <!-- 未登录用户也能找到反馈入口 -->
      <p class="auth-help">
        遇到问题？
        <button type="button" class="auth-help-link" @click="feedbackOpen = true">意见反馈</button>
        <span class="auth-sep">·</span>
        <button type="button" class="auth-help-link" @click="onToggleTheme">
          {{ themeStore.isDark ? '切换亮色' : '切换暗色' }}
        </button>
      </p>
    </div>

    <FeedbackModal v-model:open="feedbackOpen" />
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import PixArkLogo from '@/components/PixArkLogo.vue'
import FeedbackModal from '@/components/FeedbackModal.vue'
import authBg from '@/assets/hero-mountain.jpg'
import { userLogin } from '@/api/userController'
import { useLoginUserStore } from '@/stores/useLoginUserStore'
import { useThemeStore } from '@/stores/useThemeStore'
import { toggleThemeWithReveal } from '@/utils/themeTransition'

const router = useRouter()
const route = useRoute()
const loginUserStore = useLoginUserStore()
const themeStore = useThemeStore()
const feedbackOpen = ref(false)

// 主题切换从点击位置圆形扩散开；currentTarget 必须同步取，异步后会被置空
const onToggleTheme = (event: MouseEvent) => toggleThemeWithReveal(event.currentTarget)

// 表单数据（对应后端 UserLoginRequest）
const formState = reactive<API.UserLoginRequest>({
  userAccount: '',
  userPassword: '',
})

const loading = ref(false)

/** 提交登录 */
const handleSubmit = async (values: API.UserLoginRequest) => {
  loading.value = true
  try {
    const res = await userLogin(values)
    if (res.data.code === 0 && res.data.data) {
      // 保存登录态并跳转
      loginUserStore.setLoginUser(res.data.data)
      message.success('登录成功')
      const redirect = (route.query.redirect as string) || '/'
      await router.push(redirect)
    } else {
      message.error('登录失败：' + res.data.message)
    }
  } catch (e: any) {
    message.error('登录失败：' + (e?.message ?? '网络错误'))
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.auth-shell {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(360px, 0.92fr);
  max-width: 920px;
  min-height: 540px;
  margin: 40px auto;
  overflow: hidden;
  background: var(--color-bg-container);
  border: 1px solid var(--color-border-secondary);
  border-radius: var(--radius-lg);
}

/* 构图对准山脊与湖面，和首页 Hero 用同一张图、同一套品牌氛围 */
.auth-visual {
  display: flex;
  align-items: flex-end;
  padding: 40px;
  background-position: center 42%;
  background-size: cover;
  background-repeat: no-repeat;
  color: #ffffff;
}

.visual-title {
  margin: 0;
  font-size: 30px;
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: 2px;
}

.visual-en {
  margin: 8px 0 0;
  font-size: 14px;
  letter-spacing: 1px;
  color: rgba(255, 255, 255, 0.84);
}

.visual-note {
  margin: 16px 0 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.62);
}

.auth-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 44px;
}

.brand-block {
  text-align: center;
  margin-bottom: 28px;
}

.brand-logo {
  color: var(--color-text);
}

.title {
  margin: 14px 0 6px;
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text);
}

.title-light {
  font-weight: 400;
  color: var(--color-text-tertiary);
}

.desc {
  color: var(--color-text-tertiary);
  font-size: 13px;
}

.tips {
  text-align: right;
  color: var(--color-text-tertiary);
  margin-bottom: 16px;
}

.auth-help {
  margin: 4px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.auth-help-link {
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text-secondary);
  font-family: inherit;
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.auth-sep {
  margin: 0 6px;
  color: var(--color-text-disabled);
}

/* 窄屏不挤分屏：收成原来的单卡居中，品牌图隐藏 */
@media (max-width: 900px) {
  .auth-shell {
    display: block;
    max-width: 400px;
    min-height: 0;
    margin: 24px auto;
  }

  .auth-visual {
    display: none;
  }

  .auth-panel {
    padding: 32px 28px;
  }
}

@media (max-width: 768px) {
  .auth-panel {
    padding: 28px 20px;
  }
}
</style>
