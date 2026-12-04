import { useState } from 'react'
import { archivedTopics, TOPICS } from '../data/constants'
import { ApiError, deleteStory, followers, newAnonName, publishStory, setStoryVisibility, useDB } from '../api/mock'
import { Avatar, Empty, ImageGrid, ImagePicker, NavBar, ReactionBar, Segmented, Sheet, StoryCard, VIS_LABEL, VisBadge } from '../components/ui'
import { privacyHints, relTime } from '../data/seed'
import type { Img, Visibility } from '../data/types'
import { useNav } from '../nav'

const VIS_DESC: Record<Visibility, string> = {
  all: '信息流、话题页和你的主页都能看到',
  hideAcq: '熟人不会被推送到，在你主页上也看不到',
  acqSome: '只有你选中的人会被推送到、在你主页上能看到',
  self: '只有你自己能看到',
}

/** "谁可以看"：可见范围 + 熟人定义 + 选择特定的人（熟人 / 关注你的人） */
export function VisibilityPicker({ value, onChange, selected = [], onSelect }: { value: Visibility; onChange: (v: Visibility) => void; selected?: string[]; onSelect?: (names: string[]) => void }) {
  const db = useDB()
  const acqs = db.viewers.map((v) => v.name)
  const fans = followers(db, db.meId)
    .map((f) => db.users[f.fromUserId]?.nickname)
    .filter((n): n is string => !!n && !acqs.includes(n))
  const toggle = (name: string) => onSelect?.(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name])
  const group = (title: string, names: string[]) =>
    names.length > 0 && (
      <>
        <span className="muted small">{title}</span>
        <div className="chips">
          {names.map((n) => {
            const on = selected.includes(n)
            return (
              <button key={n} className={'chip' + (on ? ' on' : '')} onClick={() => toggle(n)}>
                {on ? '✓ ' : ''}
                {n}
              </button>
            )
          })}
        </div>
      </>
    )
  return (
    <>
      <div className="acq-def">
        <b>谁算"熟人"？</b>你邀请过、并且现在还能看你主页的人：邀请进行中，或评价完成后 90 天内（含你同意延长的）。目前有 {acqs.length} 位。
        <br />
        通讯录好友和关注你的人（包括互关）都不算熟人。想让某位关注你的人看到，可以选"仅部分可见"。
      </div>
      <div className="vis-list">
        {(Object.keys(VIS_LABEL) as Visibility[]).map((v) => (
          <div key={v}>
            <button className={'vis-opt' + (value === v ? ' on' : '')} onClick={() => onChange(v)}>
              <span className="radio" />
              <span>
                <span className="b">{VIS_LABEL[v]}</span>
                <span className="muted small block">{VIS_DESC[v]}</span>
              </span>
            </button>
            {v === 'acqSome' && value === 'acqSome' && (
              <div className="acq-pick">
                {acqs.length + fans.length === 0 ? (
                  <span className="muted small">你现在还没有熟人，也没有人关注你</span>
                ) : (
                  <>
                    <span className="muted small b">选择能看的人（已选 {selected.length}）</span>
                    {group(`熟人 · ${acqs.length}`, acqs)}
                    {group(`关注你的人 · ${fans.length}`, fans)}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

export default function WriteStory({ topicId }: { topicId?: string }) {
  const db = useDB()
  const nav = useNav()
  const me = db.users[db.meId]
  const [topic, setTopic] = useState(topicId || TOPICS[0].id)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [images, setImages] = useState<Img[]>([])
  const [mode, setMode] = useState<'named' | 'anon'>('named')
  const [anonName, setAnonName] = useState(newAnonName())
  const [vis, setVis] = useState<Visibility>('all')
  const [allowed, setAllowed] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const hints = privacyHints(title + body)
  const firstTime = !db.me.firstStoryHintShown

  return (
    <div className="page">
      <NavBar title="写话题故事" />
      <div className="pad">
        <div className="section-label">选一个话题</div>
        <div className="guide-row">
          {TOPICS.map((t) => (
            <button key={t.id} className={'chip' + (topic === t.id ? ' on' : '')} onClick={() => setTopic(t.id)}>
              #{t.name}
            </button>
          ))}
        </div>
        <div className="note">话题故事讲你自己的经历，<b>不指向任何人</b>，也不计入任何人的画像。故事里的"TA"没有同意被写，请不要出现能认出 TA 的信息。</div>
        <input className="title-input" maxLength={30} placeholder="标题" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="body-input" maxLength={2000} placeholder="说说你的故事（至少 30 字）" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="counter muted small">{body.length}/2000</div>
        <ImagePicker images={images} onChange={setImages} />
        {hints.length > 0 && <div className="note warn">{hints.join('、')}，提交时可能被拦截</div>}

        <div className="section-label">发布方式</div>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'named', label: '用我的昵称' },
            { value: 'anon', label: '匿名发布' },
          ]}
        />
        {mode === 'named' ? (
          <>
            <div className="as-row">
              <Avatar user={me} size={32} />
              <div>
                <div className="b">{me.nickname}</div>
                <div className="muted small">进入你主页的「我说」栏目</div>
              </div>
            </div>
            {firstTime && <div className="note warn">收到你邀请的人能看到你的主页。如果故事和 TA 有关，可以选"熟人不可见"或匿名发布。</div>}
            <div className="section-label">谁可以看</div>
            <VisibilityPicker value={vis} onChange={setVis} selected={allowed} onSelect={setAllowed} />
          </>
        ) : (
          <div className="as-row">
            <Avatar anon size={32} />
            <div className="grow">
              <div className="b">{anonName}</div>
              <div className="muted small">匿名发布可能推送给任何人，不关联你的主页，别人无法点进来</div>
            </div>
            <button className="btn small" onClick={() => setAnonName(newAnonName())}>
              换一个
            </button>
          </div>
        )}
        {err && <div className="err">{err}</div>}
        <button
          className="btn primary big"
          disabled={busy || !title.trim() || body.trim().length < 30 || (mode === 'named' && vis === 'acqSome' && allowed.length === 0)}
          onClick={async () => {
            setBusy(true)
            setErr('')
            try {
              const { story, audit } = await publishStory({ topicId: topic, title, body, images, anon: mode === 'anon', anonName, visibility: vis, allowedViewers: allowed })
              nav.toast(audit.level === 'manual' ? '已提交，正在人工审核' : '已发布')
              nav.replace('story', { id: story.id })
            } catch (e) {
              setErr((e as ApiError).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? '审核中…' : '发布'}
        </button>
      </div>
    </div>
  )
}

/** 发布后修改可见范围：选"仅部分可见"时要先选人，所以改成先选后保存 */
function ManageVisibility({ id, value, allowed }: { id: string; value: Visibility; allowed: string[] }) {
  const nav = useNav()
  const [v, setV] = useState<Visibility>(value)
  const [names, setNames] = useState<string[]>(allowed)
  return (
    <>
      <div className="sheet-note">改动即时生效；改成更小的范围后，已经出现在别人信息流里的卡片也会消失。</div>
      <VisibilityPicker value={v} onChange={setV} selected={names} onSelect={setNames} />
      <button
        className="btn primary big"
        disabled={v === 'acqSome' && names.length === 0}
        onClick={async () => {
          try {
            await setStoryVisibility(id, v, names)
            nav.sheet(null)
            nav.toast('已改为：' + VIS_LABEL[v] + (v === 'acqSome' ? `（${names.length} 人）` : ''))
          } catch (e) {
            nav.toast((e as ApiError).message)
          }
        }}
      >
        保存
      </button>
    </>
  )
}

export function StoryDetail({ id }: { id: string }) {
  const db = useDB()
  const nav = useNav()
  const s = db.stories.find((x) => x.id === id)
  if (!s) return <div className="page"><NavBar title="故事" /><div className="pad muted">这篇故事已经下线</div></div>
  const author = db.users[s.authorUserId]
  const mine = s.authorUserId === db.meId
  const topic = TOPICS.find((t) => t.id === s.topicId)

  const manage = () =>
    nav.sheet(
      <Sheet title="管理这篇故事" onClose={() => nav.sheet(null)}>
        {!s.anon && <ManageVisibility id={s.id} value={s.visibility} allowed={s.allowedViewers ?? []} />}
        <button
          className="sheet-item danger"
          onClick={async () => {
            nav.sheet(null)
            const ok = await nav.confirm({ title: '删除这篇故事？', message: '删除后无法恢复。', ok: '删除', danger: true })
            if (!ok) return
            await deleteStory(s.id)
            nav.toast('已删除')
            nav.pop()
          }}
        >
          删除
        </button>
      </Sheet>,
    )

  return (
    <div className="page">
      <NavBar title="我说" right={<button className="nav-more" onClick={mine ? manage : () => nav.toast('已提交举报')}>···</button>} />
      <div className="pad">
        <div
          className="detail-target"
          onClick={() => {
            if (s.anon) return nav.toast('匿名发布的故事不关联主页')
            nav.push('profile', { id: author.id })
          }}
        >
          <Avatar user={author} anon={s.anon} size={40} />
          <div>
            <div className="b">{s.anon ? s.anonName : author.nickname}</div>
            <div className="muted small">{relTime(s.createdAt)}</div>
          </div>
        </div>
        <div className="card-meta">
          <span className="badge-topic" onClick={() => nav.push('topic', { id: s.topicId })}>
            #{topic?.name}
          </span>
          {mine && !s.anon && <VisBadge v={s.visibility} />}
          {mine && s.anon && <span className="badge-vis">匿名发布 · 仅你自己知道</span>}
          {s.status === 'reviewing' && <span className="badge-review">审核中</span>}
        </div>
        <h2 className="detail-title">{s.title}</h2>
        <div className="detail-body">{s.body}</div>
        <ImageGrid images={s.images} />
      </div>
      {s.status === 'published' && (
        <div className="pad-x">
          <div className="section-label">表个态</div>
          <ReactionBar kind="story" id={s.id} r={s.reactions} mine={s.myReaction} disabled={mine ? '不能给自己的故事表态' : undefined} />
        </div>
      )}
    </div>
  )
}

export function TopicPage({ id }: { id: string }) {
  const db = useDB()
  const nav = useNav()
  const t = TOPICS.find((x) => x.id === id)!
  const archived = archivedTopics()
  const allStories = db.stories.filter((s) => s.topicId === id && s.status === 'published' && s.visibility === 'all')
  const pinned = allStories.filter((s) => s.pinned)
  const featured = allStories.filter((s) => s.featured && !s.pinned)
  const rest = allStories.filter((s) => !s.pinned && !s.featured && !s.deprioritized)
  const low = allStories.filter((s) => s.deprioritized && !s.pinned && !s.featured)
  const isWeekly = t.type === 'weekly'

  return (
    <div className="page">
      <NavBar title="话题" right={<button className="link-btn" onClick={() => nav.push('topicOps', { topicId: id })}>运营后台</button>} />
      <div className="topic-hero">
        <div className="topic-hero-name">#{t.name}</div>
        <div className="muted small">
          {t.count + allStories.filter((s) => s.authorUserId === db.meId).length} 人在说
          {isWeekly && t.endsAt && ` · 本周话题`}
        </div>
        <button className="btn primary" onClick={() => nav.push('writeStory', { topicId: id })}>
          我也说说
        </button>
      </div>

      <div className="list pad">
        {allStories.length === 0 && <Empty icon="sprout" text="还没有人说，来做第一个" />}

        {pinned.length > 0 && (
          <>
            <div className="ops-label">📌 置顶</div>
            {pinned.map((s) => (
              <div key={s.id} className="ops-badge-wrap">
                <span className="badge-pin">置顶</span>
                <StoryCard story={s} author={db.users[s.authorUserId]} showAuthor onOpen={() => nav.push('story', { id: s.id })} />
              </div>
            ))}
          </>
        )}

        {featured.length > 0 && (
          <>
            <div className="ops-label">⭐ 精选</div>
            {featured.map((s) => (
              <div key={s.id} className="ops-badge-wrap">
                <span className="badge-featured">精选</span>
                <StoryCard story={s} author={db.users[s.authorUserId]} showAuthor onOpen={() => nav.push('story', { id: s.id })} />
              </div>
            ))}
          </>
        )}

        {(pinned.length > 0 || featured.length > 0) && rest.length > 0 && (
          <div className="ops-label muted small">全部故事</div>
        )}
        {rest.map((s) => (
          <StoryCard key={s.id} story={s} author={db.users[s.authorUserId]} showAuthor onOpen={() => nav.push('story', { id: s.id })} />
        ))}

        {low.length > 0 && (
          <>
            <div className="ops-label muted small">更多故事</div>
            {low.map((s) => (
              <StoryCard key={s.id} story={s} author={db.users[s.authorUserId]} showAuthor onOpen={() => nav.push('story', { id: s.id })} />
            ))}
          </>
        )}

        {archived.length > 0 && (
          <div className="card topic-archived" onClick={() => nav.push('archivedTopics')}>
            <span>往期话题</span>
            <span className="chevron">›</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function ArchivedTopics() {
  const db = useDB()
  const nav = useNav()
  const archived = archivedTopics()
  return (
    <div className="page">
      <NavBar title="往期话题" />
      <div className="list pad">
        {archived.length === 0 && <Empty icon="book" text="暂无往期话题" />}
        {archived.map((t) => {
          const count = db.stories.filter((s) => s.topicId === t.id && s.status === 'published').length
          return (
            <div key={t.id} className="card topic-card" onClick={() => nav.push('topic', { id: t.id })}>
              <div className="topic-no">往期</div>
              <div className="topic-main">
                <div className="topic-name">#{t.name}</div>
                <div className="muted small">{t.count + count} 人在说</div>
              </div>
              <span className="chevron">›</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function MyStories() {
  const db = useDB()
  const nav = useNav()
  const list = db.stories.filter((s) => s.authorUserId === db.meId)
  return (
    <div className="page">
      <NavBar title="我发布的故事" right={<button className="link-btn" onClick={() => nav.push('writeStory')}>写一个</button>} />
      <div className="list pad">
        <div className="note">匿名发布的故事只在这里能看到是你写的，不会出现在你的主页。</div>
        {list.length === 0 && <Empty icon="pen" text="还没有发布过故事" />}
        {list.map((s) => (
          <div key={s.id}>
            <div className="muted small story-mode">{s.anon ? `匿名发布 · ${s.anonName}` : `实名 · ${VIS_LABEL[s.visibility]}`}</div>
            <StoryCard story={s} onOpen={() => nav.push('story', { id: s.id })} />
          </div>
        ))}
      </div>
    </div>
  )
}
