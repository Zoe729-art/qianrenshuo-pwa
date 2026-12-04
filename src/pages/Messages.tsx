import { handleExtension, markAllRead, pendingRequests, useDB } from '../api/mock'
import { Empty, LargeTitle } from '../components/ui'
import { relTime } from '../data/seed'
import { useNav } from '../nav'
import { Icon } from '../components/doodle'

const ICON: Record<string, string> = {
  online: 'contacts',
  invite: 'letter',
  review: 'book',
  reply: 'chat',
  audit: 'shield',
  weekly: 'chart',
  access: 'clock',
  follow: 'me',
  extension: 'key',
  system: 'bell',
}

export default function Messages() {
  const db = useDB()
  const nav = useNav()
  const unread = db.notices.filter((n) => !n.read).length
  const reqs = pendingRequests(db, db.meId)
  return (
    <div className="page">
      <LargeTitle right={unread > 0 && <button className="link-btn" onClick={markAllRead}>全部已读</button>}>消息</LargeTitle>
      <div className="list pad">
        <div className="lock-preview">
          <div className="lock-time">10:24</div>
          <div className="lock-card">
            <span className="lock-app">前任说</span>
            <span>{db.me.pushDetail ? db.notices[0]?.body : '你有一条新消息'}</span>
          </div>
          <div className="muted small center">锁屏推送预览 · 默认不显示详情（可在隐私设置中修改）</div>
        </div>
        {reqs.length > 0 && (
          <div className="card notice unread" onClick={() => nav.push('follows', { tab: 'requests' })}>
            <div className="notice-ico follow-ico">
              <Icon name="me" size={30} />
            </div>
            <div className="grow">
              <div className="row between">
                <span className="b">关注申请</span>
                <span className="chevron">→</span>
              </div>
              <div className="notice-body">
                {reqs
                  .slice(0, 2)
                  .map((f) => db.users[f.fromUserId]?.nickname)
                  .join('、')}
                {reqs.length > 2 ? ` 等 ${reqs.length} 人` : ''} 想关注你
              </div>
            </div>
          </div>
        )}
        {db.notices.length === 0 && reqs.length === 0 && <Empty icon="bell" text="暂无消息" />}
        {db.notices.map((n) => (
          <div
            key={n.id}
            className={'card notice' + (n.read ? '' : ' unread')}
            onClick={() => {
              if (n.link?.page === 'received') nav.push('receivedPage')
              else if (n.link?.page === 'myProfile') nav.setTab('me')
              else if (n.link?.page === 'contacts') nav.setTab('invite')
            }}
          >
            <div className="notice-ico">
              <Icon name={ICON[n.type]} size={30} />
            </div>
            <div className="grow">
              <div className="row between">
                <span className="b">{n.title}</span>
                <span className="muted small">{relTime(n.at)}</span>
              </div>
              <div className="notice-body">{n.body}</div>
              {n.pendingAction === 'extension' &&
                (n.actionDone ? (
                  <div className="muted small">{n.actionDone}</div>
                ) : (
                  <div className="row gap">
                    <button
                      className="btn small primary"
                      onClick={async (e) => {
                        e.stopPropagation()
                        await handleExtension(n.id, true)
                        nav.toast('已同意延长 180 天')
                      }}
                    >
                      同意
                    </button>
                    <button
                      className="btn small"
                      onClick={async (e) => {
                        e.stopPropagation()
                        await handleExtension(n.id, false)
                        nav.toast('已拒绝，对方不会收到通知')
                      }}
                    >
                      拒绝
                    </button>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
