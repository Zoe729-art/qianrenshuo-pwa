import { useState } from 'react'
import { ApiError, checkConflict, requestExtension, respondInvite, useDB } from '../api/mock'
import { Avatar, NavBar, YmInput } from '../components/ui'
import { daysLeft } from '../data/seed'
import { useNav } from '../nav'

export default function InviteDetail({ id }: { id: string }) {
  const db = useDB()
  const nav = useNav()
  const inv = db.receivedInvites.find((i) => i.id === id)
  const [startYm, setStart] = useState(inv?.startYm ?? '')
  const [endYm, setEnd] = useState(inv?.endYm ?? '')
  const [step, setStep] = useState<'view' | 'confirm'>('view')
  if (!inv) return null
  const from = db.users[inv.fromUserId]
  const canView = inv.status !== 'noresponse' && (!inv.accessUntil || daysLeft(inv.accessUntil) > 0)
  const conflict = checkConflict(startYm, endYm, inv.contactName)
  const left = inv.accessUntil ? daysLeft(inv.accessUntil) : null

  return (
    <div className="page">
      <NavBar title="评价邀请" />
      <div className="pad stack">
        <div className="invite-hero">
          <Avatar user={from} size={64} />
          <div className="invite-hero-name">{inv.contactName ? `通讯录里的 ${inv.contactName}` : from.nickname}</div>
          <div className="muted">想听听你的评价</div>
          {inv.contactName && <div className="muted small">TA 在前任说的昵称：{from.nickname}</div>}
        </div>

        {canView ? (
          <button className="btn big" onClick={() => nav.push('profile', { id: from.id })}>
            先看看 TA 的主页
          </button>
        ) : (
          <div className="note">{inv.status === 'noresponse' ? '你已拒绝这个邀请，不能再查看 TA 的主页' : '查看 TA 主页的权限已到期'}</div>
        )}

        {inv.status === 'pending' && step === 'view' && (
          <>
            <div className="card">
              <div className="muted small">TA 声明的交往时间</div>
              <div className="b big-num">
                {inv.startYm.replace('-', '.')} – {inv.endYm.replace('-', '.')}
              </div>
            </div>
            <button className="btn primary big" onClick={() => setStep('confirm')}>
              接受邀请
            </button>
            <div className="row gap">
              <button
                className="btn grow"
                onClick={async () => {
                  await respondInvite(inv.id, 'decline')
                  nav.toast('已拒绝，对方只会看到"未回应"')
                  nav.pop()
                }}
              >
                拒绝
              </button>
              <button
                className="btn grow danger"
                onClick={async () => {
                  const ok = await nav.confirm({ title: '拒绝并屏蔽？', message: 'TA 以后再也不能邀请你。对方只会看到"未回应"。', ok: '屏蔽', danger: true })
                  if (!ok) return
                  await respondInvite(inv.id, 'block')
                  nav.toast('已拒绝并屏蔽')
                  nav.pop()
                }}
              >
                拒绝并屏蔽
              </button>
            </div>
          </>
        )}

        {inv.status === 'pending' && step === 'confirm' && (
          <div className="card">
            <div className="b">确认交往时间段</div>
            <div className="muted small">如果和 TA 写的不一样，以你填写的为准，会回传给 TA 确认。</div>
            <div className="ym-row">
              <YmInput label="开始" value={startYm} onChange={setStart} />
              <YmInput label="结束" value={endYm} onChange={setEnd} />
            </div>
            {conflict && <div className="err">{conflict}</div>}
            <button
              className="btn primary big"
              disabled={!!conflict}
              onClick={async () => {
                try {
                  await respondInvite(inv.id, 'accept', { startYm, endYm })
                  nav.replace('writeReview', { inviteId: inv.id })
                } catch (e) {
                  nav.toast((e as ApiError).message)
                }
              }}
            >
              确认，开始写评价
            </button>
          </div>
        )}

        {inv.status === 'accepted' && (
          <button className="btn primary big" onClick={() => nav.push('writeReview', { inviteId: inv.id })}>
            继续写评价
          </button>
        )}

        {inv.status === 'done' && (
          <div className="card">
            <div className="b">你已经写完评价</div>
            {left !== null && left > 0 && <div className="muted small">还能查看 TA 的主页 {left} 天</div>}
            {left !== null && left <= 0 && <div className="muted small">查看 TA 主页的权限已到期</div>}
            {inv.reviewId && (
              <button className="btn" onClick={() => nav.push('review', { id: inv.reviewId! })}>
                查看我写的评价
              </button>
            )}
            {left !== null && left <= 7 &&
              (inv.extensionRequested ? (
                <div className="note">已向 TA 申请延长，等待 TA 同意</div>
              ) : (
                <button
                  className="btn primary"
                  onClick={async () => {
                    await requestExtension(inv.id)
                    nav.toast('申请已发送，TA 不会知道你写过哪条评价')
                  }}
                >
                  申请延长查看 180 天
                </button>
              ))}
            <div className="muted small">每个周期只能申请一次，被拒绝后到期收回。</div>
          </div>
        )}
      </div>
    </div>
  )
}
