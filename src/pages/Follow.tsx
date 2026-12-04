import { useState } from 'react'
import {
  ApiError,
  canSeeFollowInfo,
  cancelFollowRequest,
  expiredFollowing,
  findFollow,
  followers,
  following,
  GRANT_OPTIONS,
  liveFollow,
  pendingRequests,
  removeFollower,
  requestFollow,
  respondFollow,
  setFollowerGrant,
  simulateApproveMine,
  unfollow,
  UNFOLLOW_REMAIN_DAYS,
  useDB,
} from '../api/mock'
import { Avatar, Empty, NavBar, Segmented, Sheet } from '../components/ui'
import { daysLeft, relTime } from '../data/seed'
import type { Follow } from '../data/types'
import { useNav } from '../nav'

/** 关注剩余时间的文案 */
export function remainText(f: Follow) {
  if (f.mutual) return '互关 · 长期'
  if (!f.until) return '长期'
  const d = daysLeft(f.until)
  return d > 0 ? `还剩 ${d} 天` : '已到期'
}

function grantLabel(days: number | null | undefined) {
  return GRANT_OPTIONS.find((o) => o.days === days)?.label ?? `${days} 天`
}

/** 申请关注：留言为选填自由文本 */
export function FollowRequestSheet({ toUserId, renew }: { toUserId: string; renew?: boolean }) {
  const db = useDB()
  const nav = useNav()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const u = db.users[toUserId]
  return (
    <Sheet title={renew ? `再次申请关注 ${u.nickname}` : `申请关注 ${u.nickname}`} onClose={() => nav.sheet(null)}>
      <div className="follow-who">
        <Avatar user={u} size={48} />
        <div className="muted small">对方同意后才算关注成功，关注多久由对方决定。{renew ? '你之前的关注已经到期。' : ''}</div>
      </div>
      <div className="section-label">给 TA 留句话（选填）</div>
      <textarea className="body-input short" maxLength={100} placeholder="比如：你写的那段让我想起了自己" value={msg} onChange={(e) => setMsg(e.target.value)} />
      <div className="counter muted small">{msg.length}/100</div>
      {err && <div className="err">{err}</div>}
      <button
        className="btn primary big"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setErr('')
          try {
            await requestFollow(toUserId, msg)
            nav.sheet(null)
            nav.toast('申请已发送，等 TA 同意')
          } catch (e) {
            setErr((e as ApiError).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? '发送中…' : '发送申请'}
      </button>
    </Sheet>
  )
}

/** 同意申请或调整时长时，选择授予对方的关注时长 */
export function GrantSheet({ title, current, onConfirm }: { title: string; current?: number | null; onConfirm: (days: number | null) => Promise<void> }) {
  const nav = useNav()
  const [days, setDays] = useState<number | null>(current === undefined ? 90 : current)
  return (
    <Sheet title={title} onClose={() => nav.sheet(null)}>
      <div className="sheet-note">TA 能关注你多久由你决定，从现在开始计算。到期后关系自动解除，TA 可以再来申请。如果你们互相关注，就长期有效。</div>
      <div className="grant-opts">
        {GRANT_OPTIONS.map((o) => (
          <button key={String(o.days)} className={'chip' + (days === o.days ? ' on' : '')} onClick={() => setDays(o.days)}>
            {o.label}
          </button>
        ))}
      </div>
      <button
        className="btn primary big"
        onClick={async () => {
          await onConfirm(days)
          nav.sheet(null)
        }}
      >
        确定
      </button>
    </Sheet>
  )
}

/** 他人主页上的关注按钮：未关注 / 申请中 / 已关注（显示剩余时间）/ 已到期 */
export function FollowButton({ userId }: { userId: string }) {
  const db = useDB()
  const nav = useNav()
  const mine = findFollow(db, db.meId, userId)
  const live = liveFollow(db, db.meId, userId)
  const back = liveFollow(db, userId, db.meId)

  if (mine?.status === 'blocked')
    return (
      <button className="btn small follow-btn" disabled>
        无法关注
      </button>
    )
  if (mine?.status === 'pending')
    return (
      <button
        className="btn small follow-btn"
        onClick={async () => {
          const ok = await nav.confirm({ title: '撤回关注申请？', message: '对方还没处理，撤回后可以重新申请。', ok: '撤回' })
          if (ok) await cancelFollowRequest(userId)
        }}
      >
        申请中 · 撤回
      </button>
    )
  if (live)
    return (
      <button
        className="btn small follow-btn on"
        onClick={async () => {
          const ok = await nav.confirm({
            title: '取消关注？',
            message: live.mutual ? `你们现在是互关。取消后，对方对你的关注会变成 ${UNFOLLOW_REMAIN_DAYS} 天后到期。` : '取消后，想再关注需要重新申请。',
            ok: '取消关注',
            danger: true,
          })
          if (ok) {
            await unfollow(userId)
            nav.toast('已取消关注')
          }
        }}
      >
        {live.mutual ? '互相关注' : '已关注'} · {remainText(live)}
      </button>
    )
  const expired = mine?.status === 'active'
  return (
    <button className="btn small primary follow-btn" onClick={() => nav.sheet(<FollowRequestSheet toUserId={userId} renew={expired} />)}>
      {expired ? '关注已到期 · 再次申请' : back ? '回关（需 TA 同意）' : '申请关注'}
    </button>
  )
}

/** 主页上的关注数据：受隐私设置控制 */
export function FollowStats({ userId, onOpen }: { userId: string; onOpen?: (tab: 'following' | 'followers') => void }) {
  const db = useDB()
  const visible = canSeeFollowInfo(db, userId, db.meId)
  if (!visible) return <div className="muted small follow-hidden">TA 设置了不公开关注信息</div>
  const ing = following(db, userId).length
  const ers = followers(db, userId).length
  return (
    <div className="follow-stats">
      <button onClick={() => onOpen?.('following')}>
        <b>{ing}</b> 关注
      </button>
      <span className="dot-sep">·</span>
      <button onClick={() => onOpen?.('followers')}>
        <b>{ers}</b> 关注我的
      </button>
    </div>
  )
}

function Row({ f, side }: { f: Follow; side: 'following' | 'followers' | 'expired' }) {
  const db = useDB()
  const nav = useNav()
  const otherId = side === 'followers' ? f.fromUserId : f.toUserId
  const u = db.users[otherId]
  if (!u) return null
  const d = f.until ? daysLeft(f.until) : null
  const soon = !f.mutual && d !== null && d > 0 && d <= 7
  return (
    <div className="cell follow-row">
      <span onClick={() => nav.push('profile', { id: otherId })}>
        <Avatar user={u} size={42} />
      </span>
      <div className="cell-main" onClick={() => nav.push('profile', { id: otherId })}>
        <div className="cell-title">{u.nickname}</div>
        <div className="cell-sub">
          {side === 'expired' ? (
            <>已于 {relTime(f.until!)}到期</>
          ) : (
            <>
              <span className={'remain' + (f.mutual ? ' mutual' : soon ? ' soon' : '')}>{remainText(f)}</span>
              {side === 'followers' && !f.mutual && <> · 你授予了{grantLabel(f.grantDays)}</>}
              {side === 'following' && !f.mutual && <> · 对方授予{grantLabel(f.grantDays)}</>}
            </>
          )}
        </div>
      </div>
      {side === 'expired' && (
        <button className="btn small primary" onClick={() => nav.sheet(<FollowRequestSheet toUserId={otherId} renew />)}>
          再次申请
        </button>
      )}
      {side === 'following' && (
        <button
          className="btn small"
          onClick={async () => {
            const ok = await nav.confirm({ title: `取消关注 ${u.nickname}？`, message: f.mutual ? `取消后，对方对你的关注会变成 ${UNFOLLOW_REMAIN_DAYS} 天后到期。` : '取消后，想再关注需要重新申请。', ok: '取消关注', danger: true })
            if (ok) await unfollow(otherId)
          }}
        >
          取消关注
        </button>
      )}
      {side === 'followers' && (
        <button
          className="btn small"
          onClick={() =>
            nav.sheet(
              <Sheet title={u.nickname} onClose={() => nav.sheet(null)}>
                {!f.mutual && (
                  <button
                    className="sheet-item"
                    onClick={() =>
                      nav.sheet(
                        <GrantSheet
                          title={`调整 ${u.nickname} 的关注时长`}
                          current={f.grantDays}
                          onConfirm={async (days) => {
                            await setFollowerGrant(otherId, days)
                            nav.toast('已调整')
                          }}
                        />,
                      )
                    }
                  >
                    调整关注时长
                  </button>
                )}
                {!liveFollow(db, db.meId, otherId) && (
                  <button
                    className="sheet-item"
                    onClick={() => {
                      nav.sheet(<FollowRequestSheet toUserId={otherId} />)
                    }}
                  >
                    回关（需 TA 同意）
                  </button>
                )}
                <button
                  className="sheet-item danger"
                  onClick={async () => {
                    nav.sheet(null)
                    const ok = await nav.confirm({ title: '移除这位关注者？', message: '对方不会收到通知。' + (f.mutual ? `你们原本互关，移除后你对 TA 的关注会变成 ${UNFOLLOW_REMAIN_DAYS} 天后到期。` : ''), ok: '移除', danger: true })
                    if (ok) {
                      await removeFollower(otherId)
                      nav.toast('已移除')
                    }
                  }}
                >
                  移除关注者
                </button>
                <button className="sheet-item muted" onClick={() => nav.sheet(null)}>
                  取消
                </button>
              </Sheet>,
            )
          }
        >
          管理
        </button>
      )}
    </div>
  )
}

function RequestRow({ f }: { f: Follow }) {
  const db = useDB()
  const nav = useNav()
  const u = db.users[f.fromUserId]
  if (!u) return null
  return (
    <div className="card follow-req">
      <div className="row">
        <span onClick={() => nav.push('profile', { id: u.id })}>
          <Avatar user={u} size={42} />
        </span>
        <div className="grow">
          <div className="b">{u.nickname}</div>
          <div className="muted small">
            {f.renew ? '关注到期后再次申请' : '想关注你'} · {relTime(f.requestedAt)}
          </div>
        </div>
      </div>
      {f.message && <div className="follow-msg">“{f.message}”</div>}
      <div className="row gap">
        <button
          className="btn small primary grow"
          onClick={() =>
            nav.sheet(
              <GrantSheet
                title={`同意 ${u.nickname} 关注你多久？`}
                onConfirm={async (days) => {
                  await respondFollow(f.id, 'approve', days)
                  nav.toast(liveFollow(db, db.meId, u.id) ? '已同意，你们现在互相关注' : `已同意，${grantLabel(days)}`)
                }}
              />,
            )
          }
        >
          同意
        </button>
        <button className="btn small grow" onClick={() => respondFollow(f.id, 'reject')}>
          拒绝
        </button>
        <button
          className="btn small grow danger"
          onClick={async () => {
            const ok = await nav.confirm({ title: '拒绝并屏蔽？', message: 'TA 以后不能再申请关注你。', ok: '屏蔽', danger: true })
            if (ok) await respondFollow(f.id, 'block')
          }}
        >
          屏蔽
        </button>
      </div>
    </div>
  )
}

/** 关注管理页：我关注的 / 关注我的 / 申请 */
export function FollowsPage({ initial }: { initial?: string }) {
  const db = useDB()
  const nav = useNav()
  const [tab, setTab] = useState<'following' | 'followers' | 'requests'>((initial as 'following') || 'following')
  const ing = following(db, db.meId)
  const ers = followers(db, db.meId)
  const expired = expiredFollowing(db, db.meId)
  const reqs = pendingRequests(db, db.meId)
  const mySent = db.follows.filter((f) => f.fromUserId === db.meId && f.status === 'pending')
  const sortByRemain = (a: Follow, b: Follow) => (a.mutual ? -1 : b.mutual ? 1 : (a.until ? daysLeft(a.until) : 9999) - (b.until ? daysLeft(b.until) : 9999))
  return (
    <div className="page">
      <NavBar title="关注" />
      <div className="pad-x">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'following', label: `我关注的 ${ing.length}` },
            { value: 'followers', label: `关注我的 ${ers.length}` },
            { value: 'requests', label: <>申请{reqs.length ? <span className="dot-n">{reqs.length}</span> : null}</> },
          ]}
        />
      </div>
      <div className="list pad">
        {tab === 'following' && (
          <>
            {ing.length === 0 && expired.length === 0 && <Empty icon="me" text="还没有关注任何人" />}
            {ing.length > 0 && (
              <div className="cell-group">
                {[...ing].sort(sortByRemain).map((f) => (
                  <Row key={f.id} f={f} side="following" />
                ))}
              </div>
            )}
            {mySent.length > 0 && (
              <>
                <div className="section-label">等待对方同意 · {mySent.length}</div>
                <div className="cell-group">
                  {mySent.map((f) => (
                    <div key={f.id} className="cell follow-row">
                      <Avatar user={db.users[f.toUserId]} size={42} />
                      <div className="cell-main">
                        <div className="cell-title">{db.users[f.toUserId].nickname}</div>
                        <div className="cell-sub">{relTime(f.requestedAt)}申请</div>
                      </div>
                      <button className="btn small" onClick={() => simulateApproveMine(f.toUserId)}>
                        （演示）对方同意
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
            {expired.length > 0 && (
              <>
                <div className="section-label">已到期 · {expired.length}</div>
                <div className="cell-group">
                  {expired.map((f) => (
                    <Row key={f.id} f={f} side="expired" />
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {tab === 'followers' && (
          <>
            {ers.length === 0 && <Empty icon="me" text="还没有人关注你" />}
            {ers.length > 0 && (
              <div className="cell-group">
                {[...ers].sort(sortByRemain).map((f) => (
                  <Row key={f.id} f={f} side="followers" />
                ))}
              </div>
            )}
            <div className="note">
              关注你的人不算"熟人"。你可以随时调整每个人的关注时长，或者移除，对方都不会收到通知。
              <a onClick={() => nav.push('privacy')}>谁能看到我的关注信息</a>
            </div>
          </>
        )}
        {tab === 'requests' && (
          <>
            {reqs.length === 0 && <Empty icon="inbox" text="没有待处理的关注申请" />}
            {reqs.map((f) => (
              <RequestRow key={f.id} f={f} />
            ))}
          </>
        )}
      </div>
    </div>
  )
}

/** 他人的关注列表（对方允许公开时才能看） */
export function UserFollowsPage({ userId, initial }: { userId: string; initial?: string }) {
  const db = useDB()
  const nav = useNav()
  const [tab, setTab] = useState<'following' | 'followers'>((initial as 'following') || 'following')
  const u = db.users[userId]
  const visible = canSeeFollowInfo(db, userId, db.meId)
  const list = tab === 'following' ? following(db, userId) : followers(db, userId)
  return (
    <div className="page">
      <NavBar title={`${u.nickname} 的关注`} />
      {!visible ? (
        <Empty icon="lock" text="TA 设置了不公开关注信息" />
      ) : (
        <>
          <div className="pad-x">
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'following', label: `关注 ${following(db, userId).length}` },
                { value: 'followers', label: `关注 TA 的 ${followers(db, userId).length}` },
              ]}
            />
          </div>
          <div className="list pad">
            {list.length === 0 && <Empty icon="me" text="暂无" />}
            <div className="cell-group">
              {list.map((f) => {
                const other = db.users[tab === 'following' ? f.toUserId : f.fromUserId]
                if (!other) return null
                return (
                  <div key={f.id} className="cell follow-row tappable" onClick={() => nav.push('profile', { id: other.id })}>
                    <Avatar user={other} size={40} />
                    <div className="cell-main">
                      <div className="cell-title">{other.id === db.meId ? `${other.nickname}（我）` : other.nickname}</div>
                    </div>
                    <span className="chevron">→</span>
                  </div>
                )
              })}
            </div>
            <div className="muted small center">只显示昵称，不显示关注时长</div>
          </div>
        </>
      )}
    </div>
  )
}
