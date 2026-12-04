import { useState } from 'react'
import { DIMENSIONS, GUIDE_QUESTIONS, TAGS_NEGATIVE, TAGS_POSITIVE, type DimKey } from '../data/constants'
import { ApiError, approveManual, sendInvite, submitReview, useDB } from '../api/mock'
import { Avatar, ImagePicker, NavBar, Segmented, Switch } from '../components/ui'
import { privacyHints } from '../data/seed'
import type { Img } from '../data/types'
import { useNav } from '../nav'
import { Icon, Picture } from '../components/doodle'

export default function WriteReview({ inviteId }: { inviteId: string }) {
  const db = useDB()
  const nav = useNav()
  const inv = db.receivedInvites.find((i) => i.id === inviteId)
  const [kind, setKind] = useState<'oneliner' | 'story'>('story')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [oneliner, setOneliner] = useState('')
  const [images, setImages] = useState<Img[]>([])
  const [scores, setScores] = useState<Partial<Record<DimKey, number>>>({})
  const [openDim, setOpenDim] = useState<DimKey | null>(null)
  const [showScores, setShowScores] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [hideYear, setHideYear] = useState(false)
  // 默认匿名评价（D32）
  const [anon, setAnon] = useState(true)
  const [previewing, setPreviewing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  if (!inv) return null
  const target = db.users[inv.fromUserId]
  const me = db.users[db.meId]
  const text = kind === 'story' ? title + body : oneliner
  const hints = privacyHints(text)
  const valid = kind === 'story' ? title.trim().length >= 5 && body.trim().length >= 100 : oneliner.trim().length >= 5 && oneliner.trim().length <= 60
  const scoredCount = Object.keys(scores).length

  const toggleTag = (t: string) => {
    if (!tags.includes(t) && tags.length >= 5) return nav.toast('最多选 5 个标签')
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 5 ? prev : [...prev, t]))
  }

  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      const res = await submitReview({
        inviteId,
        kind,
        title,
        body: kind === 'story' ? body : oneliner,
        images: kind === 'story' ? images : [],
        scores,
        tags,
        hideYear,
        anon,
      })
      nav.replace('reviewDone', { id: res.id, audit: res.audit.level, targetId: target.id })
    } catch (e) {
      setErr((e as ApiError).message)
      setPreviewing(false)
    } finally {
      setBusy(false)
    }
  }

  if (previewing)
    return (
      <div className="page">
        <NavBar title="发布前预览" />
        <div className="pad">
          <div className="note">这是公众看到的样子：{anon ? '作者只显示"一位前任"' : `作者显示你的昵称"${me.nickname}"，别人可以点进你的主页`}，图片已按规则打码。</div>
          <div className="card">
            <div className="card-meta">
              {anon ? (
                <span className="badge-ex">一位前任说</span>
              ) : (
                <span className="badge-author">
                  <Avatar user={me} size={18} />
                  {me.nickname} · 前任说
                </span>
              )}
              <span className="muted small">{hideYear ? '交往年份已隐藏' : `${inv.endYm.slice(0, 4)} 年结束`}</span>
            </div>
            {kind === 'story' ? (
              <>
                <div className="card-title">{title}</div>
                <div className="card-body pre">{body}</div>
                {images.length > 0 && (
                  <div className="img-grid n3">
                    {images.map((im) => (
                      <div key={im.id} className="img-cell" style={{ background: im.bg }}>
                        <Picture k={im.pic} size={46} />
                        {im.masked.length > 0 && <span className="img-mask">已打码 · {im.masked.join('、')}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="oneliner">“{oneliner}”</div>
            )}
            {tags.length > 0 && (
              <div className="tag-row">
                {tags.map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="note warn">提交后机审通过即公开。公开后不能修改原文，可以追加一次"后续补充"，也可以随时删除。</div>
          {err && <div className="err">{err}</div>}
          <button className="btn primary big" disabled={busy} onClick={submit}>
            {busy ? '审核中…' : '确认发布'}
          </button>
          <button className="btn big" onClick={() => setPreviewing(false)}>
            返回修改
          </button>
        </div>
      </div>
    )

  return (
    <div className="page">
      <NavBar title={`评价 ${inv.contactName ?? target.nickname}`} />
      <div className="pad">
        <div className="write-tip">
          <Icon name="bulb" size={22} />讲一件具体的事，比十个形容词更有说服力</div>
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'story', label: '讲一个故事' },
            { value: 'oneliner', label: '只说一句话' },
          ]}
        />

        {kind === 'story' ? (
          <>
            <input className="title-input" maxLength={30} placeholder="标题，比如：他记得我说过的每一家店" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="guide-row">
              {GUIDE_QUESTIONS.map((q) => (
                <button key={q} className="chip" onClick={() => setBody((b) => (b ? b + '\n\n' : '') + q + '\n')}>
                  {q}
                </button>
              ))}
            </div>
            <textarea className="body-input" maxLength={2000} placeholder="写下你们之间真实发生过的事（100–2000 字）" value={body} onChange={(e) => setBody(e.target.value)} />
            <div className="counter muted small">
              {body.length}/2000 {body.length > 0 && body.length < 100 ? `· 还差 ${100 - body.length} 字` : ''}
            </div>
            <div className="section-label">配图（选填，最多 9 张）</div>
            <ImagePicker images={images} onChange={setImages} />
            <div className="muted small">上传后自动去除拍摄位置；人脸、聊天头像、手机号、门牌等自动打码。禁止上传亲密照片。</div>
          </>
        ) : (
          <>
            <textarea className="body-input short" maxLength={60} placeholder="用一句话说说 TA（5–60 字）" value={oneliner} onChange={(e) => setOneliner(e.target.value)} />
            <div className="counter muted small">{oneliner.length}/60</div>
          </>
        )}

        {hints.length > 0 && <div className="note warn">{hints.join('、')}。公开内容里不能出现这些信息，提交时可能被拦截。</div>}

        <button className="fold-head" onClick={() => setShowScores(!showScores)}>
          <span>
            <b>给 TA 打分</b> <span className="muted small">（选填，全部可以跳过 · 已打 {scoredCount}/8）</span>
          </span>
          <span>{showScores ? '收起' : '展开'}</span>
        </button>
        {!showScores && <div className="muted small">打分能让 TA 的画像更准确，可以跳过</div>}
        {showScores && (
          <div className="dims">
            {DIMENSIONS.map((d) => (
              <div key={d.key} className="dim">
                <div className="dim-head">
                  <div>
                    <span className="b">{d.name}</span>
                    <button className="link-btn" onClick={() => setOpenDim(openDim === d.key ? null : d.key)}>
                      {openDim === d.key ? '收起例子' : '看例子'}
                    </button>
                  </div>
                  {scores[d.key] && (
                    <button
                      className="link-btn muted"
                      onClick={() => {
                        const s = { ...scores }
                        delete s[d.key]
                        setScores(s)
                      }}
                    >
                      跳过
                    </button>
                  )}
                </div>
                <div className="muted small">{d.def}</div>
                {openDim === d.key && (
                  <div className="dim-eg">
                    <div>
                      <span className="eg-hi">高分</span>
                      {d.high}
                    </div>
                    <div>
                      <span className="eg-lo">低分</span>
                      {d.low}
                    </div>
                  </div>
                )}
                <div className="stars">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} className={'star' + ((scores[d.key] || 0) >= n ? ' on' : '')} onClick={() => setScores((prev) => ({ ...prev, [d.key]: n }))}>
                      ★
                    </button>
                  ))}
                  <span className="muted small">{scores[d.key] ? `${scores[d.key]} 分` : '未打分'}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="section-label">标签（选填，最多 5 个）</div>
        <div className="tag-pick">
          {TAGS_POSITIVE.map((t) => (
            <button key={t} className={'chip pos' + (tags.includes(t) ? ' on' : '')} onClick={() => toggleTag(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="tag-pick">
          {TAGS_NEGATIVE.map((t) => (
            <button key={t} className={'chip neg' + (tags.includes(t) ? ' on' : '')} onClick={() => toggleTag(t)}>
              {t}
            </button>
          ))}
        </div>

        <div className="section-label">署名方式</div>
        <Segmented
          value={anon ? 'anon' : 'named'}
          onChange={(v) => setAnon(v === 'anon')}
          options={[
            { value: 'anon', label: '匿名评价' },
            { value: 'named', label: '用我的昵称' },
          ]}
        />
        <div className="as-row">
          <Avatar user={me} size={32} anon={anon} />
          <div className="grow">
            <div className="b">{anon ? '一位前任' : me.nickname}</div>
            <div className="muted small">
              {anon ? '所有人（包括 TA）只看到"一位前任"。发布后也可以改成用昵称' : '所有人都能看到是你写的，并可以点进你的主页。发布后也可以改回匿名'}
            </div>
          </div>
        </div>

        <div className="cell-group">
          <div className="cell">
            <div className="cell-main">
              <div className="cell-title">对公众隐藏交往年份</div>
              <div className="cell-sub">降低被共同熟人对号入座的可能</div>
            </div>
            <Switch on={hideYear} onChange={setHideYear} />
          </div>
        </div>

        <button className="btn primary big" disabled={!valid} onClick={() => setPreviewing(true)}>
          预览并发布
        </button>
        {!valid && <div className="muted small center">{kind === 'story' ? '标题至少 5 字，正文至少 100 字' : '一句话需要 5–60 字'}</div>}
      </div>
    </div>
  )
}

export function ReviewDone({ id, audit, targetId }: { id: string; audit: string; targetId: string }) {
  const db = useDB()
  const nav = useNav()
  const r = db.reviews.find((x) => x.id === id)
  const contact = db.contacts.find((c) => c.matchedUserId === targetId)
  const inv = db.receivedInvites.find((i) => i.reviewId === id)
  const alreadyInvitedBack = db.sentInvites.some((i) => i.toUserId === targetId)
  return (
    <div className="page">
      <NavBar title="" back={false} right={<button className="link-btn" onClick={() => nav.setTab('feed')}>完成</button>} />
      <div className="pad center-col">
        <div className="done-ico">
          <Icon name={r?.status === 'reviewing' ? 'hourglass' : 'check'} size={72} />
        </div>
        <div className="ob-h">{r?.status === 'reviewing' ? '已提交，正在人工审核' : '评价已公开'}</div>
        <div className="muted center">
          {audit === 'manual' && r?.status === 'reviewing' ? '内容可能涉及单位、学校或收入，人工审核通常 2 小时内完成' : r?.anon === false ? '这条评价显示你的昵称，随时可以在评价详情里改回匿名' : '所有人只看到"一位前任"，随时可以在评价详情里改为显示昵称'}
        </div>
        {r?.status === 'reviewing' && (
          <button
            className="btn"
            onClick={async () => {
              await approveManual(id)
              nav.toast('（演示）人工审核通过，已公开')
            }}
          >
            （演示）模拟人审通过
          </button>
        )}
        <button className="btn" onClick={() => nav.push('review', { id })}>
          查看我写的评价
        </button>
        {!alreadyInvitedBack && contact && inv && (
          <div className="card center-col">
            <div className="b">也想听听 TA 怎么说你吗？</div>
            <div className="muted small center">邀请 {contact.name} 也评价你一次。按普通邀请发出，TA 不会知道你刚写过评价。</div>
            <button
              className="btn primary"
              onClick={async () => {
                const ok = await nav.confirm({ title: '邀请 TA 评价你？', message: 'TA 的评价审核通过后立即公开，你不能删除或隐藏，只能回复一次。对方会看到你的主页。', ok: '发出邀请' })
                if (!ok) return
                try {
                  await sendInvite(contact.id, inv.startYm, inv.endYm)
                  nav.toast('邀请已发出')
                } catch (e) {
                  nav.toast((e as ApiError).message)
                }
              }}
            >
              邀请 TA 评价我
            </button>
          </div>
        )}
        {alreadyInvitedBack && <div className="muted small">你也邀请过 TA 评价你</div>}
      </div>
    </div>
  )
}
