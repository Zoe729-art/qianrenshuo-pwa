import { DIMENSIONS, REACTIONS, type DimKey, type ReactionKey } from './constants'
import { PALETTE as P } from '../components/doodle'
import type { Account, ClientDevice, DB, Follow, Img, Reactions, Review, Story, User, UserScoped, Visibility } from './types'

const DAY = 86400000

export function now() {
  return Date.now()
}

export function isoDaysAgo(days: number, hours = 0) {
  return new Date(now() - days * DAY - hours * 3600000).toISOString()
}

export function isoDaysLater(days: number) {
  return new Date(now() + days * DAY).toISOString()
}

export function uid(prefix = 'id') {
  return prefix + '_' + Math.random().toString(36).slice(2, 9)
}

export function emptyReactions(): Reactions {
  return Object.fromEntries(REACTIONS.map((r) => [r.key, 0])) as Reactions
}

export function reactions(partial: Partial<Reactions>): Reactions {
  return { ...emptyReactions(), ...partial }
}

/** "2023-06" -> 月序号 */
export function ymToIndex(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + (m - 1)
}

export function monthsBetween(startYm: string, endYm: string) {
  return ymToIndex(endYm) - ymToIndex(startYm) + 1
}

/** 对公众展示的交往时长区间（6.2 节） */
export function durationBucket(startYm: string, endYm: string) {
  const m = monthsBetween(startYm, endYm)
  if (m < 3) return '不到 3 个月'
  if (m <= 12) return '3–12 个月'
  if (m <= 24) return '1–2 年'
  if (m <= 36) return '2–3 年'
  return '3 年以上'
}

export function relTime(iso: string) {
  const diff = now() - new Date(iso).getTime()
  if (diff < 0) return '刚刚'
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} 小时前`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} 天前`
  const dt = new Date(iso)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function daysLeft(iso: string) {
  return Math.ceil((new Date(iso).getTime() - now()) / DAY)
}

/** 状态更新时间按小时取整（D10） */
export function hourFloorIso() {
  const d = new Date()
  d.setMinutes(0, 0, 0)
  return d.toISOString()
}

function img(pic: string, caption: string, bg: string, masked: string[] = []): Img {
  return { id: uid('img'), pic, caption, bg, masked }
}

function scores(s: Partial<Record<DimKey, number>>) {
  return s
}

const users: Record<string, User> = {
  me: { id: 'me', nickname: '迟到的晚风', avatar: 'moon', gender: '女', ageRange: '25-29', city: '上海', bio: '慢慢学会好好说再见' },
  u1: { id: 'u1', nickname: '嘴硬的橘子', avatar: 'boy', gender: '男', ageRange: '25-29', city: '上海', bio: '在学着不嘴硬' },
  u2: { id: 'u2', nickname: '熬夜的柠檬', avatar: 'girl', gender: '女', ageRange: '30-34', city: '杭州', bio: '记性很好，脾气也还行' },
  u3: { id: 'u3', nickname: '慢热的鲸鱼', avatar: 'fish', gender: '男', ageRange: '30-34', city: '上海', bio: '熟了以后话很多' },
  u4: { id: 'u4', nickname: '怕冷的仙人掌', avatar: 'cactus', gender: '不展示', ageRange: '25-29', city: '北京', bio: '' },
  u5: { id: 'u5', nickname: '路痴的云朵', avatar: 'cloud', gender: '女', ageRange: '18-24', city: '成都', bio: '方向感为零，但不会走丢你' },
  u6: { id: 'u6', nickname: '话很多的汽水', avatar: 'dog', gender: '男', ageRange: '35-39', city: '深圳', bio: '离开以后才学会沟通', reRegistered: true },
  u7: { id: 'u7', nickname: '没带伞的海盐', avatar: 'cat', gender: '男', ageRange: '25-29', city: '上海', bio: '' },
  u8: { id: 'u8', nickname: '想太多的耳机', avatar: 'bunny', gender: '女', ageRange: '25-29', city: '上海', bio: '' },
  u9: { id: 'u9', nickname: '爱发呆的路灯', avatar: 'flower', gender: '男', ageRange: '30-34', city: '南京', bio: '' },
}

function review(p: Partial<Review> & Pick<Review, 'targetUserId' | 'authorUserId' | 'body' | 'startYm' | 'endYm'>): Review {
  return {
    id: uid('rv'),
    kind: 'story',
    images: [],
    scores: {},
    tags: [],
    hideYear: false,
    anon: true,
    via: 'contacts',
    createdAt: isoDaysAgo(1),
    status: 'published',
    reactions: emptyReactions(),
    ...p,
  }
}

function story(p: Partial<Story> & Pick<Story, 'authorUserId' | 'topicId' | 'title' | 'body'>, visibility: Visibility = 'all'): Story {
  return {
    id: uid('st'),
    anon: false,
    images: [],
    visibility,
    createdAt: isoDaysAgo(1),
    status: 'published',
    reactions: emptyReactions(),
    ...p,
  }
}

/** 演示账号：已有数据的老用户，用来体验"换设备登录后数据都在" */
export const DEMO_PHONE = '+8613812345678'

/** 模拟的几台客户端设备（跨平台多端） */
export const DEVICES: ClientDevice[] = [
  { id: 'd_iphone', name: 'iPhone 15', platform: 'iOS' },
  { id: 'd_ipad', name: 'iPad Air', platform: 'iPadOS' },
  { id: 'd_android', name: '小米 14', platform: 'Android' },
  { id: 'd_web', name: '网页版', platform: 'Web' },
  { id: 'd_mini', name: '微信小程序', platform: '微信小程序' },
]

export function emptyScoped(): UserScoped {
  return {
    me: {
      onboarded: false,
      discoverable: true,
      contactsAuth: 'none',
      pushDetail: false,
      firstStoryHintShown: false,
      invitesToday: 0,
    },
    sentInvites: [],
    receivedInvites: [],
    notices: [],
    viewers: [],
    blocked: [],
    myRelationships: [],
    watchList: [],
    blockedPhones: [],
  }
}

/** 演示账号的关注关系：覆盖互关、单向有期限、长期授予、即将到期、待处理申请、已过期 */
function seedFollows(): Follow[] {
  const f = (p: Partial<Follow> & Pick<Follow, 'fromUserId' | 'toUserId' | 'status'>): Follow => ({ id: uid('fo'), requestedAt: isoDaysAgo(30), ...p })
  return [
    // 我和 熬夜的柠檬 互关：长期有效
    f({ fromUserId: 'me', toUserId: 'u2', status: 'active', grantDays: 90, grantedAt: isoDaysAgo(40), until: null, mutual: true }),
    f({ fromUserId: 'u2', toUserId: 'me', status: 'active', grantDays: 30, grantedAt: isoDaysAgo(38), until: null, mutual: true, message: '你写的面馆那段我看哭了' }),
    // 我关注 路痴的云朵：对方给了 30 天，还剩 6 天
    f({ fromUserId: 'me', toUserId: 'u5', status: 'active', grantDays: 30, grantedAt: isoDaysAgo(24), until: isoDaysLater(6) }),
    // 我关注 话很多的汽水：对方授予长期
    f({ fromUserId: 'me', toUserId: 'u6', status: 'active', grantDays: null, grantedAt: isoDaysAgo(10), until: null }),
    // 想太多的耳机 关注我：我给了 90 天，还剩 52 天
    f({ fromUserId: 'u8', toUserId: 'me', status: 'active', grantDays: 90, grantedAt: isoDaysAgo(38), until: isoDaysLater(52) }),
    // 怕冷的仙人掌 关注我：已经过期
    f({ fromUserId: 'u4', toUserId: 'me', status: 'active', grantDays: 30, grantedAt: isoDaysAgo(45), until: isoDaysAgo(15) }),
    // 待我处理的申请
    f({ fromUserId: 'u1', toUserId: 'me', status: 'pending', requestedAt: isoDaysAgo(0, 2), message: '"后来……"那段很打动我，想看你之后的故事' }),
    f({ fromUserId: 'u7', toUserId: 'me', status: 'pending', requestedAt: isoDaysAgo(1) }),
    // 我发出、对方还没处理
    f({ fromUserId: 'me', toUserId: 'u9', status: 'pending', requestedAt: isoDaysAgo(2), message: '喜欢你写的拉面那篇' }),
  ]
}

export function createSeed(): DB {
  const reviews: Review[] = [
    // ---- 我收到的评价 ----
    review({
      targetUserId: 'me',
      authorUserId: 'u3',
      title: '她把每一次吵架都变成了一次聊天',
      body:
        '我们在一起两年多。我是那种一不高兴就不说话的人，她从来不跟我冷战，总是等我缓过来以后说"我们聊聊吧"，然后把她哪里不舒服、我哪里让她难受一条条讲清楚。\n\n分手那天也是。她约我在常去的那家面馆，把话说得很明白，没有指责谁。后来我才意识到，好好说话这件事，是她教会我的。\n\n唯一希望她改的：别总是把"没关系"挂在嘴边，有关系的时候就说出来。',
      images: [img('noodle', '常去的那家面馆', P.mustard), img('card', '她写的卡片（已打码）', P.pink, ['手写签名'])],
      scores: scores({ communication: 5, respect: 5, stable: 4, responsible: 4, caring: 4, heartbeat: 4, generous: 5, breakup: 5 }),
      tags: ['愿意沟通', '好聚好散', '情绪稳定'],
      startYm: '2021-03',
      endYm: '2023-06',
      createdAt: isoDaysAgo(12),
      reactions: reactions({ hug: 12, learned: 86, green: 41, sour: 23, metoo: 9 }),
      reply: { text: '谢谢你愿意写这些。那家面馆我后来又去过一次，味道没变。祝你一切都好。', at: isoDaysAgo(11) },
    }),
    review({
      targetUserId: 'me',
      authorUserId: 'u9',
      kind: 'oneliner',
      body: '是个会把你说过的话都记在备忘录里的人。',
      scores: scores({ caring: 5, heartbeat: 4 }),
      tags: ['体贴'],
      startYm: '2019-09',
      endYm: '2020-04',
      createdAt: isoDaysAgo(30),
      reactions: reactions({ sour: 31, hug: 4, learned: 7 }),
    }),
    review({
      targetUserId: 'me',
      authorUserId: 'u7',
      via: 'link',
      title: '想吃的店她都记得，但吵架时她会消失',
      body:
        '她是我见过最舍得花心思的人，我随口提过一次的绘本，过生日的时候就出现在我桌上。\n\n但每次闹矛盾，她会突然不回消息，一两天都找不到人。我知道她是想冷静，可等待的那两天真的很难熬。',
      images: [img('book', '她送的绘本', P.sage)],
      scores: scores({ communication: 2, stable: 3, caring: 5, generous: 5, breakup: 4 }),
      tags: ['舍得为你花心思', '回避沟通'],
      startYm: '2024-01',
      endYm: '2024-11',
      createdAt: isoDaysAgo(3),
      reactions: reactions({ metoo: 18, frown: 6, learned: 22, hug: 3 }),
    }),

    // ---- 信息流里别人收到的评价 ----
    review({
      targetUserId: 'u1',
      authorUserId: 'u8',
      title: '他记得我说过的每一家店',
      body:
        '在一起的一年半里，我随口说过想去的店，他都存在一个叫"以后"的收藏夹里。分手后我才知道，那个收藏夹里有 63 家店，他陪我去了 41 家。\n\n他不是一个会说漂亮话的人，吵架的时候嘴很硬，但第二天一定会带着早饭出现在楼下。\n\n我们分开是因为想去的城市不一样。没有谁对不起谁。',
      images: [img('map', '"以后"收藏夹截图（已打码）', P.blue, ['头像', '昵称']), img('bread', '楼下的早饭', P.mustard), img('train', '他送我去车站那天', P.lilac, ['人脸'])],
      scores: scores({ communication: 3, respect: 5, stable: 4, responsible: 5, caring: 5, heartbeat: 5, generous: 4, breakup: 5 }),
      tags: ['靠谱', '体贴', '好聚好散'],
      startYm: '2022-05',
      endYm: '2023-11',
      createdAt: isoDaysAgo(0, 5),
      reactions: reactions({ sour: 214, hug: 38, green: 97, learned: 120, melon: 15 }),
      reply: { text: '收藏夹我没删。剩下的 22 家，希望你和对的人去。', at: isoDaysAgo(0, 2) },
    }),
    review({
      targetUserId: 'u3',
      authorUserId: 'me',
      title: '一个需要被等的人',
      body:
        '他慢热，不吵架，有事情会先自己消化。刚在一起时我以为那是冷淡，后来才知道他只是需要时间。\n\n他会在我加班的晚上默默把车停在楼下等，一句话也不说。分手的时候，他说"谢谢你耐心了这么久"。',
      images: [img('car', '楼下的那辆车', P.blue, ['车牌'])],
      scores: scores({ communication: 2, respect: 5, stable: 5, responsible: 4, caring: 4, heartbeat: 3, generous: 4, breakup: 5 }),
      tags: ['情绪稳定', '有边界感', '回避沟通'],
      startYm: '2021-03',
      endYm: '2023-06',
      createdAt: isoDaysAgo(10),
      reactions: reactions({ learned: 64, metoo: 52, hug: 19 }),
    }),
    review({
      targetUserId: 'u2',
      authorUserId: 'u4',
      kind: 'oneliner',
      body: '和她在一起的每一天都很热闹，分开以后才发现安静是这么吵。',
      scores: scores({ heartbeat: 5, caring: 4 }),
      tags: ['让人心动'],
      startYm: '2020-02',
      endYm: '2022-08',
      hideYear: true,
      createdAt: isoDaysAgo(0, 9),
      reactions: reactions({ sour: 88, hug: 41, metoo: 30 }),
    }),
    review({
      targetUserId: 'u6',
      authorUserId: 'u5',
      title: '每个异性朋友都要报备',
      body:
        '刚开始觉得他在乎我。后来我和大学室友吃饭，他打了 14 个电话。我手机里每个男生的名字他都要问一遍"这是谁"。\n\n分手是我提的，他在共同好友群里说了很久我的坏话。现在想想，那时候应该早一点走。\n\n希望他下一段感情里，能学会相信别人。',
      images: [img('phone', '那天的未接来电（已打码）', P.pink, ['头像', '手机号'])],
      scores: scores({ communication: 2, respect: 1, stable: 2, responsible: 3, caring: 3, heartbeat: 3, generous: 3, breakup: 1 }),
      tags: ['控制欲强', '爱翻旧账'],
      startYm: '2023-02',
      endYm: '2024-03',
      createdAt: isoDaysAgo(1, 3),
      reactions: reactions({ red: 156, frown: 132, hug: 77, metoo: 64, learned: 40 }),
      reply: { text: '这些我都认。分开以后去做了心理咨询，在学着改。', at: isoDaysAgo(0, 20) },
    }),
    review({
      targetUserId: 'u5',
      authorUserId: 'u9',
      anon: false,
      title: '她说"没事，我们看看还有什么方案"',
      body: '那次旅行我订错了回程的票，在机场崩溃。她第一句话是"没事，我们看看还有什么方案"，然后拉着我去吃了一碗很贵的拉面。\n\n那一刻我就知道，和她在一起不会害怕犯错。',
      images: [img('plane', '机场', P.blue), img('noodle', '很贵的拉面', P.coral)],
      scores: scores({ communication: 5, stable: 5, caring: 5, heartbeat: 4, generous: 5, breakup: 4 }),
      tags: ['情绪稳定', '很有安全感'],
      startYm: '2022-01',
      endYm: '2024-06',
      createdAt: isoDaysAgo(2),
      reactions: reactions({ green: 120, sour: 96, learned: 58 }),
    }),
  ]

  const stories: Story[] = [
    story({
      authorUserId: 'u2',
      topicId: 't1',
      title: '我们把合租房间的东西分成了两半',
      body: '分手那天我们没有吵，坐在地板上一件件分东西。他把我们一起拼的乐高留给了我，说"你比较会拼完"。最后一起吃了顿火锅，AA，然后互道保重。',
      images: [img('bricks', '没拼完的乐高', P.olive)],
      createdAt: isoDaysAgo(0, 7),
      reactions: reactions({ hug: 66, sour: 40, learned: 25 }),
    }),
    story({
      authorUserId: 'u4',
      anon: true,
      anonName: '某某 · 没寄出的信',
      topicId: 't3',
      title: '他第三次忘记我的生日',
      body: '那天我自己买了蛋糕，拍照发朋友圈，他在下面点了个赞。那一刻我突然很平静，知道该结束了。',
      createdAt: isoDaysAgo(0, 11),
      reactions: reactions({ hug: 142, frown: 51, metoo: 88 }),
    }),
    story({
      authorUserId: 'me',
      topicId: 't2',
      title: '他凌晨三点开车来送药',
      body: '那年冬天我发烧到 39 度，随口在微信里说了一句"好难受"。四十分钟后他出现在楼下，手里拿着退烧药和一碗粥。那天他第二天早上还要出差。',
      createdAt: isoDaysAgo(6),
      reactions: reactions({ sour: 52, hug: 20 }),
    }),
    story(
      {
        authorUserId: 'me',
        topicId: 't3',
        title: '他说"你想多了"的那个晚上',
        body: '不是第一次了。我认真说出我的感受，他说"你想多了"。那天晚上我没再说话，后来很多事情也都没再说。',
        createdAt: isoDaysAgo(20),
        reactions: reactions({ metoo: 30, hug: 22 }),
      },
      'hideAcq',
    ),
    story({
      authorUserId: 'u1',
      topicId: 't4',
      title: '少嘴硬一点',
      body: '如果能对当年的自己说一句话：吵架的时候先说"对不起"不会少块肉。你嘴硬的那几次，她都记得。',
      createdAt: isoDaysAgo(4),
      reactions: reactions({ learned: 70, metoo: 45 }),
    }),
  ]

  const demoScoped: UserScoped = {
    me: {
      onboarded: true,
      discoverable: true,
      contactsAuth: 'none',
      pushDetail: false,
      firstStoryHintShown: false,
      invitesToday: 0,
    },
    sentInvites: [
      { id: uid('si'), contactName: '周屿', toUserId: 'u3', via: 'contacts', startYm: '2021-03', endYm: '2023-06', status: 'done', createdAt: isoDaysAgo(15), updatedAt: isoDaysAgo(12) },
      { id: uid('si'), contactName: '链接邀请 · 已认领', toUserId: 'u7', via: 'link', startYm: '2024-01', endYm: '2024-11', status: 'done', createdAt: isoDaysAgo(8), updatedAt: isoDaysAgo(3) },
      { id: uid('si'), contactName: '陈默', toUserId: 'u9', via: 'contacts', startYm: '2019-09', endYm: '2020-04', status: 'done', createdAt: isoDaysAgo(35), updatedAt: isoDaysAgo(30) },
      { id: uid('si'), contactName: '阿杰', toUserId: 'u8', via: 'contacts', startYm: '2017-06', endYm: '2018-02', status: 'accepted', createdAt: isoDaysAgo(2), updatedAt: isoDaysAgo(1) },
      { id: uid('si'), contactName: 'Leo', via: 'contacts', startYm: '2018-05', endYm: '2019-01', status: 'noresponse', createdAt: isoDaysAgo(40), updatedAt: isoDaysAgo(10) },
    ],
    receivedInvites: [
      { id: uid('ri'), fromUserId: 'u1', contactName: '林一', startYm: '2016-09', endYm: '2017-05', status: 'pending', createdAt: isoDaysAgo(0, 3) },
      { id: uid('ri'), fromUserId: 'u3', contactName: '周屿', startYm: '2021-03', endYm: '2023-06', status: 'done', createdAt: isoDaysAgo(14), accessUntil: isoDaysLater(5) },
      { id: uid('ri'), fromUserId: 'u9', contactName: '陈默', startYm: '2019-09', endYm: '2020-04', status: 'done', createdAt: isoDaysAgo(120), accessUntil: isoDaysAgo(3) },
    ],
    notices: [
      { id: uid('n'), type: 'extension', title: '有人想继续看你的主页', body: '通讯录：周屿 申请延长查看你主页的权限 180 天', at: isoDaysAgo(0, 1), read: false, pendingAction: 'extension' },
      { id: uid('n'), type: 'invite', title: '你收到一个邀请', body: '通讯录里的 林一 想听听你的评价', at: isoDaysAgo(0, 3), read: false, link: { page: 'received' } },
      { id: uid('n'), type: 'review', title: '你收到了一条新评价', body: '你的画像已更新：「舍得」升到了 5.0', at: isoDaysAgo(3), read: true, link: { page: 'myProfile' } },
      { id: uid('n'), type: 'weekly', title: '主页周报', body: '本周你的主页被看了 126 次，收到 34 个抱抱、41 个学到了', at: isoDaysAgo(4), read: true },
      { id: uid('n'), type: 'access', title: '查看权限即将到期', body: '你查看 周屿 主页的权限还剩 5 天', at: isoDaysAgo(2), read: true, link: { page: 'received' } },
      { id: uid('n'), type: 'online', title: '通讯录好友上线', body: '通讯录里的 小苏 也上线了，要邀请 TA 评价你吗？', at: isoDaysAgo(5), read: true, link: { page: 'contacts' } },
    ],
    viewers: [
      { name: '周屿', source: '你邀请过 · 已评价', until: isoDaysLater(5) },
      { name: '链接邀请 · 已认领', source: '你邀请过 · 已评价', until: isoDaysLater(87) },
      { name: '阿杰', source: '你邀请过 · 待评价', until: '' },
    ],
    blocked: [],
    myRelationships: [
      { startYm: '2017-06', endYm: '2018-02', label: '阿杰' },
      { startYm: '2019-09', endYm: '2020-04', label: '陈默' },
      { startYm: '2021-03', endYm: '2023-06', label: '周屿' },
      { startYm: '2024-01', endYm: '2024-11', label: '链接邀请 · 已认领' },
    ],
    watchList: [
      { id: uid('w'), name: '小周', phone: '+8613911112222', phoneMask: '139****2222', createdAt: isoDaysAgo(20), expireAt: isoDaysLater(160) },
      { id: uid('w'), name: '阿遥', phone: '+8615022223333', phoneMask: '150****3333', createdAt: isoDaysAgo(172), expireAt: isoDaysLater(8) },
    ],
    blockedPhones: [],
  }

  // 每个用户资料都挂在一个以手机号为唯一凭证的账号下
  const phones: Record<string, string> = {
    me: DEMO_PHONE,
    u1: '+8613800002210',
    u2: '+8613600004521',
    u3: '+8613900000832',
    u4: '+8615100003318',
    u5: '+8617700001093',
    u6: '+8618900005560',
    u7: '+8613500009012',
    u8: '+8613500006620',
    u9: '+8618600007781',
  }
  const accounts: Account[] = Object.entries(phones).map(([userId, phone], i) => ({
    accountId: 'acc_' + (100001 + i),
    phone,
    userId,
    createdAt: isoDaysAgo(userId === 'me' ? 160 : 90),
    devices: [],
  }))
  // 演示账号之前在 iPad 上登录过：切到 iPad 能直接看到同一个账号
  accounts[0].devices.push({ deviceId: 'd_ipad', name: 'iPad Air', platform: 'iPadOS', firstLoginAt: isoDaysAgo(40), lastActiveAt: isoDaysAgo(2) })

  return {
    meId: '',
    ...emptyScoped(),
    users,
    reviews,
    stories,
    contacts: [
      { id: 'c1', name: '林一', phoneMask: '138****2210', matchedUserId: 'u1' },
      { id: 'c2', name: '周屿', phoneMask: '139****0832', matchedUserId: 'u3' },
      { id: 'c3', name: '陈默', phoneMask: '186****7781', matchedUserId: 'u9' },
      { id: 'c4', name: '阿杰', phoneMask: '135****6620', matchedUserId: 'u8' },
      { id: 'c5', name: '小苏', phoneMask: '177****1093', matchedUserId: 'u5' },
      { id: 'c6', name: '许老师', phoneMask: '150****4412' },
      { id: 'c7', name: '妈妈', phoneMask: '133****0021' },
      { id: 'c8', name: 'Leo', phoneMask: '158****3302' },
      { id: 'c9', name: '王经理', phoneMask: '189****5560', matchedUserId: 'u6' },
    ],
    accounts,
    follows: seedFollows(),
    sessions: {
      d_ipad: { accountId: accounts[0].accountId, deviceId: 'd_ipad', token: 'tk_seed_ipad', issuedAt: isoDaysAgo(40) },
    },
    stash: {
      me: demoScoped,
      // 其他种子用户都已完成注册，登录后直接进入首页（可用来演示对方视角，比如到期后再次申请关注）
      ...Object.fromEntries(
        Object.keys(users)
          .filter((id) => id !== 'me')
          .map((id) => {
            const s = emptyScoped()
            s.me.onboarded = true
            return [id, s]
          }),
      ),
    },
    deactivatedPhones: [
      // 演示：注销未满 180 天，不能注册
      { phone: '+8613900000000', at: isoDaysAgo(30) },
      // 演示：注销已满 180 天，可以重新注册，但主页会挂标记
      { phone: '+8613700000000', at: isoDaysAgo(200) },
    ],
  }
}

/** 加权画像（8.2 节） */
export function portrait(reviews: Review[]) {
  const pub = reviews.filter((r) => r.status === 'published')
  const dims = DIMENSIONS.map((d) => {
    let sum = 0
    let w = 0
    let n = 0
    for (const r of pub) {
      const s = r.scores[d.key]
      if (!s) continue
      const months = monthsBetween(r.startYm, r.endYm)
      const wDur = months < 3 ? 0.6 : months <= 12 ? 1 : 1.2
      const endYear = Number(r.endYm.slice(0, 4))
      const age = new Date(now()).getFullYear() - endYear
      const wAge = age < 3 ? 1 : age <= 5 ? 0.8 : 0.6
      const wVia = r.via === 'link' ? 0.7 : 1
      const weight = wDur * wAge * wVia
      sum += s * weight
      w += weight
      n++
    }
    return { ...d, score: n ? Math.round((sum / w) * 10) / 10 : null, count: n }
  })
  const tagCount = new Map<string, number>()
  pub.forEach((r) => r.tags.forEach((t) => tagCount.set(t, (tagCount.get(t) || 0) + 1)))
  const tags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  return { dims, tags, total: pub.length }
}

export function topReactions(r: Reactions, n = 3) {
  return (Object.entries(r) as [ReactionKey, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
}

export function totalReactions(r: Reactions) {
  return Object.values(r).reduce((a, b) => a + b, 0)
}

/** 机审模拟（第 11 节）：高风险驳回，中风险转人审，低风险立即公开 */
export function machineAudit(text: string): { level: 'pass' | 'manual' | 'reject'; reason?: string } {
  if (/1[3-9]\d{9}/.test(text) || /\d{17}[\dxX]/.test(text)) return { level: 'reject', reason: '内容里包含手机号或证件号，请删除后再提交' }
  if (/(微信号|vx|住址|门牌|小区\d)/i.test(text)) return { level: 'reject', reason: '内容里包含联系方式或住址，请删除后再提交' }
  if (/(上床|做爱|身材|胸|裸)/.test(text)) return { level: 'reject', reason: '内容涉及性或身材相关描述，不符合评价规范' }
  if (/(公司|单位|学校|大学|同事|工资|月薪)/.test(text)) return { level: 'manual', reason: '内容可能涉及单位、学校或收入，已转人工审核' }
  return { level: 'pass' }
}

/** 输入时的隐私提示（端上检测） */
export function privacyHints(text: string) {
  const hints: string[] = []
  if (/1[3-9]\d{9}/.test(text)) hints.push('检测到手机号')
  if (/(公司|单位)/.test(text)) hints.push('可能提到了工作单位')
  if (/(学校|大学)/.test(text)) hints.push('可能提到了学校')
  if (/(住址|小区|门牌)/.test(text)) hints.push('可能提到了住址')
  if (/(工资|月薪|年薪)/.test(text)) hints.push('可能提到了收入')
  return hints
}
