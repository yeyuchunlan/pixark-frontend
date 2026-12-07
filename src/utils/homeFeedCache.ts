/**
 * 首页信息流的内存快照。
 * 只存活在当前浏览器标签页里，不占后端内存、不写 Redis，也不做持久化；
 * 作用是页面卸载后返回时能先把列表高度还原，再让浏览器的滚动恢复落到正确位置。
 */
export interface HomeFeedSnapshot {
  searchText?: string
  category: string
  /** 当时的标签列表：setup 时同步用它渲染标签行，并把已选标签名映射成索引 */
  tagList: string[]
  /** 已选标签名：按名字回填，后端标签顺序或数量变了也不会勾错位 */
  tags: string[]
  page: number
  dataList: API.PictureVO[]
  total: number
  shortPage: boolean
}

let snapshot: HomeFeedSnapshot | null = null

export const readHomeFeed = () => snapshot

export const saveHomeFeed = (value: HomeFeedSnapshot) => {
  snapshot = value
}
