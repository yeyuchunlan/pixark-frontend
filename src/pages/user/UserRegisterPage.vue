<template>
  <div class="auth-shell">
    <!-- 与登录页共用同一套分屏：左品牌氛围，右表单；移动端隐藏图片只留卡片 -->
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
        <h2 class="title">注册 PixArk<span class="title-light">.cloud</span></h2>
        <div class="desc">创建账号，开始管理你的图片与空间</div>
      </div>
      <a-form :model="formState" name="register" autocomplete="off" size="large" @finish="handleSubmit">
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
        <a-form-item
          name="checkPassword"
          :rules="[
            { required: true, message: '请再次输入密码' },
            { min: 8, message: '密码不能小于 8 位' },
          ]"
        >
          <a-input-password v-model:value="formState.checkPassword" placeholder="请再次输入密码" />
        </a-form-item>
        <div class="tips">
          已有账号？
          <RouterLink to="/user/login">去登录</RouterLink>
        </div>
        <a-form-item>
          <a-button type="primary" html-type="submit" :loading="loading" style="width: 100%">
            注册
          </a-button>
        </a-form-item>
      </a-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import PixArkLogo from '@/components/PixArkLogo.vue'
import authBg from '@/assets/hero-mountain.jpg'
import { userRegister } from '@/api/userController'

const router = useRouter()

// 表单数据（对应后端 UserRegisterRequest）
const formState = reactive<API.UserRegisterRequest>({
  userAccount: '',
  userPassword: '',
  checkPassword: '',
})

const loading = ref(false)

/** 提交注册 */
const handleSubmit = async (values: API.UserRegisterRequest) => {
  // 前端先校验两次密码一致
  if (values.userPassword !== values.checkPassword) {
    message.error('两次输入的密码不一致')
    return
  }
  loading.value = true
  try {
    const res = await userRegister(values)
    if (res.data.code === 0 && res.data.data) {
      message.success('注册成功，请登录')
      await router.push('/user/login')
    } else {
      message.error('注册失败：' + res.data.message)
    }
  } catch (e: any) {
    message.error('注册失败：' + (e?.message ?? '网络错误'))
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

/* 与登录页同一张山景、同一套品牌氛围 */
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

/* 窄屏不挤分屏：收成单卡居中，品牌图隐藏 */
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
