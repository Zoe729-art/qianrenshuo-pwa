import { useSyncExternalStore } from 'react'
import { AVATARS, BLOCKED_PHONE_LIMIT, DAILY_INVITE_LIMIT, randomAnonName, randomNickname, WATCH_DAILY_ADD_LIMIT, WATCH_KEEP_DAYS, WATCH_LIMIT, type ReactionKey } from '../data/constants'
import { createSeed, daysLeft, DEVICES, emptyScoped, hourFloorIso, isoDaysAgo, isoDaysLater, machineAudit, uid, ymToIndex } from '../data/seed'
import type { Account, DB, Follow, FollowPrivacy, Img, Review, SentInvite, Story, UserScoped, Visibility, WatchNumber } from '../data/types'

/**
 * 原型的 Mock 后端：所有"接口"都在前端内存 + localStorage 中完成，
 * 不发出任何网络请求。函数签名按真实接口设计，返回 Promise 并模拟延迟。
 */

const KEY = 'qianrenshuo-proto-db-v2'
/** 当前模拟的客户端设备，单独保存，相当于各端本地的设备 ID */
const DEVICE_KEY = 'qianrenshuo-proto-device'
let deviceId = localStorage.getItem(DEVICE_KEY) || DEVICES[0].id
let db: DB = load()
const listeners = new Set<() => void>()

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw) as DB
      // "仅熟人可见"已下线：旧数据按"仅部分可见 + 当时的全部熟人"处理，可见范围不变
      saved.stories.forEach((s) => {
        if ((s.visibility as string) === 'acqOnly') {
          s.visibility = 'acqSome'
          s.allowedViewers = saved.viewers.map((v) => v.name)
        }
      })
      // 关注功能上线前保存的数据：补上演示关注关系
      if (!saved.follows) saved.follows = seedFollowsForMigration()
      // 匿名开关上线前的评价都是匿名的
      saved.reviews.forEach((r) => {
        if (r.anon === undefined) r.anon = true
      })
      // "等 TA 上线"上线前保存的数据
      if (!saved.watchList) saved.watchList = []
      if (!saved.blockedPhones) saved.blockedPhones = []
      return saved
    }
  } catch {
    /* ignore */
  }
  const seed = createSeed()
  activate(seed, sessionUserId(seed))
  return seed
}

function commit(mut: (d: DB) => void) {
  const next = structuredClone(db)
  mut(next)
  db = next
  localStorage.setItem(KEY, JSON.stringify(db))
  listeners.forEach((l) => l())
}

export function useDB() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => db,
  )
}

export function getDB() {
  return db
}

export function resetDB() {
  localStorage.removeItem(KEY)
  localStorage.removeItem(DEVICE_KEY)
  deviceId = DEVICES[0].id
  db = createSeed()
  activate(db, sessionUserId(db))
  listeners.forEach((l) => l())
}

const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms))

export class ApiError extends Error {}

// ---------------- 账号体系（D28：手机号是唯一凭证） ----------------

const SCOPED_KEYS = ['me', 'sentInvites', 'receivedInvites', 'notices', 'viewers', 'blocked', 'myRelationships', 'watchList', 'blockedPhones'] as const
const DEACTIVATE_COOLDOWN_DAYS = 180
const RE_REGISTER_MARK_DAYS = 365

/** 规范化为 E.164：接受 "138 1234 5678"、"+86 138-1234-5678"、"8613812345678" */
export function normalizePhone(input: string): string | null {
  let s = input.replace(/[\s-()]/g, '')
  if (s.startsWith('+86')) s = s.slice(3)
  else if (s.startsWith('0086')) s = s.slice(4)
  else if (s.length === 13 && s.startsWith('86')) s = s.slice(2)
  return /^1[3-9]\d{9}$/.test(s) ? '+86' + s : null
}

export function maskPhone(e164: string) {
  const n = e164.replace('+86', '')
  return `+86 ${n.slice(0, 3)}****${n.slice(7)}`
}

/** 把某个账号的私有数据换到前台；切换账号或设备时调用 */
function activate(d: DB, userId: string) {
  if (d.meId === userId) return
  if (d.meId) {
    const cur = {} as UserScoped
    SCOPED_KEYS.forEach((k) => ((cur as unknown as Record<string, unknown>)[k] = d[k]))
    d.stash[d.meId] = cur
  }
  const next = (userId && d.stash[userId]) || emptyScoped()
  const blank = emptyScoped()
  SCOPED_KEYS.forEach((k) => ((d as unknown as Record<string, unknown>)[k] = next[k] ?? blank[k]))
  if (userId) delete d.stash[userId]
  d.meId = userId
}

function sessionUserId(d: DB) {
  const s = d.sessions[deviceId]
  if (!s) return ''
  return d.accounts.find((a) => a.accountId === s.accountId)?.userId || ''
}

function deactivatedRecord(d: DB, phone: string) {
  return d.deactivatedPhones.find((x) => x.phone === phone)
}

function daysSince(iso: string) {
  return (Date.now() - new Date(iso).getTime()) / 86400000
}

export function currentDevice() {
  return DEVICES.find((x) => x.id === deviceId)!
}

export function currentAccount(): Account | undefined {
  return db.accounts.find((a) => a.userId === db.meId)
}

/** 模拟在另一台设备 / 另一个平台上打开 App */
export function switchDevice(id: string) {
  deviceId = id
  localStorage.setItem(DEVICE_KEY, id)
  commit((d) => activate(d, sessionUserId(d)))
}

export async function sendCode(phone: string) {
  await wait(300)
  const p = normalizePhone(phone)
  if (!p) throw new ApiError('请输入正确的手机号')
  const rec = deactivatedRecord(db, p)
  if (rec && daysSince(rec.at) < DEACTIVATE_COOLDOWN_DAYS) {
    throw new ApiError(`该手机号注销未满 180 天，还需 ${Math.ceil(DEACTIVATE_COOLDOWN_DAYS - daysSince(rec.at))} 天才能注册`)
  }
  return { code: '123456', isNewAccount: !db.accounts.some((a) => a.phone === p) }
}

/**
 * 验证码登录即注册：
 * - 手机号已有账号 → 登录到同一个 accountId（任何平台、任何设备都一样）
 * - 没有账号 → 新建账号 + 空白资料，进入引导
 */
export async function login(phone: string, code: string) {
  await wait(400)
  const p = normalizePhone(phone)
  if (!p) throw new ApiError('请输入正确的手机号')
  if (!/^\d{6}$/.test(code)) throw new ApiError('验证码不正确')
  let isNew = false
  commit((d) => {
    let acc = d.accounts.find((a) => a.phone === p)
    if (!acc) {
      isNew = true
      const userId = uid('u')
      const rec = deactivatedRecord(d, p)
      d.users[userId] = {
        id: userId,
        nickname: '',
        avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
        gender: '不展示',
        ageRange: '25-29',
        city: '上海',
        bio: '',
        reRegistered: !!rec && daysSince(rec.at) < DEACTIVATE_COOLDOWN_DAYS + RE_REGISTER_MARK_DAYS,
      }
      acc = { accountId: uid('acc'), phone: p, userId, createdAt: new Date().toISOString(), devices: [] }
      d.accounts.push(acc)
      d.stash[userId] = emptyScoped()
    }
    const dev = currentDevice()
    const nowIso = new Date().toISOString()
    const known = acc.devices.find((x) => x.deviceId === dev.id)
    if (known) known.lastActiveAt = nowIso
    else acc.devices.push({ deviceId: dev.id, name: dev.name, platform: dev.platform, firstLoginAt: nowIso, lastActiveAt: nowIso })
    d.sessions[dev.id] = { accountId: acc.accountId, deviceId: dev.id, token: uid('tk'), issuedAt: nowIso }
    activate(d, acc.userId)
  })
  return { isNew }
}

export async function logout() {
  await wait(200)
  commit((d) => {
    delete d.sessions[deviceId]
    activate(d, '')
  })
}

/** 让某台设备下线（不能下线当前设备，当前设备用"退出登录"） */
export async function kickDevice(targetDeviceId: string) {
  await wait(200)
  commit((d) => {
    const acc = d.accounts.find((a) => a.userId === d.meId)
    if (!acc) return
    acc.devices = acc.devices.filter((x) => x.deviceId !== targetDeviceId)
    if (d.sessions[targetDeviceId]?.accountId === acc.accountId) delete d.sessions[targetDeviceId]
  })
}

/** 更换绑定手机号：accountId 不变，评价、画像、邀请都跟着账号走 */
export async function changePhone(newPhone: string, code: string) {
  await wait(400)
  const p = normalizePhone(newPhone)
  if (!p) throw new ApiError('请输入正确的手机号')
  if (!/^\d{6}$/.test(code)) throw new ApiError('验证码不正确')
  const acc = currentAccount()
  if (!acc) throw new ApiError('请先登录')
  if (acc.phone === p) throw new ApiError('和当前手机号相同')
  if (db.accounts.some((a) => a.phone === p)) throw new ApiError('这个手机号已经注册了其他账号。一个手机号只能对应一个账号')
  const rec = deactivatedRecord(db, p)
  if (rec && daysSince(rec.at) < DEACTIVATE_COOLDOWN_DAYS) throw new ApiError('这个手机号注销未满 180 天，暂时不能绑定')
  commit((d) => {
    const a = d.accounts.find((x) => x.accountId === acc.accountId)!
    a.phone = p
    a.phoneChangedAt = new Date().toISOString()
    // 换号后按新号码匹配（9.6 节）
    if (d.me.discoverable) notifyWatchers(d, d.meId)
  })
}

export async function finishOnboarding(p: { nickname: string; avatar: string; discoverable: boolean; gender: '男' | '女' | '不展示'; ageRange: string; city: string; bio: string }) {
  await wait()
  commit((d) => {
    const u = d.users[d.meId]
    Object.assign(u, { nickname: p.nickname, avatar: p.avatar, gender: p.gender, ageRange: p.ageRange, city: p.city, bio: p.bio })
    d.me.discoverable = p.discoverable
    d.me.onboarded = true
    if (p.discoverable) notifyWatchers(d, d.meId)
  })
}

/** 系统生成的昵称：跳过已经被用掉的 */
export function freshNickname() {
  for (let i = 0; i < 50; i++) {
    const n = randomNickname()
    if (!nicknameTaken(n)) return n
  }
  return randomNickname() + Math.floor(Math.random() * 90 + 10)
}

export function nicknameTaken(name: string) {
  return Object.values(db.users).some((u) => u.id !== db.meId && u.nickname === name)
}

export function validateNickname(name: string): string | null {
  const n = name.trim()
  if (n.length < 2 || n.length > 12) return '昵称需要 2–12 个字'
  if (n.startsWith('某某')) return '"某某"是匿名发布的保留前缀，换一个吧'
  if (/\d{6,}/.test(n) || /(微信|vx|wx)/i.test(n)) return '昵称里不能包含联系方式'
  if (nicknameTaken(n)) return '这个昵称已经被用了'
  return null
}

export async function updateProfile(p: { nickname?: string; bio?: string; city?: string; ageRange?: string; gender?: '男' | '女' | '不展示'; avatar?: string }) {
  await wait()
  if (p.nickname && p.nickname !== db.users[db.meId].nickname) {
    const last = db.me.nicknameChangedAt
    if (last && Date.now() - new Date(last).getTime() < 30 * 86400000) throw new ApiError('昵称每 30 天只能改一次')
    const err = validateNickname(p.nickname)
    if (err) throw new ApiError(err)
  }
  commit((d) => {
    const u = d.users[d.meId]
    if (p.nickname && p.nickname !== u.nickname) d.me.nicknameChangedAt = new Date().toISOString()
    Object.assign(u, p)
  })
}

export async function setDiscoverable(v: boolean) {
  await wait(200)
  commit((d) => {
    d.me.discoverable = v
    if (v) notifyWatchers(d, d.meId)
    else unmatchWatchers(d, d.meId)
  })
}

export async function setPushDetail(v: boolean) {
  commit((d) => {
    d.me.pushDetail = v
  })
}

export async function authorizeContacts(mode: 'partial' | 'full' | 'none') {
  await wait(600) // 端上哈希 + 匹配
  commit((d) => {
    d.me.contactsAuth = mode
  })
}

export async function requestDeactivate() {
  await wait()
  commit((d) => {
    d.me.deactivateAt = isoDaysLater(7)
  })
}

export async function cancelDeactivate() {
  await wait()
  commit((d) => {
    d.me.deactivateAt = undefined
  })
}

/**
 * 演示：跳过 7 天冷静期立即完成注销。
 * 账号删除、所有设备下线，手机号写入注销记录（180 天内不能注册，之后重注册挂标记 1 年）
 */
export async function finalizeDeactivate() {
  await wait()
  commit((d) => {
    const acc = d.accounts.find((a) => a.userId === d.meId)
    if (!acc) return
    const userId = acc.userId
    d.deactivatedPhones = d.deactivatedPhones.filter((x) => x.phone !== acc.phone)
    d.deactivatedPhones.push({ phone: acc.phone, at: new Date().toISOString() })
    d.accounts = d.accounts.filter((a) => a.accountId !== acc.accountId)
    Object.keys(d.sessions).forEach((k) => {
      if (d.sessions[k].accountId === acc.accountId) delete d.sessions[k]
    })
    d.reviews = d.reviews.filter((r) => r.targetUserId !== userId && r.authorUserId !== userId)
    d.stories = d.stories.filter((s) => s.authorUserId !== userId)
    d.follows = d.follows.filter((f) => f.fromUserId !== userId && f.toUserId !== userId)
    delete d.users[userId]
    d.meId = ''
    const blank = emptyScoped()
    SCOPED_KEYS.forEach((k) => ((d as unknown as Record<string, unknown>)[k] = blank[k]))
  })
}

// ---------------- 等 TA 上线（D34） ----------------

export function watchExpired(w: WatchNumber) {
  return daysLeft(w.expireAt) <= 0
}

function scopeOf(d: DB, userId: string): UserScoped | undefined {
  return userId === d.meId ? d : d.stash[userId]
}

/** 号码对应的用户可以被 viewerPhone 找到：已注册、打开了"可以通过手机号找到我"、没屏蔽对方 */
function findableUserId(d: DB, phone: string, viewerPhone?: string) {
  const acc = d.accounts.find((a) => a.phone === phone)
  if (!acc) return undefined
  const s = scopeOf(d, acc.userId)
  if (!s?.me.onboarded || !s.me.discoverable) return undefined
  if (viewerPhone && (s.blockedPhones ?? []).includes(viewerPhone)) return undefined
  return acc.userId
}

/** TA 注册完成或打开"可以通过手机号找到我"时，提醒添加过 TA 号码的人 */
function notifyWatchers(d: DB, targetUserId: string) {
  const phone = d.accounts.find((a) => a.userId === targetUserId)?.phone
  if (!phone) return
  for (const acc of d.accounts) {
    if (acc.userId === targetUserId) continue
    const s = scopeOf(d, acc.userId)
    const w = s?.watchList?.find((x) => x.phone === phone && !x.matchedUserId && !watchExpired(x))
    if (!s || !w || !findableUserId(d, phone, acc.phone)) continue
    w.matchedUserId = targetUserId
    // 只显示添加者自己填的备注名，不显示对方昵称（D15）
    s.notices.unshift({ id: uid('n'), type: 'online', title: '你添加的号码上线了', body: `你添加的「${w.name}」也来到前任说了，要邀请 TA 评价你吗？`, at: new Date().toISOString(), read: false, link: { page: 'contacts' } })
  }
}

/** TA 关闭"可以通过手机号找到我"或屏蔽了某些号码：从对应的人的列表里退回"等待上线" */
function unmatchWatchers(d: DB, targetUserId: string, onlyPhones?: string[]) {
  for (const acc of d.accounts) {
    if (onlyPhones && !onlyPhones.includes(acc.phone)) continue
    scopeOf(d, acc.userId)?.watchList?.forEach((w) => {
      if (w.matchedUserId === targetUserId) w.matchedUserId = undefined
    })
  }
}

export async function addWatchNumber(name: string, phoneInput: string) {
  await wait()
  const n = name.trim()
  if (!n) throw new ApiError('给 TA 写个备注名吧')
  if (n.length > 12) throw new ApiError('备注名最多 12 个字')
  const p = normalizePhone(phoneInput)
  if (!p) throw new ApiError('请输入正确的手机号')
  const acc = currentAccount()
  if (acc?.phone === p) throw new ApiError('不能添加自己的手机号')
  const live = db.watchList.filter((w) => !watchExpired(w))
  if (live.some((w) => w.phone === p)) throw new ApiError('这个号码已经添加过了')
  if (live.length >= WATCH_LIMIT) throw new ApiError(`最多添加 ${WATCH_LIMIT} 个号码，可以先删掉一些`)
  if ((db.me.watchAddsToday ?? 0) >= WATCH_DAILY_ADD_LIMIT) throw new ApiError(`今天已经添加了 ${WATCH_DAILY_ADD_LIMIT} 个号码，明天再来吧`)
  commit((d) => {
    d.watchList = d.watchList.filter((w) => !watchExpired(w))
    d.watchList.unshift({
      id: uid('w'),
      name: n,
      phone: p,
      phoneMask: maskPhone(p).replace('+86 ', ''),
      createdAt: new Date().toISOString(),
      expireAt: isoDaysLater(WATCH_KEEP_DAYS),
      matchedUserId: findableUserId(d, p, acc?.phone),
    })
    d.me.watchAddsToday = (d.me.watchAddsToday ?? 0) + 1
  })
}

export async function removeWatchNumber(id: string) {
  await wait(200)
  commit((d) => {
    d.watchList = d.watchList.filter((w) => w.id !== id)
  })
}

export async function addBlockedPhone(phoneInput: string) {
  await wait(200)
  const p = normalizePhone(phoneInput)
  if (!p) throw new ApiError('请输入正确的手机号')
  if (currentAccount()?.phone === p) throw new ApiError('这是你自己的手机号')
  if (db.blockedPhones.includes(p)) throw new ApiError('这个号码已经在列表里了')
  if (db.blockedPhones.length >= BLOCKED_PHONE_LIMIT) throw new ApiError(`最多屏蔽 ${BLOCKED_PHONE_LIMIT} 个号码`)
  commit((d) => {
    d.blockedPhones.unshift(p)
    unmatchWatchers(d, d.meId, [p])
  })
}

export async function removeBlockedPhone(phone: string) {
  await wait(200)
  commit((d) => {
    d.blockedPhones = d.blockedPhones.filter((x) => x !== phone)
    if (d.me.discoverable) notifyWatchers(d, d.meId)
  })
}

// ---------------- 邀请 ----------------

export function checkConflict(startYm: string, endYm: string, ignoreLabel?: string): string | null {
  const s = ymToIndex(startYm)
  const e = ymToIndex(endYm)
  if (s > e) return '开始时间不能晚于结束时间'
  const nowIdx = new Date().getFullYear() * 12 + new Date().getMonth()
  if (e >= nowIdx) return '只能邀请已经结束的关系：结束时间需要早于本月'
  for (const r of db.myRelationships) {
    if (r.label === ignoreLabel) continue
    const rs = ymToIndex(r.startYm)
    const re = ymToIndex(r.endYm)
    const overlap = Math.min(e, re) - Math.max(s, rs) + 1
    // 允许首尾重合 1 个月作为过渡容差（9.1 节）
    if (overlap > 1) return `和你已确认的一段关系（${r.label}，${r.startYm} 至 ${r.endYm}）时间重叠。前任说不支持并行关系`
  }
  return null
}

function assertInviteQuota() {
  if (db.me.invitesToday >= DAILY_INVITE_LIMIT) throw new ApiError(`今天的 ${DAILY_INVITE_LIMIT} 个邀请额度已经用完，明天再来吧`)
}

export async function sendInvite(contactId: string, startYm: string, endYm: string) {
  await wait()
  assertInviteQuota()
  // 通讯录匹配到的联系人，或"等 TA 上线"里已经上线的号码（D34）
  const c = db.contacts.find((x) => x.id === contactId) ?? db.watchList.find((w) => w.id === contactId && w.matchedUserId)
  if (!c) throw new ApiError('联系人不存在')
  // 和同一个人的关系（例如刚评价过对方，再反向邀请）不算并行
  const err = checkConflict(startYm, endYm, c.name)
  if (err) throw new ApiError(err)
  const exist = db.sentInvites.find((i) => i.contactName === c.name)
  if (exist && exist.status !== 'noresponse') throw new ApiError('你已经邀请过 TA 了')
  if (exist && exist.status === 'noresponse') throw new ApiError('对方暂未回应，90 天冷却期内不能再次邀请')
  commit((d) => {
    d.sentInvites.unshift({
      id: uid('si'),
      contactName: c.name,
      toUserId: c.matchedUserId,
      via: 'contacts',
      startYm,
      endYm,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: hourFloorIso(),
    })
    d.me.invitesToday += 1
    // 匹配成功并发出邀请后，号码记录就不再需要
    d.watchList = d.watchList.filter((w) => w.id !== contactId)
  })
}

export async function createInviteLink(startYm: string, endYm: string) {
  await wait()
  assertInviteQuota()
  const err = checkConflict(startYm, endYm)
  if (err) throw new ApiError(err)
  const code = Math.random().toString(36).slice(2, 8).toUpperCase()
  const inv: SentInvite = {
    id: uid('si'),
    contactName: '链接邀请 · 待认领',
    via: 'link',
    startYm,
    endYm,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: hourFloorIso(),
    linkCode: code,
  }
  commit((d) => {
    d.sentInvites.unshift(inv)
    d.me.invitesToday += 1
  })
  return {
    url: `https://qianrenshuo.app/i/${code}`,
    token: `€${code}€ 有位老朋友想听听你的看法，复制这段话打开「前任说」`,
    expireAt: isoDaysLater(7),
  }
}

export async function respondInvite(id: string, action: 'accept' | 'decline' | 'block', fixYm?: { startYm: string; endYm: string }) {
  await wait()
  commit((d) => {
    const inv = d.receivedInvites.find((i) => i.id === id)
    if (!inv) return
    if (action === 'accept') {
      inv.status = 'accepted'
      if (fixYm) Object.assign(inv, fixYm)
      d.myRelationships.push({ startYm: inv.startYm, endYm: inv.endYm, label: inv.contactName || d.users[inv.fromUserId].nickname })
    } else {
      inv.status = 'noresponse'
      inv.blocked = action === 'block'
      if (action === 'block') d.blocked.push(inv.contactName || d.users[inv.fromUserId].nickname)
    }
  })
}

export async function requestExtension(id: string) {
  await wait()
  commit((d) => {
    const inv = d.receivedInvites.find((i) => i.id === id)
    if (inv) inv.extensionRequested = true
  })
}

export async function handleExtension(noticeId: string, approve: boolean) {
  await wait()
  commit((d) => {
    const n = d.notices.find((x) => x.id === noticeId)
    if (!n) return
    n.actionDone = approve ? '已同意，对方可以再看 180 天' : '已拒绝，到期后自动收回'
    n.read = true
    if (approve) {
      const v = d.viewers.find((x) => x.name === '周屿')
      if (v) v.until = isoDaysLater(185)
    }
  })
}

export async function revokeViewer(name: string) {
  await wait(200)
  commit((d) => {
    d.viewers = d.viewers.filter((v) => v.name !== name)
  })
}

// ---------------- 评价 ----------------

export interface ReviewDraft {
  inviteId: string
  kind: 'oneliner' | 'story'
  title: string
  body: string
  images: Img[]
  scores: Review['scores']
  tags: string[]
  hideYear: boolean
  anon: boolean
}

export async function submitReview(draft: ReviewDraft) {
  await wait(700)
  const audit = machineAudit(draft.title + draft.body)
  if (audit.level === 'reject') throw new ApiError(audit.reason)
  const inv = db.receivedInvites.find((i) => i.id === draft.inviteId)
  if (!inv) throw new ApiError('邀请不存在')
  const id = uid('rv')
  commit((d) => {
    d.reviews.unshift({
      id,
      targetUserId: inv.fromUserId,
      authorUserId: d.meId,
      kind: draft.kind,
      title: draft.kind === 'story' ? draft.title : undefined,
      body: draft.body,
      images: draft.images,
      scores: draft.scores,
      tags: draft.tags,
      startYm: inv.startYm,
      endYm: inv.endYm,
      hideYear: draft.hideYear,
      anon: draft.anon,
      via: 'contacts',
      createdAt: new Date().toISOString(),
      status: audit.level === 'manual' ? 'reviewing' : 'published',
      reactions: { hug: 0, frown: 0, metoo: 0, sour: 0, red: 0, green: 0, learned: 0, melon: 0 },
    })
    const ri = d.receivedInvites.find((i) => i.id === draft.inviteId)!
    ri.status = 'done'
    ri.reviewId = id
    ri.accessUntil = isoDaysLater(90)
  })
  return { id, audit }
}

/** 演示用：人审通过 */
export async function approveManual(reviewId: string) {
  await wait(300)
  commit((d) => {
    const r = d.reviews.find((x) => x.id === reviewId)
    if (r) r.status = 'published'
  })
}

/** 评价者切换匿名 / 显示昵称（D32），随时可改 */
export async function setReviewAnon(id: string, anon: boolean) {
  await wait(200)
  commit((d) => {
    const r = d.reviews.find((x) => x.id === id)
    if (r && r.authorUserId === d.meId) r.anon = anon
  })
}

export async function replyReview(id: string, text: string) {
  await wait()
  const t = text.trim()
  if (t.length < 2) throw new ApiError('回复太短了')
  if (/(你就是|他叫|她叫|名字是|在.{0,6}(公司|学校)上班)/.test(t)) throw new ApiError('回复里不能点名或透露评价者的身份')
  const audit = machineAudit(t)
  if (audit.level === 'reject') throw new ApiError(audit.reason)
  commit((d) => {
    const r = d.reviews.find((x) => x.id === id)
    if (r && !r.reply) r.reply = { text: t, at: new Date().toISOString() }
  })
}

export async function addSupplement(id: string, text: string) {
  await wait()
  if (text.trim().length < 10) throw new ApiError('后续补充至少写 10 个字')
  const audit = machineAudit(text)
  if (audit.level === 'reject') throw new ApiError(audit.reason)
  commit((d) => {
    const r = d.reviews.find((x) => x.id === id)
    if (r && !r.supplement) r.supplement = { text: text.trim(), at: new Date().toISOString() }
  })
}

export async function deleteMyReview(id: string) {
  await wait()
  commit((d) => {
    d.reviews = d.reviews.filter((x) => x.id !== id)
  })
}

export async function react(kind: 'review' | 'story', id: string, key: ReactionKey) {
  commit((d) => {
    const list = kind === 'review' ? d.reviews : d.stories
    const item = list.find((x) => x.id === id)
    if (!item) return
    if (item.myReaction) item.reactions[item.myReaction] -= 1
    if (item.myReaction === key) {
      item.myReaction = undefined
    } else {
      item.reactions[key] += 1
      item.myReaction = key
    }
  })
}

export async function report(_id: string, _reason: string) {
  await wait()
}

export async function appeal(_id: string, _reason: string) {
  await wait()
}

// ---------------- 话题故事 ----------------

export function newAnonName() {
  return randomAnonName()
}

export async function publishStory(p: { topicId: string; title: string; body: string; images: Img[]; anon: boolean; anonName?: string; visibility: Visibility; allowedViewers?: string[] }) {
  await wait(600)
  if (!p.title.trim()) throw new ApiError('请填写标题')
  if (p.body.trim().length < 30) throw new ApiError('故事至少写 30 个字')
  if (!p.anon && p.visibility === 'acqSome' && !p.allowedViewers?.length) throw new ApiError('请至少选择一位能看的熟人')
  const audit = machineAudit(p.title + p.body)
  if (audit.level === 'reject') throw new ApiError(audit.reason)
  const st: Story = {
    id: uid('st'),
    authorUserId: db.meId,
    anon: p.anon,
    anonName: p.anon ? p.anonName : undefined,
    topicId: p.topicId,
    title: p.title.trim(),
    body: p.body.trim(),
    images: p.images,
    visibility: p.anon ? 'all' : p.visibility,
    allowedViewers: !p.anon && p.visibility === 'acqSome' ? p.allowedViewers : undefined,
    createdAt: new Date().toISOString(),
    status: audit.level === 'manual' ? 'reviewing' : 'published',
    reactions: { hug: 0, frown: 0, metoo: 0, sour: 0, red: 0, green: 0, learned: 0, melon: 0 },
  }
  commit((d) => {
    d.stories.unshift(st)
    d.me.firstStoryHintShown = true
  })
  return { story: st, audit }
}

export async function setStoryVisibility(id: string, v: Visibility, allowedViewers?: string[]) {
  await wait(200)
  if (v === 'acqSome' && !allowedViewers?.length) throw new ApiError('请至少选择一位能看的熟人')
  commit((d) => {
    const s = d.stories.find((x) => x.id === id)
    if (!s) return
    s.visibility = v
    s.allowedViewers = v === 'acqSome' ? allowedViewers : undefined
  })
}

export async function deleteStory(id: string) {
  await wait()
  commit((d) => {
    d.stories = d.stories.filter((x) => x.id !== id)
  })
}

// ---------------- 关注（D31） ----------------

/** 一方取关或移除后，另一方的关注重新计时的天数 */
export const UNFOLLOW_REMAIN_DAYS = 90
/** 被关注者可以授予的时长；null 表示长期 */
export const GRANT_OPTIONS: { days: number | null; label: string }[] = [
  { days: 7, label: '7 天' },
  { days: 30, label: '30 天' },
  { days: 90, label: '90 天' },
  { days: 180, label: '180 天' },
  { days: null, label: '长期' },
]
const MESSAGE_MAX = 100

function seedFollowsForMigration(): Follow[] {
  return createSeed().follows
}

function isLive(f: Follow) {
  if (f.status !== 'active') return false
  return !f.until || new Date(f.until).getTime() > Date.now()
}

export function findFollow(d: DB, from: string, to: string) {
  return d.follows.find((f) => f.fromUserId === from && f.toUserId === to)
}

/** 当前有效的关注 */
export function liveFollow(d: DB, from: string, to: string) {
  const f = findFollow(d, from, to)
  return f && isLive(f) ? f : undefined
}

export function following(d: DB, userId: string) {
  return d.follows.filter((f) => f.fromUserId === userId && isLive(f))
}

export function followers(d: DB, userId: string) {
  return d.follows.filter((f) => f.toUserId === userId && isLive(f))
}

/** 已过期、可以申请续期的关注 */
export function expiredFollowing(d: DB, userId: string) {
  return d.follows.filter((f) => f.fromUserId === userId && f.status === 'active' && !isLive(f))
}

export function pendingRequests(d: DB, userId: string) {
  return d.follows.filter((f) => f.toUserId === userId && f.status === 'pending')
}

/** 互关状态变化后，统一刷新两条边：互关则长期；不再互关则按规则计时 */
function syncMutual(d: DB, a: string, b: string) {
  const ab = findFollow(d, a, b)
  const ba = findFollow(d, b, a)
  const both = !!ab && !!ba && isLive(ab) && isLive(ba)
  ;[ab, ba].forEach((f) => {
    if (!f || f.status !== 'active') return
    if (both) {
      f.mutual = true
      f.until = null
    } else if (f.mutual) {
      // 刚从互关变成单向：剩下这一方按 90 天重新计时；当初被授予长期的保持长期
      f.mutual = false
      f.until = f.grantDays === null ? null : isoDaysLater(UNFOLLOW_REMAIN_DAYS)
    }
  })
}

/** 别人能否看到某人的关注信息（D31：隐私设置） */
export function canSeeFollowInfo(d: DB, ownerId: string, viewerId: string) {
  if (ownerId === viewerId) return true
  const p: FollowPrivacy = d.users[ownerId]?.followPrivacy ?? 'all'
  if (p === 'all') return true
  if (p === 'mutual') return !!liveFollow(d, ownerId, viewerId) && !!liveFollow(d, viewerId, ownerId)
  return false
}

export async function requestFollow(toUserId: string, message: string) {
  await wait(400)
  const text = message.trim()
  if (text.length > MESSAGE_MAX) throw new ApiError(`留言最多 ${MESSAGE_MAX} 字`)
  if (text) {
    const audit = machineAudit(text)
    if (audit.level === 'reject') throw new ApiError(audit.reason)
  }
  const exist = findFollow(db, db.meId, toUserId)
  if (exist?.status === 'blocked') throw new ApiError('对方暂时不接受你的关注申请')
  if (exist?.status === 'pending') throw new ApiError('已经申请过了，等对方处理')
  if (exist && isLive(exist)) throw new ApiError('你已经在关注 TA 了')
  if (exist?.status === 'rejected' && Date.now() - new Date(exist.requestedAt).getTime() < 7 * 86400000) throw new ApiError('对方没有通过，7 天后可以再申请')
  commit((d) => {
    const old = findFollow(d, d.meId, toUserId)
    const renew = !!old && old.status === 'active'
    d.follows = d.follows.filter((f) => f !== old && !(f.fromUserId === d.meId && f.toUserId === toUserId))
    d.follows.push({ id: uid('fo'), fromUserId: d.meId, toUserId, status: 'pending', message: text || undefined, requestedAt: new Date().toISOString(), renew })
  })
}

export async function cancelFollowRequest(toUserId: string) {
  await wait(200)
  commit((d) => {
    d.follows = d.follows.filter((f) => !(f.fromUserId === d.meId && f.toUserId === toUserId && f.status === 'pending'))
  })
}

/** 处理别人对我的申请：同意并授予时长 / 拒绝 / 拒绝并屏蔽 */
export async function respondFollow(id: string, action: 'approve' | 'reject' | 'block', grantDays: number | null = 90) {
  await wait(300)
  commit((d) => {
    const f = d.follows.find((x) => x.id === id)
    if (!f) return
    if (action === 'approve') {
      f.status = 'active'
      f.grantDays = grantDays
      f.grantedAt = new Date().toISOString()
      f.until = grantDays === null ? null : isoDaysLater(grantDays)
      syncMutual(d, f.fromUserId, f.toUserId)
    } else {
      f.status = action === 'block' ? 'blocked' : 'rejected'
    }
  })
}

/** 修改我授予某位关注者的时长（从现在开始重新计算） */
export async function setFollowerGrant(fromUserId: string, grantDays: number | null) {
  await wait(200)
  commit((d) => {
    const f = findFollow(d, fromUserId, d.meId)
    if (!f) return
    f.grantDays = grantDays
    f.grantedAt = new Date().toISOString()
    if (!f.mutual) f.until = grantDays === null ? null : isoDaysLater(grantDays)
  })
}

/** 我取关别人 */
export async function unfollow(toUserId: string) {
  await wait(200)
  commit((d) => {
    d.follows = d.follows.filter((f) => !(f.fromUserId === d.meId && f.toUserId === toUserId))
    syncMutual(d, d.meId, toUserId)
  })
}

/** 我把某位关注者移除（对方不收到通知） */
export async function removeFollower(fromUserId: string) {
  await wait(200)
  commit((d) => {
    d.follows = d.follows.filter((f) => !(f.fromUserId === fromUserId && f.toUserId === d.meId))
    syncMutual(d, fromUserId, d.meId)
  })
}

export async function setFollowPrivacy(p: FollowPrivacy) {
  await wait(150)
  commit((d) => {
    d.users[d.meId].followPrivacy = p
  })
}

/** 演示：对方同意了我发出的申请（对方授予 30 天） */
export async function simulateApproveMine(toUserId: string) {
  await wait(300)
  commit((d) => {
    const f = findFollow(d, d.meId, toUserId)
    if (!f || f.status !== 'pending') return
    f.status = 'active'
    f.grantDays = 30
    f.grantedAt = new Date().toISOString()
    f.until = isoDaysLater(30)
    syncMutual(d, d.meId, toUserId)
    d.notices.unshift({ id: uid('n'), type: 'follow', title: '关注申请通过了', body: `${d.users[toUserId].nickname} 同意了你的关注，有效期 30 天`, at: new Date().toISOString(), read: false })
  })
}

// ---------------- 话题运营（D33） ----------------

/** 对故事执行精选 / 置顶 / 降权 / 下线等操作，记录日志并发站内通知（原型演示，非持久化日志） */
export async function topicOp(storyId: string, op: 'feature' | 'unfeature' | 'pin' | 'unpin' | 'deprioritize' | 'restore' | 'takedown', note?: string) {
  await wait(300)
  commit((d) => {
    const s = d.stories.find((x) => x.id === storyId)
    if (!s) return
    const pinUntil = new Date(Date.now() + 7 * 86400000).toISOString()
    const featUntil = new Date(Date.now() + 72 * 3600000).toISOString()
    if (op === 'feature') { s.featured = true; s.featuredAt = new Date().toISOString(); s.featuredUntil = featUntil }
    if (op === 'unfeature') { s.featured = false }
    if (op === 'pin') { s.pinned = true; s.pinnedAt = new Date().toISOString(); s.pinnedUntil = pinUntil }
    if (op === 'unpin') { s.pinned = false }
    if (op === 'deprioritize') { s.deprioritized = true; s.featured = false; s.pinned = false }
    if (op === 'restore') { s.deprioritized = false }
    if (op === 'takedown') { s.status = 'reviewing'; s.featured = false; s.pinned = false }
    // 精选/置顶时通知作者（D33）
    if ((op === 'feature' || op === 'pin') && s.authorUserId === d.meId) {
      const label = op === 'pin' ? '置顶' : '精选'
      d.notices.unshift({
        id: uid('n'),
        type: 'system',
        title: `你有一篇故事被选为本周${label} 🎉`,
        body: `「${s.title}」`,
        at: new Date().toISOString(),
        read: false,
      })
    }
    // 记录操作日志
    if (!d.topicOpsLog) d.topicOpsLog = []
    d.topicOpsLog.unshift({ id: uid('log'), storyId, storyTitle: s.title, op, note, at: new Date().toISOString() })
  })
}

// ---------------- 消息 ----------------

export function markAllRead() {
  commit((d) => {
    d.notices.forEach((n) => {
      if (!n.pendingAction || n.actionDone) n.read = true
    })
  })
}

export function pushNotice(type: DB['notices'][number]['type'], title: string, body: string) {
  commit((d) => {
    d.notices.unshift({ id: uid('n'), type, title, body, at: new Date().toISOString(), read: false })
  })
}

/** 演示：模拟对方完成评价（随机延迟后通知，D10） */
export function simulateInviteAccepted() {
  commit((d) => {
    const inv = d.sentInvites.find((i) => i.status === 'pending' && i.via === 'contacts')
    if (inv) {
      inv.status = 'accepted'
      inv.updatedAt = hourFloorIso()
    }
  })
}

export { isoDaysAgo }
