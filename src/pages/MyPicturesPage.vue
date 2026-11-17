<template>
  <div class="my-pictures-page">
    <a-card>
      <div class="page-title">我的投稿</div>
      <div class="page-subtitle">
        这里能看到你上传到公共图库的全部图片，包括还在审核和被退回的。公共图库的图片需审核通过后才出现在首页。
      </div>

      <!-- 手机：搜索收进一条 bar，其余筛选收折；桌面保持原表单 -->
      <div v-if="isMobile" class="filter-bar">
        <a-input v-model:value="filters.name" placeholder="图片名称" allow-clear @press-enter="doSearch" />
        <a-button @click="filterOpen = !filterOpen">
          筛选<template v-if="filterCount"> · {{ filterCount }}</template>
          <DownOutlined class="filter-caret" :class="{ open: filterOpen }" />
        </a-button>
      </div>
      <a-form
        layout="vertical"
        :class="['search-form', { 'filter-open': filterOpen }]"
        :model="filters"
        @finish="doSearch"
      >
        <a-row :gutter="16">
          <a-col :xs="24" :sm="12" :md="8">
            <a-form-item label="审核状态">
              <a-select
                v-model:value="filters.reviewStatus"
                placeholder="全部"
                :options="PIC_REVIEW_STATUS_OPTIONS"
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :xs="24" :sm="12" :md="8" class="filter-primary">
            <a-form-item label="名称">
              <a-input v-model:value="filters.name" placeholder="图片名称" allow-clear />
            </a-form-item>
          </a-col>
          <a-col :xs="24" :sm="12" :md="8">
            <a-form-item label=" ">
              <a-space>
                <a-button type="primary" html-type="submit">搜索</a-button>
                <a-button @click="doReset">重置</a-button>
              </a-space>
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>

      <!-- 手机：卡片列表（图像主导+单条操作，表格范式在小屏名称/操作列必挤） -->
      <a-spin v-if="isMobile" :spinning="loading">
        <div class="m-list">
          <MobilePictureCard
            v-for="record in pictureList"
            :key="record.id"
            :picture="record"
            :expanded="expandedId === String(record.id)"
            @toggle="toggleExpand(record.id)"
          >
            <template #meta>
              {{ record.category || '未分类' }} ·
              {{ record.createTime ? dayjs(record.createTime).format('YYYY-MM-DD') : '-' }}
            </template>
            <template #actions>
              <a-button type="link" size="small" @click="goDetail(record.id)">查看</a-button>
            </template>
            <template #more>
              <a-menu-item
                v-if="record.reviewStatus === PIC_REVIEW_STATUS_ENUM.REJECT"
                @click="goEdit(record.id)"
              >
                修改重审
              </a-menu-item>
              <a-menu-item danger @click="confirmDeleteCard(record.id)">删除</a-menu-item>
            </template>
            <template #detail>
              <a-descriptions :column="1" size="small">
                <a-descriptions-item label="图片 ID">{{ record.id }}</a-descriptions-item>
                <a-descriptions-item label="格式">{{ record.picFormat || '-' }}</a-descriptions-item>
                <a-descriptions-item label="尺寸">
                  {{ record.picWidth && record.picHeight ? `${record.picWidth} x ${record.picHeight}` : '-' }}
                </a-descriptions-item>
                <a-descriptions-item label="大小">{{ formatSize(record.picSize) }}</a-descriptions-item>
                <a-descriptions-item label="审核时间">
                  {{ record.reviewTime ? dayjs(record.reviewTime).format('YYYY-MM-DD HH:mm:ss') : '-' }}
                </a-descriptions-item>
                <a-descriptions-item label="审核信息">{{ record.reviewMessage || '-' }}</a-descriptions-item>
                <a-descriptions-item label="简介">{{ record.introduction || '-' }}</a-descriptions-item>
              </a-descriptions>
            </template>
          </MobilePictureCard>
          <a-empty v-if="!pictureList.length && !loading" description="暂无图片" />
        </div>
        <a-pagination
          class="m-pagination"
          simple
          size="small"
          :current="pagination.current"
          :page-size="pagination.pageSize"
          :total="pagination.total"
          @change="onMobilePage"
        />
      </a-spin>

      <!-- key 随断点重挂载：antd 的 scroll 内部状态在 {x}→undefined 时不收敛，不重挂载会留着桌面宽表被裁 -->
      <a-table
        v-else
        :key="isMobile ? 'm' : 'd'"
        :columns="displayColumns"
        :data-source="pictureList"
        :pagination="pagination"
        :loading="loading"
        :scroll="isMobile ? undefined : { x: 900 }"
        :table-layout="isMobile ? 'fixed' : undefined"
        :expand-column-width="isMobile ? 32 : 48"
        row-key="id"
        @change="handleTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.dataIndex === 'url'">
            <a-image :src="record.thumbnailUrl || record.url" :height="48" />
          </template>
          <template v-else-if="column.dataIndex === 'tags'">
            <a-tag v-for="tag in record.tags" :key="tag">{{ tag }}</a-tag>
          </template>
          <template v-else-if="column.key === 'reviewStatus'">
            <a-tag :color="reviewColor(record.reviewStatus)">
              {{ PIC_REVIEW_STATUS_MAP[record.reviewStatus as number] ?? '未知' }}
            </a-tag>
          </template>
          <template v-else-if="column.dataIndex === 'createTime'">
            {{ record.createTime ? dayjs(record.createTime).format('YYYY-MM-DD HH:mm:ss') : '-' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space wrap>
              <a-button type="link" size="small" aria-label="查看" @click="goDetail(record.id)">
                <EyeOutlined class="act-icon" />
                <span class="act-label">查看</span>
              </a-button>
              <!-- 被退回的图改完信息保存会自动回到待审核，见后端 fillReviewParams -->
              <a-button
                v-if="record.reviewStatus === PIC_REVIEW_STATUS_ENUM.REJECT"
                type="link"
                size="small"
                aria-label="修改重审"
                @click="goEdit(record.id)"
              >
                <EditOutlined class="act-icon" />
                <span class="act-label">修改重审</span>
              </a-button>
              <a-popconfirm title="确定要删除这张图片吗？" @confirm="doDelete(record.id)">
                <a-button type="link" size="small" danger aria-label="删除">
                  <DeleteOutlined class="act-icon" />
                  <span class="act-label">删除</span>
                </a-button>
              </a-popconfirm>
            </a-space>
          </template>
        </template>

        <template #expandedRowRender="{ record }">
          <a-descriptions :column="isMobile ? 1 : 2" size="small" bordered>
            <a-descriptions-item label="图片 ID">{{ record.id }}</a-descriptions-item>
            <a-descriptions-item label="所属空间">公共图库</a-descriptions-item>
            <a-descriptions-item label="格式">{{ record.picFormat || '-' }}</a-descriptions-item>
            <a-descriptions-item label="尺寸">
              {{ record.picWidth && record.picHeight ? `${record.picWidth} x ${record.picHeight}` : '-' }}
            </a-descriptions-item>
            <a-descriptions-item label="大小">{{ formatSize(record.picSize) }}</a-descriptions-item>
            <a-descriptions-item label="审核时间">
              {{ record.reviewTime ? dayjs(record.reviewTime).format('YYYY-MM-DD HH:mm:ss') : '-' }}
            </a-descriptions-item>
            <a-descriptions-item label="审核信息" :span="2">{{ record.reviewMessage || '-' }}</a-descriptions-item>
            <a-descriptions-item label="简介" :span="2">{{ record.introduction || '-' }}</a-descriptions-item>
          </a-descriptions>
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import type { TableColumnsType } from 'ant-design-vue'
import { DeleteOutlined, DownOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons-vue'
import dayjs from 'dayjs'
import { deletePicture, listMyPictureVOByPage } from '@/api/pictureController'
import MobilePictureCard from '@/components/MobilePictureCard.vue'
import { useMobile } from '@/composables/useMobile'
import { formatSize } from '@/utils'
import {
  PIC_REVIEW_STATUS_ENUM,
  PIC_REVIEW_STATUS_MAP,
  PIC_REVIEW_STATUS_OPTIONS,
} from '@/constants/picture'

const router = useRouter()

const isMobile = useMobile()

// 手机端只留 图片/名称/状态/操作，次要列收进展开行看
const columns: TableColumnsType = [
  { title: '图片', dataIndex: 'url', width: 90, fixed: 'left' },
  { title: '名称', dataIndex: 'name', width: 160, ellipsis: true },
  { title: '分类', dataIndex: 'category', width: 100, ellipsis: true, responsive: ['md'] },
  { title: '标签', dataIndex: 'tags', width: 160, responsive: ['md'] },
  { title: '状态', key: 'reviewStatus', width: 90 },
  { title: '创建时间', dataIndex: 'createTime', width: 170, responsive: ['md'] },
  { title: '操作', key: 'action', width: 190, fixed: 'right' },
]

// 手机端：去 fixed（无横滚）、只留缩略图/状态小宽度，其余列在 fixed 布局下均分剩余宽度。
// 写死的宽度之和会超屏被裁掉，所以名称/操作不能带宽度
const MOBILE_WIDTH: Record<string, number> = { url: 64, reviewStatus: 70 }
const displayColumns = computed(() =>
  isMobile.value
    ? columns.map((c) => ({
        ...c,
        fixed: undefined,
        width: MOBILE_WIDTH[('dataIndex' in c ? c.dataIndex : c.key) as string],
      }))
    : columns,
)

const pictureList = ref<API.PictureVO[]>([])
const loading = ref(false)
// a-form 必须拿到 :model 才会触发 @finish（见 ant-design-vue Form.js 的 handleSubmit），
// 所以筛选值收进一个对象，不写 model 的话点搜索按钮会毫无反应
const filters = reactive<{ reviewStatus?: number; name?: string }>({})

const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
  showSizeChanger: false,
})

const reviewColor = (status?: number) => {
  if (status === PIC_REVIEW_STATUS_ENUM.PASS) return 'green'
  if (status === PIC_REVIEW_STATUS_ENUM.REJECT) return 'red'
  return 'orange'
}

/** 拉取我的投稿：后端强制按登录用户过滤，前端不需要传 userId */
const fetchData = async () => {
  loading.value = true
  try {
    const res = await listMyPictureVOByPage({
      current: pagination.current,
      pageSize: pagination.pageSize,
      name: filters.name || undefined,
      reviewStatus: filters.reviewStatus,
      sortField: 'createTime',
      sortOrder: 'descend',
    })
    if (res.data.code !== 0 || !res.data.data) {
      throw new Error(res.data.message || '服务端返回异常')
    }
    pictureList.value = res.data.data.records ?? []
    // 后端 Long 会序列化成字符串，APagination 的 total 要求 Number，少这一步控制台会报类型警告
    pagination.total = Number(res.data.data.total ?? 0)
  } catch (e: any) {
    // 失败要清掉旧数据，否则上一次筛选的结果会留着像请求成功一样
    pictureList.value = []
    pagination.total = 0
    message.error('获取数据失败：' + (e?.message ?? '网络异常'))
  } finally {
    loading.value = false
  }
}

const doSearch = () => {
  pagination.current = 1
  filterOpen.value = false
  fetchData()
}

/* ---- 手机卡片列表 ---- */
const expandedId = ref<string | null>(null)
const filterOpen = ref(false)
const filterCount = computed(() => (filters.reviewStatus !== undefined ? 1 : 0))

const toggleExpand = (id: number | string) => {
  const key = String(id)
  expandedId.value = expandedId.value === key ? null : key
}

const onMobilePage = (page: number) => {
  pagination.current = page
  fetchData()
}

// ⋯ 菜单里放不了 popconfirm（菜单点击即关闭），删除改用 Modal 二次确认
const confirmDeleteCard = (id: number | string) => {
  Modal.confirm({
    title: '确定要删除这张图片吗？',
    okText: '删除',
    okType: 'danger',
    cancelText: '取消',
    onOk: () => doDelete(id),
  })
}

const doReset = () => {
  filters.reviewStatus = undefined
  filters.name = undefined
  pagination.current = 1
  fetchData()
}

const handleTableChange = (page: any) => {
  pagination.current = page.current
  pagination.pageSize = page.pageSize
  fetchData()
}

const goDetail = (id: number | string) => {
  router.push(`/picture/${id}`)
}

const goEdit = (id: number | string) => {
  router.push(`/picture/edit/${id}`)
}

const doDelete = async (id: number | string) => {
  try {
    const res = await deletePicture({ id })
    if (res.data.code === 0 && res.data.data) {
      message.success('删除成功')
      fetchData()
    } else {
      message.error('删除失败：' + (res.data.message ?? ''))
    }
  } catch (e: any) {
    message.error('删除失败：' + (e?.message ?? '网络异常'))
  }
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.my-pictures-page {
  max-width: 1200px;
  margin: 0 auto;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.page-subtitle {
  color: var(--color-text-tertiary);
  margin-bottom: 16px;
}

.search-form {
  margin-bottom: 16px;
}

/* ---- 手机：筛选收折 + 卡片列表 ---- */
.filter-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.filter-bar :deep(.ant-input-affix-wrapper) {
  flex: 1;
}

.filter-caret {
  margin-left: 4px;
  font-size: 10px;
  transition: transform 0.2s ease;
}

.filter-caret.open {
  transform: rotate(180deg);
}

.m-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-pagination {
  margin-top: 16px;
  text-align: right;
}

@media (max-width: 768px) {
  /* 名称搜索已在 filter-bar 里，面板只留其余筛选；收折时整块隐藏 */
  .search-form {
    display: none;
  }

  .search-form.filter-open {
    display: block;
  }

  .search-form .filter-primary {
    display: none;
  }
}
</style>
