import { createRouter, createWebHistory } from 'vue-router'
import { readHomeFeed } from '@/utils/homeFeedCache'
import { markRouteRendered } from '@/utils/navSession'
import HomePage from '@/pages/HomePage.vue'
import NoAuthPage from '@/pages/NoAuthPage.vue'

// 除首页外全部懒加载：管理端页面与图表库不进入首屏主包，移动端首屏更轻
const UserLoginPage = () => import('@/pages/user/UserLoginPage.vue')
const UserRegisterPage = () => import('@/pages/user/UserRegisterPage.vue')
const UserCenterPage = () => import('@/pages/user/UserCenterPage.vue')
const UserManagePage = () => import('@/pages/admin/UserManagePage.vue')
const PictureManagePage = () => import('@/pages/admin/PictureManagePage.vue')
const AddPictureBatchPage = () => import('@/pages/admin/AddPictureBatchPage.vue')
const SpaceManagePage = () => import('@/pages/admin/SpaceManagePage.vue')
const AddPicturePage = () => import('@/pages/AddPicturePage.vue')
const PictureDetailPage = () => import('@/pages/PictureDetailPage.vue')
const MySpacesPage = () => import('@/pages/MySpacesPage.vue')
const MyPicturesPage = () => import('@/pages/MyPicturesPage.vue')
const SpaceDetailPage = () => import('@/pages/SpaceDetailPage.vue')

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // 不配的话 push 跳转不重置滚动：从首页深处点图，详情页会停在半截甚至页底。
  // 但 history.state 里的 scroll 会跨刷新保留，而全站只有首页有内存快照（homeFeedCache）能接住旧偏移：
  // 其余页面返回/刷新后都是重新拉第一页，旧偏移打不到会被浏览器钳到页底，
  // 触底哨兵随即触发无限滚动一路加载。没有对得上的快照就回顶部。
  scrollBehavior(to, from, savedPosition) {
    // 首页内部的搜索/筛选/?focus：页面自己已经平滑回顶，这里再回一次会把动画打断。
    // 判据是"没有 savedPosition"——后退/前进到另一个首页 URL 时才有值，那种情况要照旧恢复。
    // 这类导航的回顶完全靠页面自己调 scrollToTop()（doSearch / focusSearchInput），
    // 以后新增首页内部的跳转时别忘了调，否则会停在半截，而且没有任何报错。
    if (to.name === 'home' && from.name === 'home' && !savedPosition) {
      return false
    }
    const feed = readHomeFeed()
    const keyword = typeof to.query.searchText === 'string' ? to.query.searchText.trim() : ''
    if (to.name !== 'home' || !feed || (feed.searchText ?? '') !== keyword) {
      return { top: 0 }
    }
    return savedPosition ?? { top: 0 }
  },
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomePage,
      meta: {
        description: '你的视觉宇宙，海量高清图片。PixArk.cloud 智能协同云图库：图片浏览、私有空间、AI 编辑与以图搜图。',
      },
    },
    {
      path: '/user/login',
      name: '用户登录',
      component: UserLoginPage,
      meta: {
        title: '登录',
        description: '登录 PixArk.cloud，管理你的图片与私有空间。',
      },
    },
    {
      path: '/user/register',
      name: '用户注册',
      component: UserRegisterPage,
      meta: {
        title: '注册',
        description: '注册 PixArk.cloud，开启你的视觉宇宙。',
      },
    },
    {
      path: '/user/center',
      name: '个人中心',
      component: UserCenterPage,
      meta: {
        title: '个人中心',
        // 需登录
        loginRequired: true,
      },
    },
    {
      path: '/add_picture',
      name: '创建图片',
      component: AddPicturePage,
      meta: {
        title: '上传图片',
        description: '上传图片到公共图库或私有空间，支持文件与 URL 两种方式。',
        // 未登录点进来先跳登录页，登录后回跳原地址；不加这条要等到上传才被后端 40100 拦
        loginRequired: true,
      },
    },
    {
      path: '/picture/edit/:id',
      name: '编辑图片',
      component: AddPicturePage,
      meta: {
        title: '编辑图片',
        // 同一个页面组件、同一个后端鉴权口径，跟着上面一起要登录
        loginRequired: true,
      },
    },
    {
      path: '/picture/:id',
      name: '图片详情',
      component: PictureDetailPage,
      meta: {
        title: '图片详情',
        description: '查看图片高清原图、简介与标签，支持下载与分享。',
      },
    },
    {
      path: '/space_analyze',
      name: '空间分析',
      // 唯一一处懒加载：分析页要拉 echarts，静态引入会把图表库算进首屏主包
      component: () => import('@/pages/SpaceAnalyzePage.vue'),
      meta: {
        title: '空间分析',
        // 六个分析端点全部要求登录态，未登录进来每个图表都会报错
        loginRequired: true,
      },
    },
    {
      path: '/my_pictures',
      name: '我的投稿',
      component: MyPicturesPage,
      meta: {
        title: '我的投稿',
        // 后端 /picture/my/list/page/vo 按登录用户过滤，未登录没有意义
        loginRequired: true,
      },
    },
    {
      path: '/my_spaces',
      name: '我的空间',
      component: MySpacesPage,
      meta: {
        title: '我的空间',
        loginRequired: true,
      },
    },
    {
      path: '/space/:id',
      name: '空间详情',
      component: SpaceDetailPage,
      meta: {
        title: '空间详情',
        // 后端私有空间分支要求「已登录 + 是空间归属人」，未登录进来只会拿到一串鉴权错误；
        // 越权访问别人的空间 id 由后端拦，前端不做归属判断
        loginRequired: true,
      },
    },
    {
      path: '/admin/userManage',
      name: '用户管理',
      component: UserManagePage,
      meta: {
        title: '用户管理',
        // 仅管理员可访问
        access: 'admin',
      },
    },
    {
      path: '/admin/pictureManage',
      name: '图片管理',
      component: PictureManagePage,
      meta: {
        title: '图片管理',
        // 仅管理员可访问
        access: 'admin',
      },
    },
    {
      path: '/admin/addPictureBatch',
      name: '批量创建图片',
      component: AddPictureBatchPage,
      meta: {
        title: '批量创建图片',
        // 仅管理员可访问
        access: 'admin',
      },
    },
    {
      path: '/admin/spaceManage',
      name: '空间管理',
      component: SpaceManagePage,
      meta: {
        title: '空间管理',
        // 仅管理员可访问
        access: 'admin',
      },
    },
    {
      path: '/noAuth',
      name: '无权限',
      component: NoAuthPage,
      meta: { title: '无权限' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: '页面未找到',
      component: NoAuthPage,
      meta: { title: '页面未找到' },
    },
  ],
})

// 每页标题/描述：标签页、历史记录与搜索引擎都能拿到具体页面名。
// 详情/空间页加载数据后会再用图片名/空间名覆盖 title。
router.afterEach((to) => {
  markRouteRendered()
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} · PixArk.cloud` : 'PixArk.cloud'
  const desc =
    (to.meta.description as string | undefined) ??
    '你的视觉宇宙，海量高清图片。PixArk.cloud 智能协同云图库：图片浏览、私有空间、AI 编辑与以图搜图。'
  document.querySelector('meta[name="description"]')?.setAttribute('content', desc)
})

export default router