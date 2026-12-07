<template>
  <div class="global-header">
    <div class="header-inner">
      <!-- 品牌区：桌面用组合标志；手机端让位给导航/搜索，登录注册页仍显示图标 -->
      <div class="brand" :class="{ 'brand-auth-only': isAuthRoute }" @click="router.push('/')">
        <img class="brand-icon" :src="`${brandBase}logo-icon-light.svg`" alt="PixArk" />
        <img class="wordmark-img wordmark-compact" :src="`${brandBase}logo-wordmark-header-light.svg`" alt="PixArk.cloud" />
      </div>

      <!-- 手机端：汉堡打开左侧导航抽屉 -->
      <button
        v-if="!isAuthRoute"
        type="button"
        class="header-icon-btn header-hamburger"
        aria-label="打开导航"
        @click="drawerOpen = true"
      >
        <MenuOutlined />
      </button>

      <!-- 桌面端导航：常规项平铺，管理项收纳为下拉（管理员可见） -->
      <nav class="nav-desktop" aria-label="主导航">
        <a
          v-for="item in mainItems"
          :key="item.key"
          class="nav-link"
          :class="{ active: selectedKeys.includes(item.key) }"
          @click="doMenuClick(item.key)"
        >
          {{ item.label }}
        </a>
        <a-dropdown v-if="adminItems.length" trigger="click">
          <a class="nav-link admin-trigger" :class="{ active: isAdminRoute }">
            管理
            <DownOutlined class="admin-caret" />
          </a>
          <template #overlay>
            <a-menu>
              <a-menu-item v-for="item in adminItems" :key="item.key" @click="doMenuClick(item.key)">
                <component :is="item.icon" v-if="item.icon" />
                {{ item.label }}
              </a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
        <a class="nav-link" @click="openFeedback">反馈</a>
      </nav>

      <!-- 手机端内联搜索：直接输入，回车后在首页出结果，不跳全屏页 -->
      <div v-if="showHeaderSearch" class="header-search">
        <button type="button" class="header-search-submit" aria-label="搜索" @click="submitHeaderSearch">
          <SearchOutlined />
        </button>
        <input
          id="header-search-input"
          ref="headerSearchInputRef"
          v-model="headerSearchText"
          class="header-search-input"
          type="text"
          placeholder="搜索图片、标签…"
          enterkeyhint="search"
          @keyup.enter="submitHeaderSearch"
        />
        <button
          v-if="headerSearchText"
          type="button"
          class="header-search-clear"
          aria-label="清空搜索"
          @click="clearHeaderSearch"
        >
          <CloseCircleFilled />
        </button>
      </div>

      <!-- 手机端上传常驻入口，不把发布藏进抽屉 -->
      <button
        v-if="!isAuthRoute"
        type="button"
        class="header-icon-btn header-plus"
        aria-label="上传图片"
        @click="router.push('/add_picture')"
      >
        <PlusOutlined />
      </button>

      <div class="right">
        <!-- 触屏上 hover tooltip 会被点出来并长时间停留，手机端直接禁用 -->
        <a-tooltip :trigger="isMobile ? [] : 'hover'" :title="isMobile ? '' : themeStore.isDark ? '切换到亮色' : '切换到暗色'">
          <a-button type="text" class="icon-btn theme-btn" aria-label="切换明暗主题" @click="themeStore.toggleTheme()">
            <template #icon>
              <!-- 图标画的是“切换后的目标主题”：暗色下滑日、亮色下月亮。
                   AntDV 图标包没有太阳/月亮，用内联 SVG 避免灯泡轮廓被误认成放大镜 -->
              <svg
                v-if="themeStore.isDark"
                class="theme-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4.2" />
                <path d="M12 2.8v2.2M12 19v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.8 12h2.2M19 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
              </svg>
              <svg
                v-else
                class="theme-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M20.5 14.1A8.5 8.5 0 0 1 9.9 3.5 8.5 8.5 0 1 0 20.5 14.1Z" />
              </svg>
            </template>
          </a-button>
        </a-tooltip>
        <!-- 已登录：显示用户名下拉菜单 -->
        <a-dropdown v-if="loginUser.id">
          <a-space class="user-info">
            <a-avatar :src="loginUser.userAvatar">
              {{ loginUser.userName?.[0] ?? loginUser.userAccount?.[0] }}
            </a-avatar>
            <span class="user-name">{{ loginUser.userName ?? '无名' }}</span>
          </a-space>
          <template #overlay>
            <a-menu>
              <a-menu-item key="center" @click="router.push('/user/center')">
                <UserOutlined />
                个人中心
              </a-menu-item>
              <a-menu-item key="logout" @click="doLogout">
                <LogoutOutlined />
                退出登录
              </a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
        <!-- 未登录：白底深色字按钮；登录/注册页本身就有登录表单，不再重复放按钮 -->
        <a-button v-else-if="!isAuthRoute" class="login-btn" @click="router.push('/user/login')">登录</a-button>
      </div>
    </div>

    <!-- 手机端左侧导航：品牌、主入口、设置集中在一层 -->
    <a-drawer
      v-model:open="drawerOpen"
      placement="left"
      :width="280"
      :body-style="{ padding: '8px 16px calc(16px + env(safe-area-inset-bottom))' }"
    >
      <template #title>
        <div class="drawer-brand">
          <img class="wm-dark" :src="`${brandBase}logo-wordmark-dark.svg`" alt="PixArk.cloud" />
          <img class="wm-light" :src="`${brandBase}logo-wordmark-light.svg`" alt="" aria-hidden="true" />
        </div>
      </template>

      <nav class="drawer-nav" aria-label="主导航">
        <button
          v-for="item in drawerNavItems"
          :key="item.key"
          type="button"
          class="drawer-link"
          :class="{ active: selectedKeys.includes(item.key) }"
          @click="goFromDrawer(item.key)"
        >
          <component :is="item.icon" class="drawer-icon" />
          {{ item.label }}
        </button>
      </nav>

      <!-- 管理员专属入口：普通用户看不到，不影响主流程 -->
      <template v-if="loginUser.userRole === 'admin'">
        <div class="drawer-section-title">管理</div>
        <nav class="drawer-nav" aria-label="管理功能">
          <button
            v-for="item in drawerAdminItems"
            :key="item.key"
            type="button"
            class="drawer-link"
            :class="{ active: selectedKeys.includes(item.key) }"
            @click="goFromDrawer(item.key)"
          >
            <component :is="item.icon" class="drawer-icon" />
            {{ item.label }}
          </button>
        </nav>
      </template>

      <div class="drawer-divider"></div>

      <div class="drawer-settings">
        <button type="button" class="drawer-row" @click="openFeedbackFromDrawer">
          <MessageOutlined class="drawer-icon" />
          意见反馈
        </button>
        <div class="drawer-row drawer-row-static">
          <span class="drawer-row-label">
            <SkinOutlined class="drawer-icon" />
            明暗主题
          </span>
          <a-switch :checked="themeStore.isDark" @change="() => themeStore.toggleTheme()" />
        </div>
      </div>
    </a-drawer>

    <FeedbackModal v-model:open="feedbackOpen" />
  </div>
</template>

<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { HomeOutlined, UserOutlined, LogoutOutlined, PlusOutlined, PictureOutlined, CloudUploadOutlined, FolderOutlined, DatabaseOutlined, AuditOutlined, DownOutlined, SearchOutlined, MenuOutlined, MessageOutlined, SkinOutlined, CloseCircleFilled } from '@ant-design/icons-vue'
import FeedbackModal from '@/components/FeedbackModal.vue'
import { useLoginUserStore } from '@/stores/useLoginUserStore'
import { useThemeStore } from '@/stores/useThemeStore'
import { useMobile } from '@/composables/useMobile'
import { userLogout } from '@/api/userController'

const router = useRouter()
const route = useRoute()
const loginUserStore = useLoginUserStore()
const themeStore = useThemeStore()
const isMobile = useMobile()
const loginUser = computed(() => loginUserStore.loginUser)

// public 下的品牌素材走 BASE_URL，部署到子路径时不会断
const brandBase = `${import.meta.env.BASE_URL}brand/`

// 菜单项（管理类菜单仅管理员可见，与后端接口权限一致；「我的投稿」「我的空间」两类用户都可见）
const originItems = [
  { key: '/', label: '首页', icon: () => h(HomeOutlined) },
  // 后端 /picture/upload 已对所有登录用户放开
  { key: '/add_picture', label: '上传图片', icon: () => h(PlusOutlined) },
  { key: '/my_pictures', label: '我的投稿', icon: () => h(AuditOutlined) },
  { key: '/my_spaces', label: '我的空间', icon: () => h(FolderOutlined) },
  { key: '/admin/userManage', label: '用户管理', icon: () => h(UserOutlined), needAdmin: true },
  { key: '/admin/pictureManage', label: '图片管理', icon: () => h(PictureOutlined), needAdmin: true },
  { key: '/admin/spaceManage', label: '空间管理', icon: () => h(DatabaseOutlined), needAdmin: true },
  // 后端 /picture/upload/batch 仅管理员可用
  { key: '/admin/addPictureBatch', label: '批量创建图片', icon: () => h(CloudUploadOutlined), needAdmin: true },
]

// 根据当前登录用户过滤菜单
const menuItems = computed(() =>
  originItems.filter((item) => {
    if (item.needAdmin) {
      return loginUser.value.userRole === 'admin'
    }
    return true
  }),
)

// 桌面端分层：常规项平铺，管理项收进"管理"下拉。menuItems 已按权限过滤，
// 普通用户 adminItems 为空，下拉自然不渲染；抽屉菜单保持 menuItems 全量平铺
const mainItems = computed(() => menuItems.value.filter((item) => !item.needAdmin))
const adminItems = computed(() => menuItems.value.filter((item) => item.needAdmin))
const isAdminRoute = computed(() => route.path.startsWith('/admin'))
const isAuthRoute = computed(() => ['/user/login', '/user/register'].includes(route.path))

// 登录/注册页不展示导航、搜索和上传；其余页面手机端统一从头部进入
const showHeaderSearch = computed(() => !isAuthRoute.value)

// 搜索框与 URL 里的 searchText 双向同步；在任意页面提交都回首页出结果
const headerSearchText = ref('')
const headerSearchInputRef = ref<HTMLInputElement>()

watch(
  () => route.query.searchText,
  (value) => {
    headerSearchText.value = typeof value === 'string' ? value : ''
  },
  { immediate: true },
)

const submitHeaderSearch = () => {
  const text = headerSearchText.value.trim()
  headerSearchInputRef.value?.blur()
  router.push({ path: '/', query: text ? { searchText: text } : {} })
}

const clearHeaderSearch = () => {
  headerSearchText.value = ''
  headerSearchInputRef.value?.blur()
  router.push({ path: '/', query: {} })
}

/* ---- 意见反馈：桌面导航、手机抽屉、登录页共用同一弹窗 ---- */
const feedbackOpen = ref(false)

// ===== 手机端左侧抽屉 =====
const drawerOpen = ref(false)

const drawerNavItems = [
  { key: '/', label: '首页', icon: HomeOutlined },
  { key: '/my_pictures', label: '我的投稿', icon: AuditOutlined },
  { key: '/my_spaces', label: '我的空间', icon: FolderOutlined },
]

const drawerAdminItems = [
  { key: '/admin/userManage', label: '用户管理', icon: UserOutlined },
  { key: '/admin/pictureManage', label: '图片管理', icon: PictureOutlined },
  { key: '/admin/spaceManage', label: '空间管理', icon: DatabaseOutlined },
  { key: '/admin/addPictureBatch', label: '批量创建图片', icon: CloudUploadOutlined },
]

const goFromDrawer = (key: string) => {
  drawerOpen.value = false
  router.push(key)
}

const openFeedbackFromDrawer = () => {
  drawerOpen.value = false
  feedbackOpen.value = true
}

// 当前选中菜单（与路由同步）
// 空间详情页是「我的空间」点进去的落地页（MySpacesPage 会 replace 到 /space/:id），
// 精确匹配 route.path 会让它谁都不亮，所以先映射回菜单 key
const menuKeyOf = (path: string) => (path.startsWith('/space/') ? '/my_spaces' : path)
const selectedKeys = computed(() => [menuKeyOf(route.path)])

const openFeedback = () => {
  feedbackOpen.value = true
}

const doMenuClick = (key: string) => {
  router.push(key)
}

/** 退出登录 */
const doLogout = async () => {
  const res = await userLogout()
  if (res.data.code === 0) {
    loginUserStore.setLoginUser({ id: '', userAccount: '', userRole: 'notLogin' })
    message.success('退出登录成功')
    await router.push('/user/login')
  } else {
    message.error('退出登录失败：' + res.data.message)
  }
}
</script>

<style scoped>
/* 深色导航在亮/暗两种主题下都保持深色（品牌规范），所以颜色全部用 on-dark 令牌，不随主题翻 */
.global-header {
  height: var(--nav-height);
  background: var(--color-bg-nav);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 24px;
  height: 100%;
  max-width: var(--page-max-width);
  margin: 0 auto;
  padding: 0 24px;
}

.brand {
  display: flex;
  align-items: center;
  flex: none;
  cursor: pointer;
}

/* 手机端头部图标按钮：汉堡与上传，桌面隐藏 */
.header-icon-btn {
  display: none;
}

.wordmark-img {
  width: auto;
  display: block;
}

/* compact viewBox 353.61×92 ≈ 3.84:1，36px 高 ≈ 138px 宽，
   主字标比含 tagline 的旧版大一档；导航栏恒为深色（#111318），白色字标单版本即可 */
.wordmark-compact {
  display: block;
  height: 36px;
}

/* ---- 桌面导航链接 ---- */
.nav-desktop {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.nav-desktop::-webkit-scrollbar {
  display: none;
}

.nav-link {
  position: relative;
  flex: none;
  padding: 6px 12px;
  font-size: 14px;
  color: var(--color-text-on-dark-secondary);
  cursor: pointer;
  transition: color 0.2s ease;
}

.nav-link:hover {
  color: var(--color-text-on-dark);
}

.nav-link.active {
  color: var(--color-text-on-dark);
  font-weight: 600;
}

.nav-link.active::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: -2px;
  height: 2px;
  border-radius: 1px;
  background: #ffffff;
}

/* "管理"下拉触发器：与平铺链接同款样式，active 高亮复用 .nav-link.active 的下划线 */
.admin-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.admin-caret {
  font-size: 10px;
}

.right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  margin-left: auto;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  color: var(--color-text-on-dark-secondary);
  line-height: 1;
}

.icon-btn:hover {
  color: var(--color-text-on-dark) !important;
  background: rgba(255, 255, 255, 0.12) !important;
}

.theme-icon {
  width: 16px;
  height: 16px;
  display: block;
}

.user-info {
  display: inline-flex;
  align-items: center;
  height: 32px;
  padding: 0 6px;
  border-radius: var(--radius-sm);
  color: var(--color-text-on-dark);
  cursor: pointer;
  box-sizing: border-box;
}

.user-info:hover {
  background: rgba(255, 255, 255, 0.12);
}

.login-btn {
  background: #ffffff;
  border: none;
  color: #17191d;
  font-weight: 500;
}

.login-btn:hover,
.login-btn:focus {
  background: rgba(255, 255, 255, 0.85) !important;
  color: #17191d !important;
}

/* ---- 手机端左侧导航抽屉 ---- */
.drawer-brand {
  display: flex;
  align-items: center;
  height: 24px;
}

.drawer-brand img {
  display: block;
  height: 24px;
  width: auto;
}

/* 选择器要压过上面的 .drawer-brand img，否则两张字标会同时显示 */
.drawer-brand .wm-light {
  display: none;
}

.dark-theme .drawer-brand .wm-light {
  display: block;
}

.dark-theme .drawer-brand .wm-dark {
  display: none;
}

.drawer-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.drawer-link {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 48px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text);
  font-family: inherit;
  font-size: 15px;
  text-align: left;
  cursor: pointer;
}

.drawer-link:hover {
  background: var(--color-bg-layout);
}

.drawer-link.active {
  background: var(--color-primary-bg);
  font-weight: 600;
}

.drawer-icon {
  font-size: 16px;
  color: var(--color-text-secondary);
}

.drawer-link.active .drawer-icon {
  color: var(--color-text);
}

.drawer-section-title {
  margin: 18px 12px 6px;
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.drawer-divider {
  height: 1px;
  margin: 12px 0;
  background: var(--color-border-secondary);
}

.drawer-settings {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.drawer-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 48px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--color-text);
  font-family: inherit;
  font-size: 15px;
  text-align: left;
  cursor: pointer;
}

.drawer-row:hover {
  background: var(--color-bg-layout);
}

.drawer-row-static {
  justify-content: space-between;
  cursor: default;
}

.drawer-row-static:hover {
  background: none;
}

.drawer-row-label {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.brand-icon,
.header-search {
  display: none;
}

@media (max-width: 768px) {
  .header-inner {
    gap: 8px;
    padding: 0 12px;
  }

  /* 常规页让位给导航与搜索；登录/注册页仍用品牌图标收尾 */
  .brand {
    display: none;
  }

  .brand.brand-auth-only {
    display: flex;
  }

  .wordmark-compact {
    display: none;
  }

  .brand-icon {
    display: block;
    height: 28px;
    width: auto;
  }

  .header-icon-btn {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-text-on-dark-secondary);
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
  }

  .header-plus {
    font-size: 20px;
  }

  /* 手机端内联搜索：真输入框，回车即搜 */
  .header-search {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    gap: 4px;
    height: 36px;
    padding: 0 6px 0 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
  }

  .header-search-submit,
  .header-search-clear {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-text-on-dark-secondary);
    font-size: 15px;
    line-height: 1;
    cursor: pointer;
  }

  .header-search-clear {
    font-size: 14px;
  }

  .header-search-input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--color-text-on-dark);
    font-family: inherit;
    /* 16px 防止 iOS 聚焦时放大整页 */
    font-size: 16px;
  }

  .header-search-input::placeholder {
    color: var(--color-text-on-dark-secondary);
  }

  /* 主题切换在手机端移入"我的"/登录页，头部让位给搜索 */
  .icon-btn.theme-btn {
    display: none !important;
  }

  .nav-desktop,
  .user-name {
    display: none;
  }
}

/* 360px 以下窄屏（iPhone SE 一代等）：图标再收一档 */
@media (max-width: 360px) {
  .brand-icon {
    height: 26px;
  }
}
</style>
