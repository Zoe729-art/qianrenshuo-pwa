import { useState } from 'react'
import { DIMENSIONS } from '../data/constants'
import { addSupplement, ApiError, appeal, deleteMyReview, replyReview, report, setReviewAnon, useDB } from '../api/mock'
import { Avatar, ImageGrid, NavBar, ReactionBar, ReviewAuthor, Segmented, Sheet, periodText } from '../components/ui'
import { relTime } from '../data/seed'
import { useNav } from '../nav'

const REPORT_REASONS = ['泄露隐私（姓名、单位、住址等）', '图片能认出我（肖像）', '内容不实', '辱骂、人身攻击', '涉及性相关内容', '其他']

export default function ReviewDetail({ id }: { id: string }) {
  const db = useDB()
  const nav = useNav()
  const r = db.reviews.find((x) => x.id === id)
  const [replyText, setReplyText] = useState('')
  const [suppText, setSuppText] = useState('')
  const [busy, setBusy] = useState(false)
  if (!r) return <div className="page"><NavBar title="评价" /><div className="pad muted">这条评价已经下线</div></div>

  const target = db.users[r.targetUserId]
  const isTarget = r.targetUserId === db.meId
  const isAuthor = r.authorUserId === db.meId

  const openReport = (mode: 'report' | 'appeal') =>
    nav.sheet(
      <Sheet title={mode === 'appeal' ? '对这条评价申诉' : '举报'} onClose={() => nav.sheet(null)}>
        {mode === 'appeal' && <div className="sheet-note">申诉理由仅限违规。"我不喜欢"不是申诉理由，每条评价只能申诉一次。也可以只针对某一张图片申诉肖像权。</div>}
        {REPORT_REASONS.map((x) => (
          <button
            key={x}
            className="sheet-item"
            onClick={async () => {
              nav.sheet(null)
              await (mode === 'appeal' ? appeal(r.id, x) : report(r.id, x))
              nav.toast(mode === 'appeal' ? '申诉已提交，24 小时内处理' : '举报已提交，24 小时内处理')
            }}
          >
            {x}
          </button>
        ))}
      </Sheet>,
    )

  const more = () =>
    nav.sheet(
      <Sheet onClose={() => nav.sheet(null)}>
        {isTarget && (
          <button className="sheet-item" onClick={() => openReport('appeal')}>
            申诉（仅限违规）
          </button>
        )}
        {isAuthor && (
          <button
            className="sheet-item danger"
            onClick={async () => {
              nav.sheet(null)
              const ok = await nav.confirm({ title: '删除这条评价？', message: '删除后无法恢复。对方主页的"邀请完成情况"不会回退。', ok: '删除', danger: true })
              if (!ok) return
              await deleteMyReview(r.id)
              nav.toast('已删除')
              nav.pop()
            }}
          >
            删除我写的评价
          </button>
        )}
        {!isTarget && !isAuthor && (
          <button className="sheet-item" onClick={() => openReport('report')}>
            举报
          </button>
        )}
        <button className="sheet-item muted" onClick={() => nav.sheet(null)}>
          取消
        </button>
      </Sheet>,
    )

  return (
    <div className="page">
      <NavBar title="评价" right={<button className="nav-more" onClick={more}>···</button>} />
      <div className="pad">
        <div className="detail-target" onClick={() => !isTarget && nav.push('profile', { id: target.id })}>
          <Avatar user={target} size={40} />
          <div>
            <div className="b">{isTarget ? '写给我的' : target.nickname}</div>
            <div className="muted small">
              {target.city} · {target.ageRange}
            </div>
          </div>
        </div>

        <div className="card-meta">
          <ReviewAuthor review={r} author={db.users[r.authorUserId]} />
          <span className="muted small">{periodText(r, isAuthor)}</span>
          {isAuthor && <span className="badge-mine">我写的</span>}
        </div>
        {isAuthor && (
          <div className="anon-switch">
            <div className="row between">
              <span className="b">署名方式</span>
              <Segmented
                value={r.anon ? 'anon' : 'named'}
                onChange={async (v) => {
                  const toAnon = v === 'anon'
                  if (toAnon === r.anon) return
                  const ok = await nav.confirm(
                    toAnon
                      ? { title: '改为匿名？', message: '所有人（包括 TA）将只看到"一位前任"。注意：已经看到过你昵称的人可能还记得。', ok: '改为匿名' }
                      : { title: '公开你的昵称？', message: `所有人都会看到这条评价是"${db.users[db.meId].nickname}"写的，并可以点进你的主页。之后随时可以改回匿名。`, ok: '公开' },
                  )
                  if (!ok) return
                  await setReviewAnon(r.id, toAnon)
                  nav.toast(toAnon ? '已改为匿名' : '已公开昵称')
                }}
                options={[
                  { value: 'anon', label: '匿名' },
                  { value: 'named', label: '用我的昵称' },
                ]}
              />
            </div>
            <div className="muted small">只有你能修改，随时可以切换</div>
          </div>
        )}
        {r.status === 'reviewing' && <div className="note warn">这条评价正在人工审核，通过后公开（通常 2 小时内）</div>}

        {r.kind === 'story' ? (
          <>
            <h2 className="detail-title">{r.title}</h2>
            <div className="detail-body">{r.body}</div>
            <ImageGrid images={r.images} />
          </>
        ) : (
          <div className="oneliner big">“{r.body}”</div>
        )}

        {r.supplement && (
          <div className="supplement">
            <div className="muted small">后来…… · {relTime(r.supplement.at)}</div>
            <div>{r.supplement.text}</div>
          </div>
        )}

        {Object.keys(r.scores).length > 0 && (
          <div className="score-list">
            {DIMENSIONS.filter((d) => r.scores[d.key]).map((d) => (
              <div key={d.key} className="score-row">
                <span>{d.name}</span>
                <span className="score-bar">
                  <span style={{ width: `${(r.scores[d.key]! / 5) * 100}%` }} className={r.scores[d.key]! <= 2 ? 'low' : ''} />
                </span>
                <span className="b">{r.scores[d.key]}</span>
              </div>
            ))}
          </div>
        )}
        {r.tags.length > 0 && (
          <div className="tag-row">
            {r.tags.map((t) => (
              <span key={t} className="tag">
                {t}
              </span>
            ))}
          </div>
        )}
        <div className="muted small">{relTime(r.createdAt)}</div>

        {r.reply ? (
          <div className="reply">
            <div className="reply-head">
              <Avatar user={target} size={22} />
              <span className="b">{target.nickname} 的回复</span>
              <span className="muted small">{relTime(r.reply.at)}</span>
            </div>
            <div>{r.reply.text}</div>
          </div>
        ) : (
          isTarget &&
          r.status === 'published' && (
            <div className="reply-box">
              <div className="section-label">回复这条评价（只有一次机会）</div>
              <textarea maxLength={300} placeholder="可以感谢、解释或者道歉。不能点名或透露评价者的身份。" value={replyText} onChange={(e) => setReplyText(e.target.value)} />
              <button
                className="btn primary"
                disabled={busy || replyText.trim().length < 2}
                onClick={async () => {
                  const ok = await nav.confirm({ title: '确认回复？', message: '每条评价只能回复一次，发布后不能修改。', ok: '发布回复' })
                  if (!ok) return
                  setBusy(true)
                  try {
                    await replyReview(r.id, replyText)
                    nav.toast('回复已公开')
                  } catch (e) {
                    nav.toast((e as ApiError).message)
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                发布回复
              </button>
            </div>
          )
        )}

        {isAuthor && !r.supplement && r.status === 'published' && (
          <div className="reply-box">
            <div className="section-label">追加一次"后续补充"</div>
            <div className="muted small">原文发布后不能修改。你可以追加一次补充，会以"后来……"显示在原文下方。</div>
            <textarea maxLength={1000} placeholder={r.kind === 'oneliner' ? '要不要把这件事展开讲讲？' : '后来……'} value={suppText} onChange={(e) => setSuppText(e.target.value)} />
            <button
              className="btn primary"
              disabled={busy || suppText.trim().length < 10}
              onClick={async () => {
                setBusy(true)
                try {
                  await addSupplement(r.id, suppText)
                  nav.toast('补充已发布')
                } catch (e) {
                  nav.toast((e as ApiError).message)
                } finally {
                  setBusy(false)
                }
              }}
            >
              追加补充
            </button>
          </div>
        )}
      </div>

      {r.status === 'published' && (
        <div className="pad-x">
          <div className="section-label">表个态</div>
          <ReactionBar kind="review" id={r.id} r={r.reactions} mine={r.myReaction} disabled={isTarget ? '不能给写给自己的评价表态' : isAuthor ? '不能给自己写的评价表态' : undefined} />
          <div className="muted small center pad">只显示数量，不显示谁表了态</div>
        </div>
      )}
    </div>
  )
}
