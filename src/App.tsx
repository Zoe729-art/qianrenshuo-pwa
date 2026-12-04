import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { currentAccount, currentDevice, maskPhone, switchDevice, useDB } from './api/mock'
import { DEVICES } from './data/seed'
import { NavCtx, type Nav, type Route, type Tab } from './nav'
import Feed from './pages/Feed'
import Invite, { ReceivedPage } from './pages/Invite'
import InviteDetail from './pages/InviteDetail'
import Messages from './pages/Messages'
import Onboarding from './pages/Onboarding'
import Profile, { MyProfileTab } from './pages/Profile'
import ReviewDetail from './pages/ReviewDetail'
import Settings, { AccountPage, ChangePhone, Deactivate, EditProfile, MyReviews, Privacy, Rules, Viewers } from './pages/Settings'
import WriteStory, { ArchivedTopics, MyStories, StoryDetail, TopicPage } from './pages/Story'
import WriteReview, { ReviewDone } from './pages/WriteReview'
import { FollowsPage, UserFollowsPage } from './pages/Follow'
import OpsConsole from './pages/OpsConsole'
import { Icon } from './components/doodle'

function renderRoute(r: Route): ReactNode {
  const p = r.params || {}
  switch (r.page) {
    case 'profile':
      return <Profile id={p.id} />
    case 'review':
      return <ReviewDetail id={p.id} />
    case 'story':
      return <StoryDetail id={p.id} />
    case 'topic':
      return <TopicPage id={p.id} />
    case 'archivedTopics':
      return <ArchivedTopics />
    case 'writeStory':
      return <WriteStory topicId={p.topicId} />
    case 'topicOps':
      return <OpsConsole topicId={p.topicId} />
    case 'inviteDetail':
      return <InviteDetail id={p.id} />
    case 'writeReview':
      return <WriteReview inviteId={p.inviteId} />
    case 'reviewDone':
      return <ReviewDone id={p.id} audit={p.audit} targetId={p.targetId} />
    case 'receivedPage':
      return <ReceivedPage />
    case 'settings':
      return <Settings />
    case 'editProfile':
      return <EditProfile />
    case 'privacy':
      return <Privacy />
    case 'viewers':
      return <Viewers />
    case 'myReviews':
      return <MyReviews />
    case 'myStories':
      return <MyStories />
    case 'deactivate':
      return <Deactivate />
    case 'rules':
      return <Rules />
    case 'account':
      return <AccountPage />
    case 'changePhone':
      return <ChangePhone />
    case 'follows':
      return <FollowsPage initial={p.tab} />
    case 'userFollows':
      return <UserFollowsPage userId={p.id} initial={p.tab} />
  }
  return null
}

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'feed', label: '首页', icon: 'home' },
  { key: 'invite', label: '邀请', icon: 'letter' },
  { key: 'messages', label: '消息', icon: 'bell' },
  { key: 'me', label: '我的', icon: 'me' },
]

interface ConfirmState {
  title: string
  message: string
  ok?: string
  cancel?: string
  danger?: boolean
  resolve: (v: boolean) => void
}

export default function App() {
  const db = useDB()
  const [tab, setTabState] = useState<Tab>('feed')
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({ feed: [], invite: [], messages: [], me: [] })
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [sheetNode, setSheetNode] = useState<ReactNode | null>(null)
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const scrollRef = useRef<HTMLDivElement>(null)

  const stack = stacks[tab]
  const top = stack[stack.length - 1]
  const dev = currentDevice()
  const acc = currentAccount()

  // 换账号或换设备时，回到首页，清空页面栈
  const sessionKey = dev.id + '|' + db.meId
  const lastSession = useRef(sessionKey)
  useEffect(() => {
    if (lastSession.current === sessionKey) return
    lastSession.current = sessionKey
    setStacks({ feed: [], invite: [], messages: [], me: [] })
    setTabState('feed')
    setSheetNode(null)
  }, [sessionKey])

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0)
  }, [tab, stack.length, top?.page])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2200)
  }, [])

  const nav: Nav = {
    tab,
    stack,
    setTab: (t) => {
      setSheetNode(null)
      if (t === tab) setStacks((s) => ({ ...s, [t]: [] }))
      setTabState(t)
    },
    push: (page, params) => setStacks((s) => ({ ...s, [tab]: [...s[tab], { page, params }] })),
    pop: () => setStacks((s) => ({ ...s, [tab]: s[tab].slice(0, -1) })),
    replace: (page, params) => setStacks((s) => ({ ...s, [tab]: [...s[tab].slice(0, -1), { page, params }] })),
    toast,
    sheet: setSheetNode,
    confirm: (opts) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })),
  }

  const unread = db.notices.filter((n) => !n.read).length + db.follows.filter((f) => f.toUserId === db.meId && f.status === 'pending').length
  const pendingInvites = db.receivedInvites.filter((i) => i.status === 'pending').length

  let content: ReactNode
  if (!db.meId || !db.me.onboarded) content = <Onboarding key={sessionKey} />
  else if (top) content = renderRoute(top)
  else if (tab === 'feed') content = <Feed />
  else if (tab === 'invite') content = <Invite />
  else if (tab === 'messages') content = <Messages />
  else content = <MyProfileTab />

  return (
    <NavCtx.Provider value={nav}>
      <Analytics />
      <div className="stage">
        <div className="stage-side">
          <div className="stage-title">《前任说》iOS 可点击原型</div>
          <div className="stage-sub">V1 + V1.5 话题故事 · 基于 PRD V1.4.6</div>
          <ul className="stage-tips">
            <li>
              验证码固定为 <b>123456</b>
            </li>
            <li>所有数据保存在本机浏览器，不连接服务器</li>
            <li>「我的 → 设置 → 重置原型数据」可重新体验注册</li>
          </ul>
          <div className="stage-sub2">模拟多端登录</div>
          <div className="device-switch">
            {DEVICES.map((x) => {
              const logged = !!db.sessions[x.id]
              return (
                <button key={x.id} className={'device-opt' + (x.id === dev.id ? ' on' : '')} onClick={() => switchDevice(x.id)}>
                  <span className="b">{x.name}</span>
                  <span className="muted small">
                    {x.platform} · {logged ? '已登录' : '未登录'}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="stage-account">
            当前设备：<b>{dev.name}</b>
            <br />
            登录账号：{acc ? <b>{maskPhone(acc.phone)}</b> : '未登录'}
            {acc && (
              <>
                <br />
                账号 ID：<span className="mono-inline">{acc.accountId}</span>
              </>
            )}
          </div>
          <div className="stage-sub2">推荐体验路径</div>
          <ol className="stage-tips">
            <li>用 13812345678 登录老账号，直接看到已有数据</li>
            <li>切到「iPad Air」：同一账号已登录；切到「小米 14」用同一号码登录，数据一致</li>
            <li>我的 → 设置 → 账号与设备：查看 / 下线设备、更换手机号</li>
            <li>用新号码注册：生成匿名昵称 → "可以通过手机号找到我"</li>
            <li>邀请 → 授权通讯录 → 邀请评价 / 复制链接</li>
            <li>邀请 → 我收到的 → 接受"林一"的邀请 → 写评价</li>
          </ol>
        </div>
        <div className="phone">
          <div className="phone-screen">
            <div className="statusbar">
              <span className="sb-time">9:41</span>
              <span className="island" />
              <span className="sb-right">
                <span className="sb-sig">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="sb-bat" />
              </span>
            </div>
            <div className="scroll" ref={scrollRef}>
              {content}
            </div>
            {db.me.onboarded && !top && (
              <div className="tabbar">
                {TABS.map((t) => (
                  <button key={t.key} className={'tab' + (tab === t.key ? ' on' : '')} onClick={() => nav.setTab(t.key)}>
                    <span className="tab-ico">
                      <Icon name={t.icon} size={26} />
                      {t.key === 'messages' && unread > 0 && <span className="tab-badge">{unread}</span>}
                      {t.key === 'invite' && pendingInvites > 0 && <span className="tab-badge">{pendingInvites}</span>}
                    </span>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="home-indicator" />
            {sheetNode}
            {confirmState && (
              <div className="alert-mask">
                <div className="alert">
                  <div className="alert-title">{confirmState.title}</div>
                  <div className="alert-msg">{confirmState.message}</div>
                  <div className="alert-btns">
                    <button
                      onClick={() => {
                        confirmState.resolve(false)
                        setConfirmState(null)
                      }}
                    >
                      {confirmState.cancel || '取消'}
                    </button>
                    <button
                      className={confirmState.danger ? 'danger' : 'b'}
                      onClick={() => {
                        confirmState.resolve(true)
                        setConfirmState(null)
                      }}
                    >
                      {confirmState.ok || '确定'}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {toastMsg && <div className="toast">{toastMsg}</div>}
          </div>
        </div>
      </div>
      <SpeedInsights />
    </NavCtx.Provider>
  )
}
