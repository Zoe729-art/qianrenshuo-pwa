import { useState } from 'react'
import { currentWeeklyTopic, TOPICS } from '../data/constants'
import { useDB } from '../api/mock'
import { LargeTitle, ReviewCard, Segmented, StoryCard } from '../components/ui'
import { totalReactions } from '../data/seed'
import type { Review, Story } from '../data/types'
import { useNav } from '../nav'
import { Icon } from '../components/doodle'

type Item = { kind: 'review'; at: string; score: number; r: Review } | { kind: 'story'; at: string; score: number; s: Story }

/** 信息流排序（6.3 节）：图文完整度 + 互动 + 时间，负面表态不放大 */
function rank(createdAt: string, reactions: Review['reactions'], completeness: number) {
  const hours = (Date.now() - new Date(createdAt).getTime()) / 3600000
  const positive = totalReactions(reactions) - reactions.red - reactions.frown
  return completeness * 30 + Math.log2(1 + positive) * 10 - hours * 0.6
}

export default function Feed() {
  const db = useDB()
  const nav = useNav()
  const [tab, setTab] = useState<'rec' | 'city' | 'topic'>('rec')
  const myCity = db.users[db.meId].city

  const items: Item[] = [
    ...db.reviews
      .filter((r) => r.status === 'published')
      .map((r) => {
        const comp = r.kind === 'story' ? (r.body.length > 100 ? 1 : 0) + (r.images.length ? 1 : 0) : 0.5
        return { kind: 'review' as const, at: r.createdAt, score: rank(r.createdAt, r.reactions, comp), r }
      }),
    ...db.stories
      .filter((s) => s.status === 'published' && s.visibility === 'all')
      .map((s) => ({ kind: 'story' as const, at: s.createdAt, score: rank(s.createdAt, s.reactions, s.images.length ? 1.5 : 1), s })),
  ]
  const cityFilter = (it: Item) => {
    const uidOf = it.kind === 'review' ? it.r.targetUserId : it.s.anon ? '' : it.s.authorUserId
    return uidOf ? db.users[uidOf].city === myCity : false
  }
  const list = (tab === 'city' ? items.filter(cityFilter) : items).sort((a, b) => b.score - a.score)

  return (
    <div className="page">
      <LargeTitle
        right={
          <button className="icon-btn" onClick={() => nav.push('writeStory')} aria-label="写故事">
            <Icon name="pen" size={22} />
          </button>
        }
      >
        前任说
      </LargeTitle>
      <div className="pad-x">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'rec', label: '推荐' },
            { value: 'city', label: `同城 · ${myCity}` },
            { value: 'topic', label: '话题' },
          ]}
        />
      </div>

      {tab === 'topic' ? (
        <div className="list pad">
          {(() => {
            const weekly = currentWeeklyTopic()
            const evergreen = evergreenTopics()
            const activePlusTopic = [weekly, ...TOPICS.filter((t) => t.type === 'evergreen')]
            return (
              <>
                {activePlusTopic.map((t, i) => (
                  <div key={t.id} className="card topic-card" onClick={() => nav.push('topic', { id: t.id })}>
                    <div className="topic-no">{i === 0 ? '本周' : '常青'}</div>
                    <div className="topic-main">
                      <div className="topic-name">#{t.name}</div>
                      <div className="muted small">{t.count + db.stories.filter((s) => s.topicId === t.id && s.authorUserId === db.meId).length} 人在说</div>
                    </div>
                    <span className="chevron">›</span>
                  </div>
                ))}
                <div className="card topic-card" onClick={() => nav.push('archivedTopics')}>
                  <div className="topic-no muted">往期</div>
                  <div className="topic-main">
                    <div className="topic-name muted">往期话题</div>
                    <div className="muted small">查看已归档的话题</div>
                  </div>
                  <span className="chevron">›</span>
                </div>
              </>
            )
          })()}
          <div className="note">话题故事讲的是你自己的经历，不指向任何人，也不计入任何人的画像。</div>
        </div>
      ) : (
        <div className="list pad">
          {tab === 'rec' && (() => {
            const weekly = currentWeeklyTopic()
            return (
              <div className="card topic-banner" onClick={() => nav.push('topic', { id: weekly.id })}>
                <div className="muted small">本周话题</div>
                <div className="topic-banner-name">#{weekly.name}</div>
                <div className="topic-banner-cta">去说说 →</div>
              </div>
            )
          })()}
          {list.map((it) =>
            it.kind === 'review' ? (
              <ReviewCard key={it.r.id} review={it.r} target={db.users[it.r.targetUserId]} showTarget mine={it.r.authorUserId === db.meId} onOpen={() => nav.push('review', { id: it.r.id })} />
            ) : (
              <StoryCard key={it.s.id} story={it.s} author={db.users[it.s.authorUserId]} showAuthor onOpen={() => nav.push('story', { id: it.s.id })} />
            ),
          )}
          {list.length === 0 && <div className="muted center pad">同城暂时还没有内容</div>}
          <div className="muted small center pad">· 没有更多了 ·</div>
        </div>
      )}
    </div>
  )
}
