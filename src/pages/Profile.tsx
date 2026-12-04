import { useState, type ReactNode } from 'react'
import { useDB } from '../api/mock'
import { Avatar, Empty, LargeTitle, NavBar, Radar, ReviewCard, Segmented, StoryCard } from '../components/ui'
import { daysLeft, portrait } from '../data/seed'
import type { DB } from '../data/types'
import { useNav } from '../nav'
import { Icon } from '../components/doodle'
import { following, followers, pendingRequests } from '../api/mock'
import { FollowButton, FollowStats, remainText } from './Follow'

type Viewer = 'self' | 'acquaintance' | 'follower' | 'stranger'

/**
 * 访问者身份（D15、6.6 节）
 * - 熟人：收到 TA 邀请、且仍在查看期内的人
 * - 陌生人：从信息流进来的其他人
 */
function viewerRole(db: DB, userId: string): Viewer {
  if (userId === db.meId) return 'self'
  const inv = db.receivedInvites.find((i) => i.fromUserId === userId && i.status !== 'noresponse')
  if (inv && (!inv.accessUntil || daysLeft(inv.accessUntil) > 0)) return 'acquaintance'
  return 'stranger'
}

export function ProfileView({ userId, asSelfTab, afterHead }: { userId: string; asSelfTab?: boolean; afterHead?: ReactNode }) {
  const db = useDB()
  const nav = useNav()
  const [tab, setTab] = useState<'ta' | 'me'>('ta')
  const [preview, setPreview] = useState<Viewer | null>(null)
  // 以哪位熟人 / 关注者的身份预览（"仅部分可见"的故事要按人过滤）
  const acqNames = db.viewers.map((v) => v.name)
  const fanNames = followers(db, db.meId)
    .map((f) => db.users[f.fromUserId]?.nickname)
    .filter((n): n is string => !!n && !acqNames.includes(n))
  const [previewAs, setPreviewAs] = useState(acqNames[0] ?? '')
  const previewNames = preview === 'follower' ? fanNames : acqNames
  const user = db.users[userId]
  const realRole = viewerRole(db, userId)
  const role: Viewer = realRole === 'self' && preview ? preview : realRole

  const received = db.reviews.filter((r) => r.targetUserId === userId && (r.status === 'published' || (role === 'self' && r.status === 'reviewing')))
  const p = portrait(received)
  const sent = userId === db.meId ? db.sentInvites : []
  const invited = userId === db.meId ? sent.length : 6
  const reviewed = userId === db.meId ? sent.filter((i) => i.status === 'done').length : Math.max(received.length, 1)

  // 实名发布的话题故事，按可见范围过滤（匿名发布不进主页）
  const stories = db.stories.filter((s) => {
    if (s.authorUserId !== userId || s.anon) return false
    if (role === 'self') return true
    if (s.status !== 'published') return false
    if (s.visibility === 'all') return true
    // 关注者不算熟人（D31），能看到"熟人不可见"的故事
    if (s.visibility === 'hideAcq') return role !== 'acquaintance'
    if (s.visibility === 'acqSome') return (role === 'acquaintance' || role === 'follower') && realRole === 'self' && !!s.allowedViewers?.includes(previewAs)
    return false
  })

  const header = (
    <>
      <div className="profile-head">
        <Avatar user={user} size={72} />
        <div className="profile-name">{user.nickname}</div>
        <div className="muted small">
          {[user.gender !== '不展示' ? user.gender : '', user.ageRange, user.city].filter(Boolean).join(' · ')}
        </div>
        {user.bio && <div className="profile-bio">{user.bio}</div>}
        {user.reRegistered && <div className="badge-warn">该手机号曾注销过账号</div>}
        {realRole !== 'self' && (
          <>
            <FollowStats userId={userId} onOpen={(t) => nav.push('userFollows', { id: userId, tab: t })} />
            <FollowButton userId={userId} />
          </>
        )}
        <div className="profile-stats">
          <div>
            <b>{p.total}</b>
            <span>条评价</span>
          </div>
          <div>
            <b>
              {reviewed}/{invited}
            </b>
            <span>邀请完成</span>
          </div>
          <div>
            <b>{stories.length}</b>
            <span>条我说</span>
          </div>
        </div>
      </div>

      {afterHead}

      {realRole === 'self' && (
        <div className="pad-x">
          <div className="preview-switch">
            <span className="muted small">预览别人看到的主页：</span>
            <Segmented
              value={preview ?? 'self'}
              onChange={(v) => {
                setPreview(v === 'self' ? null : (v as Viewer))
                if (v === 'acquaintance') setPreviewAs(acqNames[0] ?? '')
                if (v === 'follower') setPreviewAs(fanNames[0] ?? '')
              }}
              options={[
                { value: 'self', label: '我' },
                { value: 'acquaintance', label: '熟人' },
                { value: 'follower', label: '关注者' },
                { value: 'stranger', label: '陌生人' },
              ]}
            />
            {(preview === 'acquaintance' || preview === 'follower') && previewNames.length > 0 && (
              <div className="chips preview-as">
                <span className="muted small">以谁的身份看：</span>
                {previewNames.map((n) => (
                  <button key={n} className={'chip' + (previewAs === n ? ' on' : '')} onClick={() => setPreviewAs(n)}>
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="card portrait">
        <div className="portrait-head">
          <span className="b">情感画像</span>
          <span className="muted small">基于 {p.total} 条评价{p.total > 0 && p.total < 3 ? ' · 样本较少，仅供参考' : ''}</span>
        </div>
        {p.total === 0 ? (
          <div className="muted center pad">还没有收到评价，邀请一位前任来说说吧</div>
        ) : (
          <>
            <div className="center">
              <Radar dims={p.dims} />
            </div>
            <div className="dim-counts">
              {p.dims.map((d) => (
                <span key={d.key} className="muted small">
                  {d.name} {d.count} 人打分{d.count === 1 ? '（仅 1 人）' : ''}
                </span>
              ))}
            </div>
            {p.tags.length > 0 && (
              <div className="tag-cloud">
                {p.tags.map(([t, n]) => (
                  <span key={t} className="tag" style={{ fontSize: 12 + Math.min(n, 3) * 1.5 }}>
                    {t}
                    {n > 1 ? ` ×${n}` : ''}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
        <div className="muted small center">不出总分，不参与任何排名</div>
      </div>
    </>
  )

  const tabs = (
    <div className="pad-x sticky-tabs">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ta', label: `TA 们说 ${received.length}` },
          ...(stories.length || role === 'self' ? [{ value: 'me' as const, label: `我说 ${stories.length}` }] : []),
        ]}
      />
    </div>
  )

  const body =
    tab === 'ta' || (!stories.length && role !== 'self') ? (
      <div className="list pad">
        {received.length === 0 && <Empty icon="letter" text="还没有收到评价" />}
        {received.map((r) => (
          <ReviewCard key={r.id} review={r} target={user} onOpen={() => nav.push('review', { id: r.id })} />
        ))}
      </div>
    ) : (
      <div className="list pad">
        {stories.length === 0 && (
          <Empty icon="pen" text="还没有发布过话题故事">
            <button className="btn primary" onClick={() => nav.push('writeStory')}>
              去写一个
            </button>
          </Empty>
        )}
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} showVis={role === 'self'} onOpen={() => nav.push('story', { id: s.id })} />
        ))}
      </div>
    )

  return (
    <>
      {header}
      {tabs}
      {body}
      {asSelfTab && <div style={{ height: 8 }} />}
    </>
  )
}

export default function Profile({ id }: { id: string }) {
  const db = useDB()
  const nav = useNav()
  const user = db.users[id]
  const isMe = id === db.meId
  return (
    <div className="page">
      <NavBar
        title={user.nickname}
        right={
          !isMe && (
            <button className="nav-more" onClick={() => nav.toast('已提交举报')}>
              ···
            </button>
          )
        }
      />
      <ProfileView userId={id} />
    </div>
  )
}

export function MyProfileTab() {
  const db = useDB()
  const nav = useNav()
  const ing = following(db, db.meId)
  const ers = followers(db, db.meId)
  const reqs = pendingRequests(db, db.meId).length
  // 最需要关注的到期提醒：非互关、最快到期的一条
  const soonest = [...ing, ...ers]
    .filter((f) => !f.mutual && f.until)
    .sort((a, b) => new Date(a.until!).getTime() - new Date(b.until!).getTime())[0]
  const soonestName = soonest ? db.users[soonest.fromUserId === db.meId ? soonest.toUserId : soonest.fromUserId]?.nickname : ''
  return (
    <div className="page">
      <LargeTitle
        right={
          <button className="icon-btn" onClick={() => nav.push('settings')} aria-label="设置">
            <Icon name="gear" size={22} />
          </button>
        }
      >
        我的
      </LargeTitle>

      <ProfileView
        userId={db.meId}
        asSelfTab
        afterHead={
          <div className="pad-x my-extras">
            <div className="follow-card">
              <button className="follow-cell" onClick={() => nav.push('follows', { tab: 'following' })}>
                <b>{ing.length}</b>
                <span>我关注的</span>
              </button>
              <button className="follow-cell" onClick={() => nav.push('follows', { tab: 'followers' })}>
                <b>{ers.length}</b>
                <span>关注我的</span>
              </button>
              <button className="follow-cell" onClick={() => nav.push('follows', { tab: 'requests' })}>
                <b>
                  {reqs}
                  {reqs > 0 && <i className="req-dot" />}
                </b>
                <span>关注申请</span>
              </button>
              {soonest && (
                <button className="follow-remind" onClick={() => nav.push('follows', { tab: soonest.fromUserId === db.meId ? 'following' : 'followers' })}>
                  <Icon name="clock" size={18} />
                  <span>
                    {soonest.fromUserId === db.meId ? `你对 ${soonestName} 的关注` : `${soonestName} 对你的关注`} {remainText(soonest)}
                  </span>
                  <span className="chevron">→</span>
                </button>
              )}
            </div>

            <div className="shortcut-row">
              <button onClick={() => nav.push('myReviews')}>
                <Icon name="book" size={24} />
                我写的评价
              </button>
              <button onClick={() => nav.push('myStories')}>
                <Icon name="pen" size={24} />
                我发布的故事
              </button>
            </div>
          </div>
        }
      />
    </div>
  )
}
