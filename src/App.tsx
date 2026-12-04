import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { currentDevice, useDB } from './api/mock'
import { NavCtx, type Nav, type Route, type Tab } from './nav'
import Feed from './pages/Feed'
import Invite, { ReceivedPage } from './pages/Invite'
import InviteDetail from './pages/InviteDetail'
import Messages from './pages/Messages'
import Onboarding from './pages/Onboarding'
import Profile, { MyProfileTab } from './pages/Profile'
import ReviewDetail from './pages/ReviewDetail'
import Settings, { AccountPage, BlockedPhones, ChangePhone, Deactivate, EditProfile, MyReviews, Privacy, Rules, Viewers } from './pages/Settings'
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
    case 'blockedPhones':
      return <BlockedPhones />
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
      <div className="app">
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
      <SpeedInsights />
    </NavCtx.Provider>
  )
}
