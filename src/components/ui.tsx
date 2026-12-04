import { useState, type ReactNode } from 'react'
import { DIMENSIONS, REACTIONS, TOPICS, type ReactionKey } from '../data/constants'
import { durationBucket, relTime, topReactions, totalReactions } from '../data/seed'
import type { Img, Reactions, Review, Story, User } from '../data/types'
import { react, useDB } from '../api/mock'
import { useNav } from '../nav'
import { Doodle, Icon, PALETTE, Picture, ReactionIcon } from './doodle'

/** 头像统一为手绘线稿 + 色块（D29） */
export function Avatar({ user, size = 40, anon }: { user?: Pick<User, 'avatar'>; size?: number; anon?: boolean }) {
  return <Doodle k={user?.avatar ?? 'girl'} size={size} anon={anon} />
}

export function NavBar({ title, back = true, right, transparent }: { title?: ReactNode; back?: boolean; right?: ReactNode; transparent?: boolean }) {
  const nav = useNav()
  return (
    <div className={'navbar' + (transparent ? ' transparent' : '')}>
      <div className="navbar-side">
        {back && (
          <button className="nav-back" onClick={nav.pop} aria-label="返回">
            <svg width="14" height="22" viewBox="0 0 14 22">
              <path d="M11 2.5C8 6 5 8.5 2.5 11c2.8 2.6 5.6 5.2 8.8 8.6" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      <div className="navbar-title">{title}</div>
      <div className="navbar-side right">{right}</div>
    </div>
  )
}

export function LargeTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="large-title">
      <h1>{children}</h1>
      {right}
    </div>
  )
}

export function ImageGrid({ images, small }: { images: Img[]; small?: boolean }) {
  if (!images.length) return null
  const shown = small ? images.slice(0, 3) : images
  return (
    <div className={'img-grid n' + Math.min(shown.length, 3)}>
      {shown.map((im, i) => (
        <div key={im.id} className="img-cell" style={{ background: im.bg }}>
          <Picture k={im.pic} size={small ? (shown.length === 1 ? 70 : 50) : 64} />
          {!small && <span className="img-cap">{im.caption}</span>}
          {im.masked.length > 0 && <span className="img-mask">已打码 · {im.masked.join('、')}</span>}
          {small && i === 2 && images.length > 3 && <span className="img-more">+{images.length - 3}</span>}
        </div>
      ))}
    </div>
  )
}

export function ReactionSummary({ r }: { r: Reactions }) {
  const top = topReactions(r)
  const total = totalReactions(r)
  if (!total) return <span className="muted small">还没有人表态</span>
  return (
    <span className="react-sum">
      {top.map(([k]) => (
        <span key={k} className="react-ico" title={REACTIONS.find((x) => x.key === k)!.label}>
          <ReactionIcon k={k} size={20} />
        </span>
      ))}
      <span className="muted small">{total}</span>
    </span>
  )
}

export function ReactionBar({ kind, id, r, mine, disabled }: { kind: 'review' | 'story'; id: string; r: Reactions; mine?: ReactionKey; disabled?: string }) {
  const nav = useNav()
  return (
    <div className="react-bar">
      {REACTIONS.map((x) => (
        <button
          key={x.key}
          className={'react-btn' + (mine === x.key ? ' on' : '')}
          onClick={() => {
            if (disabled) return nav.toast(disabled)
            react(kind, id, x.key)
          }}
        >
          <span className="react-btn-ico">
            <ReactionIcon k={x.key} size={34} />
          </span>
          <span className="react-btn-label">{x.label}</span>
          <span className="react-btn-n">{r[x.key] || ''}</span>
        </button>
      ))}
    </div>
  )
}

export function periodText(r: Pick<Review, 'startYm' | 'endYm' | 'hideYear'>, precise = false) {
  if (precise) return `${r.startYm.replace('-', '.')} – ${r.endYm.replace('-', '.')}`
  const d = durationBucket(r.startYm, r.endYm)
  return r.hideYear ? d : `${d} · ${r.endYm.slice(0, 4)} 年结束`
}

export function TopDims({ scores }: { scores: Review['scores'] }) {
  const list = DIMENSIONS.filter((d) => scores[d.key]).sort((a, b) => (scores[b.key] || 0) - (scores[a.key] || 0))
  if (!list.length) return null
  const shown = [...list.slice(0, 2), ...(list.length > 2 ? [list[list.length - 1]] : [])]
  return (
    <div className="dim-chips">
      {shown.map((d) => (
        <span key={d.key} className={'dim-chip' + ((scores[d.key] || 0) <= 2 ? ' low' : '')}>
          {d.name} {scores[d.key]}.0
        </span>
      ))}
    </div>
  )
}

/** 评价作者：匿名时只显示"一位前任"；评价者选择公开后显示昵称和头像（D32） */
export function ReviewAuthor({ review, author }: { review: Review; author?: User }) {
  const nav = useNav()
  if (review.anon || !author) return <span className="badge-ex">一位前任说</span>
  return (
    <span
      className="badge-author"
      onClick={(e) => {
        e.stopPropagation()
        nav.push('profile', { id: author.id })
      }}
    >
      <Avatar user={author} size={18} />
      {author.nickname} · 前任说
    </span>
  )
}

/** 评价卡片：默认作者显示"一位前任"；评价者公开时显示昵称（D10、D32） */
export function ReviewCard({ review, target, showTarget, mine, onOpen }: { review: Review; target: User; showTarget?: boolean; mine?: boolean; onOpen?: () => void }) {
  const nav = useNav()
  const db = useDB()
  return (
    <div className="card review-card" onClick={onOpen}>
      {showTarget && (
        <div
          className="card-target"
          onClick={(e) => {
            e.stopPropagation()
            nav.push('profile', { id: target.id })
          }}
        >
          <Avatar user={target} size={26} />
          <span className="card-target-name">{target.nickname}</span>
          <span className="muted small">收到的评价</span>
        </div>
      )}
      <div className="card-meta">
        <ReviewAuthor review={review} author={db.users[review.authorUserId]} />
        <span className="muted small">{periodText(review)}</span>
        {mine && <span className="badge-mine">我写的 · {review.anon ? '匿名' : '已公开'}</span>}
        {review.via === 'link' && <span className="badge-link" title="通过链接邀请，权重略低">链接邀请</span>}
      </div>
      {review.kind === 'story' ? (
        <>
          <div className="card-title">{review.title}</div>
          <div className="card-body clamp3">{review.body}</div>
          <ImageGrid images={review.images} small />
        </>
      ) : (
        <div className="oneliner">“{review.body}”</div>
      )}
      <TopDims scores={review.scores} />
      {review.tags.length > 0 && (
        <div className="tag-row">
          {review.tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      )}
      <div className="card-foot">
        <ReactionSummary r={review.reactions} />
        <span className="muted small">
          {review.reply ? '有回复 · ' : ''}
          {relTime(review.createdAt)}
        </span>
      </div>
    </div>
  )
}

export function StoryCard({ story, author, showAuthor, onOpen, showVis }: { story: Story; author?: User; showAuthor?: boolean; onOpen?: () => void; showVis?: boolean }) {
  const nav = useNav()
  const topic = TOPICS.find((t) => t.id === story.topicId)
  return (
    <div className="card story-card" onClick={onOpen}>
      {showAuthor && (
        <div
          className="card-target"
          onClick={(e) => {
            e.stopPropagation()
            if (story.anon) return nav.toast('匿名发布的故事不关联主页')
            if (author) nav.push('profile', { id: author.id })
          }}
        >
          <Avatar user={author} size={26} anon={story.anon} />
          <span className="card-target-name">{story.anon ? story.anonName : author?.nickname}</span>
          <span className="muted small">我说</span>
        </div>
      )}
      <div className="card-meta">
        <span className="badge-topic">#{topic?.name}</span>
        {showVis && <VisBadge v={story.visibility} />}
        {story.status === 'reviewing' && <span className="badge-review">审核中</span>}
      </div>
      <div className="card-title">{story.title}</div>
      <div className="card-body clamp3">{story.body}</div>
      <ImageGrid images={story.images} small />
      <div className="card-foot">
        <ReactionSummary r={story.reactions} />
        <span className="muted small">{relTime(story.createdAt)}</span>
      </div>
    </div>
  )
}

export const VIS_LABEL = {
  all: '所有人可见',
  hideAcq: '熟人不可见',
  acqSome: '仅部分可见',
  self: '仅自己可见',
} as const

export function VisBadge({ v }: { v: keyof typeof VIS_LABEL }) {
  return <span className={'badge-vis v-' + v}>{VIS_LABEL[v]}</span>
}

/** 8 维雷达图 */
export function Radar({ dims }: { dims: { short: string; score: number | null; count: number }[] }) {
  const size = 236
  const c = size / 2
  const R = 76
  const n = dims.length
  const pt = (i: number, r: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2
    return [c + r * Math.cos(a), c + r * Math.sin(a)]
  }
  const rings = [1, 2, 3, 4, 5]
  const poly = dims.map((d, i) => pt(i, ((d.score ?? 0) / 5) * R).join(',')).join(' ')
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="radar">
      {rings.map((k) => (
        <polygon key={k} points={dims.map((_, i) => pt(i, (k / 5) * R).join(',')).join(' ')} className="radar-ring" />
      ))}
      {dims.map((_, i) => {
        const [x, y] = pt(i, R)
        return <line key={i} x1={c} y1={c} x2={x} y2={y} className="radar-axis" />
      })}
      <polygon points={poly} className="radar-area" />
      {dims.map((d, i) => {
        const [x, y] = pt(i, ((d.score ?? 0) / 5) * R)
        return d.score ? <circle key={i} cx={x} cy={y} r={3} className="radar-dot" /> : null
      })}
      {dims.map((d, i) => {
        const [x, y] = pt(i, R + 22)
        return (
          <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className={'radar-label' + (d.score ? '' : ' empty')}>
            <tspan x={x} dy="-0.45em">
              {d.short}
            </tspan>
            <tspan x={x} dy="1.15em" className="radar-score">
              {d.score ?? '暂无'}
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button role="switch" aria-checked={on} className={'switch' + (on ? ' on' : '')} onClick={() => onChange(!on)} />
}

export function Cell({ title, detail, onClick, right, danger, sub }: { title: ReactNode; detail?: ReactNode; onClick?: () => void; right?: ReactNode; danger?: boolean; sub?: ReactNode }) {
  return (
    <div className={'cell' + (onClick ? ' tappable' : '') + (danger ? ' danger' : '')} onClick={onClick}>
      <div className="cell-main">
        <div className="cell-title">{title}</div>
        {sub && <div className="cell-sub">{sub}</div>}
      </div>
      {detail && <div className="cell-detail">{detail}</div>}
      {right}
      {onClick && !right && <span className="chevron">→</span>}
    </div>
  )
}

export function Empty({ icon, text, children }: { icon: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-ico">
        <Icon name={icon} size={56} />
      </div>
      <div className="empty-text">{text}</div>
      {children}
    </div>
  )
}

const PICKABLE: Omit<Img, 'id'>[] = [
  { pic: 'noodle', caption: '常去的那家店', bg: PALETTE.mustard, masked: [] },
  { pic: 'chat', caption: '聊天截图', bg: PALETTE.blue, masked: ['头像', '昵称'] },
  { pic: 'cake', caption: '那年的生日蛋糕', bg: PALETTE.pink, masked: [] },
  { pic: 'couple', caption: '两个人的合照', bg: PALETTE.lilac, masked: ['人脸 ×2'] },
  { pic: 'card', caption: '手写的卡片', bg: PALETTE.sage, masked: ['手写签名'] },
  { pic: 'station', caption: '一起等过的站台', bg: PALETTE.blue, masked: ['站名'] },
  { pic: 'sunset', caption: '海边的日落', bg: PALETTE.coral, masked: [] },
  { pic: 'ticket', caption: '电影票根', bg: PALETTE.olive, masked: [] },
  { pic: 'house', caption: '楼下的路口', bg: PALETTE.clay, masked: ['门牌号'] },
]

/** 模拟相册选图 + 发布前自动打码（7.4 节） */
export function ImagePicker({ images, onChange, max = 9 }: { images: Img[]; onChange: (imgs: Img[]) => void; max?: number }) {
  const nav = useNav()
  const [preview, setPreview] = useState<Img | null>(null)
  const add = () => {
    if (images.length >= max) return nav.toast(`最多 ${max} 张图`)
    const base = PICKABLE[images.length % PICKABLE.length]
    const im: Img = { ...base, id: Math.random().toString(36).slice(2) }
    onChange([...images, im])
    if (im.masked.length) nav.toast(`已自动打码：${im.masked.join('、')}，并去除拍摄位置信息`)
    else nav.toast('已去除照片的拍摄位置等信息')
  }
  return (
    <div>
      <div className="picker-grid">
        {images.map((im) => (
          <div key={im.id} className="picker-cell" style={{ background: im.bg }} onClick={() => setPreview(im)}>
            <Picture k={im.pic} size={52} />
            {im.masked.length > 0 && <span className="img-mask">已打码</span>}
            <button
              className="picker-del"
              onClick={(e) => {
                e.stopPropagation()
                onChange(images.filter((x) => x.id !== im.id))
              }}
            >
              ×
            </button>
          </div>
        ))}
        {images.length < max && (
          <button className="picker-add" onClick={add}>
            <Icon name="pen" size={26} />
            <span className="small">
              {images.length}/{max}
            </span>
          </button>
        )}
      </div>
      {preview && (
        <div className="img-preview" onClick={() => setPreview(null)}>
          <div className="img-preview-box" style={{ background: preview.bg }}>
            <Picture k={preview.pic} size={130} />
            <div className="img-preview-cap">{preview.caption}</div>
            {preview.masked.length > 0 && <div className="img-preview-mask">公众看到的版本：{preview.masked.join('、')} 已打码</div>}
            <div className="img-preview-tools">
              <span>马赛克</span>
              <span>贴纸</span>
              <span>取消我自己的打码</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function Sheet({ title, children, onClose }: { title?: ReactNode; children: ReactNode; onClose: () => void }) {
  return (
    <div className="sheet-mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        {title && <div className="sheet-title">{title}</div>}
        {children}
      </div>
    </div>
  )
}

const YEARS = Array.from({ length: 2026 - 1995 + 1 }, (_, i) => String(2026 - i))
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))

/** 交往时间选择：模拟 iOS 年月滚轮，用两个下拉框实现 */
export function YmInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [y, m] = value.split('-')
  return (
    <label className="ym">
      <span className="ym-label">{label}</span>
      <span className="ym-selects">
        <select value={y} onChange={(e) => onChange(`${e.target.value}-${m}`)}>
          {YEARS.map((x) => (
            <option key={x} value={x}>
              {x} 年
            </option>
          ))}
        </select>
        <select value={m} onChange={(e) => onChange(`${y}-${e.target.value}`)}>
          {MONTHS.map((x) => (
            <option key={x} value={x}>
              {Number(x)} 月
            </option>
          ))}
        </select>
      </span>
    </label>
  )
}

export function TopicTag({ id }: { id: string }) {
  const t = TOPICS.find((x) => x.id === id)
  return <span className="badge-topic">#{t?.name}</span>
}
