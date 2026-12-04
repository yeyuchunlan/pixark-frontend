/**
 * 首页信息流的内存快照。
 * 只存活在当前浏览器标签页里，不占后端内存、不写 Redis，也不做持久化；
 * 作用是页面卸载后返回时能先把列表高度还原，再让浏览器的滚动恢复落到正确位置。
 */
export interface HomeFeedSnapshot {
  searchText?: string
  category: string
  tags: boolean[]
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
