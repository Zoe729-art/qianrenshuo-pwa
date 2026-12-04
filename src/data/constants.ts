export type DimKey =
  | 'communication'
  | 'respect'
  | 'stable'
  | 'responsible'
  | 'caring'
  | 'heartbeat'
  | 'generous'
  | 'breakup'

export interface Dimension {
  key: DimKey
  name: string
  short: string
  def: string
  high: string
  low: string
}

export const DIMENSIONS: Dimension[] = [
  {
    key: 'communication',
    name: '沟通',
    short: '沟通',
    def: '有了问题能不能说出来、谈得开',
    high: '吵架后 TA 会主动说"我们聊聊吧"，把哪里不舒服讲清楚，而不是让我去猜',
    low: '一不高兴就回"嗯""随便"，追问就说"没事"，过了三天才知道是因为我没回消息',
  },
  {
    key: 'respect',
    name: '尊重与边界',
    short: '边界',
    def: '是否尊重对方的空间、选择和社交',
    high: '我说周末想和朋友出去，TA 说"玩得开心，结束了要接你吗"；从不翻我的手机',
    low: '要求我报备每个异性朋友，查聊天记录，我和朋友聚会时打十几个电话',
  },
  {
    key: 'stable',
    name: '情绪稳定',
    short: '情绪',
    def: '情绪起伏时会不会伤到对方',
    high: '我搞砸了旅行订票，TA 第一句是"没事，我们看看还有什么方案"，没有一句埋怨',
    low: '一点小事就摔门、拉黑；冷战一周，然后突然像什么都没发生过',
  },
  {
    key: 'responsible',
    name: '责任与承诺',
    short: '责任',
    def: '说到做不做得到，遇到事情有没有担当',
    high: '答应陪我去复查，提前请好了假；做错了事会认，也会改',
    low: '约好的见家长临时放鸽子；"下次一定"说了很多遍，一次都没兑现',
  },
  {
    key: 'caring',
    name: '体贴与陪伴',
    short: '体贴',
    def: '是否在意你、愿不愿意为你花时间',
    high: '记得我随口说过想吃的那家店，加班到很晚还是来接我',
    low: '我生病发烧，TA 回了句"多喝热水"，继续打游戏',
  },
  {
    key: 'heartbeat',
    name: '心动感',
    short: '心动',
    def: '和 TA 在一起时的心动和亲近感，会不会想靠近 TA',
    high: '在一起好几年，TA 走过来牵我的手，我还是会心跳加速；分开一天就会想 TA',
    low: '很早就没了那种想靠近的感觉，在一起更像室友',
  },
  {
    key: 'generous',
    name: '舍得',
    short: '舍得',
    def: '愿不愿意为你花心思、花时间、花钱，给得自然不计较',
    high: '看到我多看了两眼的东西，过几天就出现在桌上；吃饭从来不算"这顿该谁请"',
    low: '每次吃饭都要 AA 到小数点；我生日那天说"这些都是形式"',
  },
  {
    key: 'breakup',
    name: '分手体面度',
    short: '体面',
    def: '分手时是否坦诚、好聚好散',
    high: '当面把话说清楚，东西整理好还回来，之后也没有在朋友面前说我坏话',
    low: '一条消息就结束了，然后拉黑；之后在共同好友圈里传我的坏话',
  },
]

export const TAGS_POSITIVE = [
  '情绪稳定',
  '会道歉',
  '有边界感',
  '愿意沟通',
  '靠谱',
  '体贴',
  '尊重对方',
  '好聚好散',
  '一起成长',
  '让人心动',
  '很有安全感',
  '舍得为你花心思',
]

export const TAGS_NEGATIVE = [
  '冷暴力',
  '控制欲强',
  '回避沟通',
  '忽冷忽热',
  '不守承诺',
  '过度依赖',
  '爱翻旧账',
  '慢慢没了心动',
  '算得太清楚',
]

export type ReactionKey = 'hug' | 'frown' | 'metoo' | 'sour' | 'red' | 'green' | 'learned' | 'melon'

export const REACTIONS: { key: ReactionKey; label: string }[] = [
  { key: 'hug', label: '抱抱' },
  { key: 'frown', label: '皱眉' },
  { key: 'metoo', label: '我也是' },
  { key: 'sour', label: '酸了' },
  { key: 'red', label: '红旗' },
  { key: 'green', label: '绿旗' },
  { key: 'learned', label: '学到了' },
  { key: 'melon', label: '吃瓜' },
]

export type TopicType = 'weekly' | 'evergreen' | 'archived'

export interface Topic {
  id: string
  name: string
  count: number
  type: TopicType
  /** 本周话题的结束时间（ISO） */
  endsAt?: string
}

export const TOPICS: Topic[] = [
  { id: 't1', name: '分手那天最体面的一件事', count: 1286, type: 'weekly', endsAt: '2026-12-07T00:00:00+08:00' },
  { id: 't2', name: 'TA 做过最舍得的一件事', count: 932, type: 'evergreen' },
  { id: 't3', name: '第一次觉得我们不合适的瞬间', count: 2104, type: 'archived' },
  { id: 't4', name: '如果能对当年的自己说一句话', count: 765, type: 'evergreen' },
  { id: 't5', name: '我的第一段感情', count: 1430, type: 'evergreen' },
]

/** 当前本周话题（取第一个 weekly 类型，模拟运营每周切换） */
export function currentWeeklyTopic(): Topic {
  return TOPICS.find((t) => t.type === 'weekly') ?? TOPICS[0]
}

/** 常青话题（长期保留） */
export function evergreenTopics(): Topic[] {
  return TOPICS.filter((t) => t.type === 'evergreen')
}

/** 往期话题（已归档） */
export function archivedTopics(): Topic[] {
  return TOPICS.filter((t) => t.type === 'archived')
}

export const NICK_ADJ = ['不回消息的', '熬夜的', '迟到的', '嘴硬的', '慢热的', '爱发呆的', '怕冷的', '话很多的', '路痴的', '早睡失败的', '没带伞的', '想太多的']
export const NICK_NOUN = ['猫', '柠檬', '晚风', '橘子', '海盐', '月亮', '鲸鱼', '云朵', '汽水', '仙人掌', '耳机', '路灯']
/** 系统生成的头像：手绘线稿 + 固定底色（见 components/doodle.tsx） */
export const AVATARS = ['girl', 'flower', 'dog', 'cat', 'boy', 'bunny', 'bear', 'moon', 'cloud', 'cactus', 'fish', 'mushroom']

export const ANON_OBJECTS = ['一颗橘子', '半杯拿铁', '旧雨伞', '一张车票', '褪色的围巾', '没寄出的信', '一盏路灯', '两只耳机', '一束干花', '半块月饼', '一枚书签', '空的易拉罐']

export const GUIDE_QUESTIONS = ['印象最深的一件事？', 'TA 让你最感激的一点？', '如果能重来，你希望 TA 改变什么？', '分手那天发生了什么？']

export const CITIES = ['上海', '北京', '杭州', '深圳', '广州', '成都', '南京', '武汉']
export const AGE_RANGES = ['18-24', '25-29', '30-34', '35-39', '40+']

export const DAILY_INVITE_LIMIT = 5

/** 等 TA 上线（D34） */
export const WATCH_LIMIT = 20
export const WATCH_KEEP_DAYS = 180
export const WATCH_DAILY_ADD_LIMIT = 10
export const BLOCKED_PHONE_LIMIT = 50

/** 原型里的"今天"，与 PRD 日期保持一致 */
export const TODAY = new Date('2026-12-01T10:00:00+08:00')

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function randomNickname() {
  return pick(NICK_ADJ) + pick(NICK_NOUN)
}

export function randomAnonName() {
  return '某某 · ' + pick(ANON_OBJECTS)
}
