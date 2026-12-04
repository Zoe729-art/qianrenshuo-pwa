import type { DimKey, ReactionKey } from './constants'

export type Visibility = 'all' | 'hideAcq' | 'acqSome' | 'self'
export type InviteStatus = 'pending' | 'accepted' | 'done' | 'noresponse'

export type FollowPrivacy = 'all' | 'mutual' | 'self'

export interface User {
  id: string
  nickname: string
  /** 手绘头像的 key（见 components/doodle.tsx），底色随头像固定 */
  avatar: string
  gender: '男' | '女' | '不展示'
  ageRange: string
  city: string
  bio: string
  /** 注销后 180 天重新注册的账号，主页挂标记 1 年 */
  reRegistered?: boolean
  /** 关注信息（关注数、关注我的人数和名单）谁能看，默认所有人（D31） */
  followPrivacy?: FollowPrivacy
}

/**
 * 关注关系（D31）：单向边 from → to，必须由 to 同意。
 * - grantDays：被关注者授予的时长，null 表示长期
 * - mutual：双方都关注时为 true，此时长期有效、until 为空
 * - 一方取关或移除后，另一方的关注按 90 天重新计时（被关注者当初授予"长期"的除外）
 */
export interface Follow {
  id: string
  fromUserId: string
  toUserId: string
  status: 'pending' | 'active' | 'rejected' | 'blocked'
  /** 申请时的留言，选填 */
  message?: string
  requestedAt: string
  /** 到期后再次申请 */
  renew?: boolean
  grantedAt?: string
  grantDays?: number | null
  until?: string | null
  mutual?: boolean
}

export interface Img {
  id: string
  /** 原型里用手绘插画代替真实照片 */
  pic: string
  caption: string
  bg: string
  /** 上传时自动打码命中的项 */
  masked: string[]
}

export type Reactions = Record<ReactionKey, number>

export interface Review {
  id: string
  targetUserId: string
  authorUserId: string
  kind: 'oneliner' | 'story'
  title?: string
  body: string
  images: Img[]
  scores: Partial<Record<DimKey, number>>
  tags: string[]
  startYm: string
  endYm: string
  hideYear: boolean
  /** 是否匿名评价（D32）：默认匿名，只显示"一位前任"；评价者可以随时改为显示自己的昵称，或改回匿名 */
  anon: boolean
  via: 'contacts' | 'link'
  createdAt: string
  status: 'published' | 'reviewing' | 'rejected'
  rejectReason?: string
  reply?: { text: string; at: string }
  supplement?: { text: string; at: string }
  reactions: Reactions
  myReaction?: ReactionKey
}

export interface Story {
  id: string
  authorUserId: string
  anon: boolean
  anonName?: string
  topicId: string
  title: string
  body: string
  images: Img[]
  visibility: Visibility
  /** visibility 为 acqSome 时，被选中的熟人（作者"谁能看我的主页"里的名字） */
  allowedViewers?: string[]
  createdAt: string
  status: 'published' | 'reviewing'
  reactions: Reactions
  myReaction?: ReactionKey
  /** 运营设为精选（D33） */
  featured?: boolean
  featuredAt?: string
  featuredUntil?: string
  /** 运营置顶；置顶优先于精选（D33） */
  pinned?: boolean
  pinnedAt?: string
  pinnedUntil?: string
  /** 运营降权 */
  deprioritized?: boolean
}

/** 运营操作日志条目（D33，原型内存存储，刷新重置） */
export interface TopicOp {
  id: string
  storyId: string
  storyTitle: string
  op: 'feature' | 'unfeature' | 'pin' | 'unpin' | 'deprioritize' | 'restore' | 'takedown'
  note?: string
  at: string
}

/** 我发出的邀请：我是被评价者 */
export interface SentInvite {
  id: string
  /** 只显示我本地通讯录里的名称，不显示对方昵称（D15） */
  contactName: string
  toUserId?: string
  via: 'contacts' | 'link'
  startYm: string
  endYm: string
  status: InviteStatus
  createdAt: string
  /** 状态变更时间按小时取整，不和评价发布时间对齐（D10） */
  updatedAt: string
  linkCode?: string
}

/** 我收到的邀请：我是评价者 */
export interface ReceivedInvite {
  id: string
  fromUserId: string
  /** 对方在我通讯录里时显示通讯录名称，否则显示昵称 */
  contactName?: string
  startYm: string
  endYm: string
  status: InviteStatus
  createdAt: string
  /** 评价完成后可查看邀请方主页的截止日期（D19） */
  accessUntil?: string
  extensionRequested?: boolean
  reviewId?: string
  blocked?: boolean
}

export interface Contact {
  id: string
  name: string
  phoneMask: string
  /** 已注册且打开了"可以通过手机号找到我" */
  matchedUserId?: string
}

/**
 * 等 TA 上线（D34）：用户手动添加的熟人号码，TA 注册后提醒添加者。
 * 真实后端只保存号码的 HMAC 用于比对；原型为了能跑通匹配，保存规范化后的号码。
 */
export interface WatchNumber {
  id: string
  /** 添加者自己填的备注名，只有添加者能看到 */
  name: string
  phone: string
  phoneMask: string
  createdAt: string
  /** 添加后 180 天自动删除 */
  expireAt: string
  /** 对方已注册、允许通过手机号找到、且没屏蔽添加者 */
  matchedUserId?: string
}

export interface Notice {
  id: string
  type: 'online' | 'invite' | 'review' | 'reply' | 'audit' | 'weekly' | 'access' | 'extension' | 'follow' | 'system'
  title: string
  body: string
  at: string
  read: boolean
  /** 延长申请等需要处理的通知 */
  pendingAction?: 'extension'
  actionDone?: string
  link?: { page: string; params?: Record<string, string> }
}

export interface Viewer {
  name: string
  /** 来源：我邀请过的人 */
  source: string
  until: string
}

export interface Me {
  onboarded: boolean
  discoverable: boolean
  contactsAuth: 'none' | 'partial' | 'full'
  pushDetail: boolean
  nicknameChangedAt?: string
  firstStoryHintShown: boolean
  deactivateAt?: string
  invitesToday: number
  /** 今天已添加的"等 TA 上线"号码数 */
  watchAddsToday?: number
}

export interface Relationship {
  startYm: string
  endYm: string
  label: string
}

// ---------------- 账号体系 ----------------

export type Platform = 'iOS' | 'iPadOS' | 'Android' | 'Web' | '微信小程序'

/** 客户端设备。设备 ID 由客户端生成并持久化，和账号无关 */
export interface ClientDevice {
  id: string
  name: string
  platform: Platform
}

/** 账号在某台设备上的登录记录 */
export interface DeviceLogin {
  deviceId: string
  name: string
  platform: Platform
  firstLoginAt: string
  lastActiveAt: string
}

/**
 * 账号：手机号是唯一登录凭证（D28）。
 * - accountId 是平台无关的永久 ID，各端、各业务都只认它
 * - phone 规范化为 E.164（+86 开头），全局唯一
 * - 一个账号对应一个用户资料（userId），资料可以改，账号不变
 */
export interface Account {
  accountId: string
  phone: string
  userId: string
  createdAt: string
  phoneChangedAt?: string
  devices: DeviceLogin[]
}

export interface Session {
  accountId: string
  deviceId: string
  token: string
  issuedAt: string
}

export interface DeactivatedPhone {
  phone: string
  at: string
}

/** 按账号隔离的数据：切换登录账号时整体换入换出 */
export interface UserScoped {
  me: Me
  sentInvites: SentInvite[]
  receivedInvites: ReceivedInvite[]
  notices: Notice[]
  viewers: Viewer[]
  blocked: string[]
  myRelationships: Relationship[]
  watchList: WatchNumber[]
  /** "不让这些号码找到我"：规范化后的手机号 */
  blockedPhones: string[]
}

export interface DB extends UserScoped {
  /** 当前登录账号的 userId，未登录为空 */
  meId: string
  users: Record<string, User>
  reviews: Review[]
  stories: Story[]
  /** 通讯录属于设备本身，不随账号切换 */
  contacts: Contact[]
  accounts: Account[]
  /** 关注关系是全局数据，不随账号切换 */
  follows: Follow[]
  /** 每台设备各自的登录态 */
  sessions: Record<string, Session>
  /** 其他账号的私有数据 */
  stash: Record<string, UserScoped>
  deactivatedPhones: DeactivatedPhone[]
  /** 运营操作日志（原型内存，不持久化，仅当次会话有效） */
  topicOpsLog?: TopicOp[]
}
