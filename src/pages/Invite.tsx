import { useState } from 'react'
import { DAILY_INVITE_LIMIT, WATCH_KEEP_DAYS, WATCH_LIMIT } from '../data/constants'
import { addWatchNumber, ApiError, authorizeContacts, checkConflict, createInviteLink, removeWatchNumber, sendInvite, useDB, watchExpired } from '../api/mock'
import { Avatar, Empty, LargeTitle, NavBar, Segmented, Sheet, YmInput } from '../components/ui'
import { daysLeft, relTime } from '../data/seed'
import type { Contact } from '../data/types'
import { useNav } from '../nav'
import { Icon } from '../components/doodle'

const STATUS_TEXT = {
  pending: '已邀请，等待回应',
  accepted: '对方已接受',
  done: '已完成',
  noresponse: '未回应',
} as const

/** 发邀请前的时间段声明 + 强提示（5.1 节） */
function InviteSheet({ contact, mode }: { contact?: Contact; mode: 'contact' | 'link' }) {
  const nav = useNav()
  const [startYm, setStart] = useState('2022-01')
  const [endYm, setEnd] = useState('2023-01')
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [link, setLink] = useState<{ url: string; token: string; expireAt: string } | null>(null)
  const conflict = startYm && endYm ? checkConflict(startYm, endYm) : null

  if (link)
    return (
      <Sheet title="邀请链接已生成" onClose={() => nav.sheet(null)}>
        <div className="link-box">
          <div className="muted small">链接</div>
          <div className="mono">{link.url}</div>
          <div className="muted small" style={{ marginTop: 10 }}>
            口令（微信打不开链接时用）
          </div>
          <div className="mono">{link.token}</div>
        </div>
        <div className="sheet-note">
          · 链接只能被<b>一个人</b>认领，认领后失效，7 天后过期
          <br />· 预览文案是"有位老朋友想听听你的看法"，不会出现"前任"字样
          <br />· 平台不会代发，请你自己通过微信等发给 TA
        </div>
        <div className="sheet-actions">
          <button
            className="btn"
            onClick={() => {
              navigator.clipboard?.writeText(link.url).catch(() => {})
              nav.toast('链接已复制')
            }}
          >
            复制链接
          </button>
          <button
            className="btn primary"
            onClick={() => {
              navigator.clipboard?.writeText(link.token).catch(() => {})
              nav.toast('口令已复制，去微信粘贴给 TA 吧')
              nav.sheet(null)
            }}
          >
            复制口令
          </button>
        </div>
      </Sheet>
    )

  return (
    <Sheet title={mode === 'link' ? '复制邀请链接' : `邀请 ${contact?.name} 评价你`} onClose={() => nav.sheet(null)}>
      <div className="sheet-note">先声明你们交往的时间段。对方接受时可以修改，以对方填写为准。</div>
      <div className="ym-row">
        <YmInput label="开始" value={startYm} onChange={setStart} />
        <YmInput label="结束" value={endYm} onChange={setEnd} />
      </div>
      {conflict && <div className="err">{conflict}</div>}
      <div className="note warn">
        <b>发出前请确认</b>
        <br />· 对方写的评价，审核通过后<b>立即公开</b>，你<b>不能删除或隐藏</b>，只能回复一次
        <br />· <b>对方会看到你的主页</b>（评价完成后 90 天内）
      </div>
      <label className="consent">
        <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
        <span>我知道了</span>
      </label>
      {err && <div className="err">{err}</div>}
      <button
        className="btn primary big"
        disabled={!ack || !!conflict || busy}
        onClick={async () => {
          setBusy(true)
          setErr('')
          try {
            if (mode === 'link') {
              setLink(await createInviteLink(startYm, endYm))
            } else {
              await sendInvite(contact!.id, startYm, endYm)
              nav.sheet(null)
              nav.toast('邀请已发出，对方会在 App 内收到')
            }
          } catch (e) {
            setErr((e as ApiError).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? '请稍候…' : mode === 'link' ? '生成链接' : '发出邀请'}
      </button>
    </Sheet>
  )
}

/** 添加"等 TA 上线"的号码（D34） */
function AddWatchSheet() {
  const nav = useNav()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <Sheet title="添加 TA 的手机号" onClose={() => nav.sheet(null)}>
      <div className="sheet-note">TA 还没来前任说？先把号码存下来。TA 注册后，如果允许别人通过手机号找到 TA，我们会提醒你去邀请。</div>
      <div className="field">
        <input placeholder="备注名，只有你能看到" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <span className="field-prefix">+86</span>
        <input inputMode="numeric" maxLength={11} placeholder="TA 的手机号" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
      </div>
      <div className="sheet-note">
        · 号码加密保存，只用来在 TA 注册时提醒你，不会给 TA 发短信
        <br />· 保存 {WATCH_KEEP_DAYS} 天，到期自动删除，你可以随时删除
        <br />· TA 不会知道是谁添加了 TA
      </div>
      <label className="consent">
        <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
        <span>我确认这是我认识的人</span>
      </label>
      {err && <div className="err">{err}</div>}
      <button
        className="btn primary big"
        disabled={!ack || !name.trim() || phone.length !== 11 || busy}
        onClick={async () => {
          setBusy(true)
          setErr('')
          try {
            await addWatchNumber(name, phone)
            nav.sheet(null)
            nav.toast('已添加，TA 上线时会提醒你')
          } catch (e) {
            setErr((e as ApiError).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? '请稍候…' : '添加'}
      </button>
    </Sheet>
  )
}

/** 等 TA 上线（D34）：已上线的可以直接邀请；等待中的不区分"没注册"和"不让找到" */
function WatchSection() {
  const db = useDB()
  const nav = useNav()
  const list = db.watchList.filter((w) => !watchExpired(w))
  const ordered = [...list.filter((w) => w.matchedUserId), ...list.filter((w) => !w.matchedUserId)]
  const full = list.length >= WATCH_LIMIT
  return (
    <>
      <div className="section-label">
        等 TA 上线 · {list.length}/{WATCH_LIMIT}
      </div>
      {ordered.length > 0 && (
        <div className="cell-group">
          {ordered.map((w) => (
            <div key={w.id} className="cell">
              <div className="avatar contact">{w.name.slice(0, 1)}</div>
              <div className="cell-main">
                <div className="cell-title">{w.name}</div>
                <div className="cell-sub">{w.matchedUserId ? `${w.phoneMask} · 也上线了` : `${w.phoneMask} · 等待上线 · 剩 ${daysLeft(w.expireAt)} 天`}</div>
              </div>
              {w.matchedUserId ? (
                <button className="btn small primary" onClick={() => nav.sheet(<InviteSheet mode="contact" contact={{ id: w.id, name: w.name, phoneMask: w.phoneMask, matchedUserId: w.matchedUserId }} />)}>
                  邀请评价
                </button>
              ) : (
                <button
                  className="link-btn"
                  onClick={async () => {
                    const ok = await nav.confirm({ title: '删除这个号码？', message: `删除后，「${w.name}」注册时你不会收到提醒。`, ok: '删除', danger: true })
                    if (!ok) return
                    await removeWatchNumber(w.id)
                    nav.toast('已删除')
                  }}
                >
                  删除
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <button className="btn big" disabled={full} onClick={() => nav.sheet(<AddWatchSheet />)}>
        <Icon name="phone" size={20} /> {full ? `已添加 ${WATCH_LIMIT} 个号码` : '添加 TA 的手机号'}
      </button>
    </>
  )
}

export default function Invite() {
  const db = useDB()
  const nav = useNav()
  const [tab, setTab] = useState<'find' | 'sent' | 'received'>('find')
  const pendingReceived = db.receivedInvites.filter((i) => i.status === 'pending').length
  const left = DAILY_INVITE_LIMIT - db.me.invitesToday

  return (
    <div className="page">
      <LargeTitle>邀请</LargeTitle>
      <div className="pad-x">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'find', label: '找前任' },
            { value: 'sent', label: '我发出的' },
            { value: 'received', label: <>我收到的{pendingReceived ? <span className="dot-n">{pendingReceived}</span> : null}</> },
          ]}
        />
      </div>
      {tab === 'find' && <FindTab left={left} />}
      {tab === 'sent' && (
        <div className="list pad">
          <div className="cell-group">
            {db.sentInvites.map((i) => (
              <div key={i.id} className="cell">
                <div className="cell-main">
                  <div className="cell-title">
                    {i.contactName}
                    {i.via === 'link' && <span className="badge-link">链接</span>}
                  </div>
                  <div className="cell-sub">
                    {i.startYm.replace('-', '.')} – {i.endYm.replace('-', '.')} · {relTime(i.updatedAt)}
                  </div>
                </div>
                <span className={'status s-' + i.status}>{STATUS_TEXT[i.status]}</span>
              </div>
            ))}
          </div>
          <div className="note">
            "已完成"不会告诉你是哪一条评价。邀请方看不到对方的昵称，只显示你通讯录里的名字。拒绝、屏蔽、过期都统一显示为"未回应"。
          </div>
        </div>
      )}
      {tab === 'received' && <ReceivedList />}
    </div>
  )

  function FindTab({ left }: { left: number }) {
    if (db.me.contactsAuth === 'none')
      return (
        <div className="pad">
          <Empty icon="contacts" text="看看通讯录里谁也在前任说">
            <div className="muted small center" style={{ maxWidth: 280 }}>
              只上传手机号的加密值（哈希）用于匹配，不上传姓名，匹配完不保存你的通讯录。
            </div>
            <button
              className="btn primary"
              onClick={() =>
                nav.sheet(
                  <Sheet title="“前任说”想访问你的通讯录" onClose={() => nav.sheet(null)}>
                    <div className="sheet-note">用于找到通讯录里也在使用前任说的人，方便你邀请 TA 评价你。</div>
                    <button
                      className="sheet-item"
                      onClick={async () => {
                        nav.sheet(null)
                        await authorizeContacts('partial')
                        nav.toast('已匹配所选联系人')
                      }}
                    >
                      选择联系人…（iOS 18 有限访问）
                    </button>
                    <button
                      className="sheet-item"
                      onClick={async () => {
                        nav.sheet(null)
                        await authorizeContacts('full')
                        nav.toast('匹配完成')
                      }}
                    >
                      允许完全访问
                    </button>
                    <button className="sheet-item muted" onClick={() => nav.sheet(null)}>
                      不允许
                    </button>
                  </Sheet>,
                )
              }
            >
              授权通讯录
            </button>
            <button className="btn" onClick={() => nav.sheet(<InviteSheet mode="link" />)}>
              <Icon name="link" size={18} /> 不授权，复制邀请链接
            </button>
          </Empty>
          <div className="list">
            <WatchSection />
          </div>
        </div>
      )
    const contacts = db.me.contactsAuth === 'partial' ? db.contacts.slice(0, 5) : db.contacts
    const matched = contacts.filter((c) => c.matchedUserId && !db.blocked.includes(c.name))
    const sentNames = new Set(db.sentInvites.map((i) => i.contactName))
    return (
      <div className="list pad">
        <div className="quota muted small">今天还能发 {left} 个邀请</div>
        <div className="section-label">通讯录里也在前任说的人 · {matched.length}</div>
        <div className="cell-group">
          {matched.map((c) => (
            <div key={c.id} className="cell">
              <div className="avatar contact">{c.name.slice(0, 1)}</div>
              <div className="cell-main">
                <div className="cell-title">{c.name}</div>
                <div className="cell-sub">{c.phoneMask} · 也上线了</div>
              </div>
              {sentNames.has(c.name) ? (
                <span className="muted small">已邀请</span>
              ) : (
                <button className="btn small primary" onClick={() => nav.sheet(<InviteSheet mode="contact" contact={c} />)}>
                  邀请评价
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="note">这里只显示你通讯录里存的名字，看不到对方的匿名昵称，也不能进入对方主页。</div>
        <button className="btn big" onClick={() => nav.sheet(<InviteSheet mode="link" />)}>
          <Icon name="link" size={20} /> TA 还没注册？复制邀请链接
        </button>
        <WatchSection />
        <div className="muted small center">
          通讯录授权：{db.me.contactsAuth === 'partial' ? '部分联系人' : '全部联系人'} · <a onClick={() => nav.push('privacy')}>管理</a>
        </div>
      </div>
    )
  }
}

export function ReceivedList() {
  const db = useDB()
  const nav = useNav()
  const list = db.receivedInvites
  if (!list.length) return <Empty icon="inbox" text="还没有收到邀请" />
  return (
    <div className="list pad">
      {list.map((i) => {
        const from = db.users[i.fromUserId]
        const expired = i.accessUntil && daysLeft(i.accessUntil) <= 0
        return (
          <div key={i.id} className="card invite-card" onClick={() => nav.push('inviteDetail', { id: i.id })}>
            <div className="row">
              <Avatar user={from} size={40} />
              <div className="grow">
                <div className="b">{i.contactName ? `通讯录里的 ${i.contactName}` : from.nickname}</div>
                <div className="muted small">
                  {i.status === 'pending' && '想听听你的评价'}
                  {i.status === 'accepted' && '已接受，待评价'}
                  {i.status === 'done' && (expired ? '已评价 · 主页查看权限已到期' : `已评价 · 还能看 TA 的主页 ${daysLeft(i.accessUntil!)} 天`)}
                  {i.status === 'noresponse' && (i.blocked ? '已拒绝并屏蔽' : '已拒绝')}
                </div>
              </div>
              <span className="chevron">›</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function ReceivedPage() {
  return (
    <div className="page">
      <NavBar title="我收到的邀请" />
      <ReceivedList />
    </div>
  )
}
