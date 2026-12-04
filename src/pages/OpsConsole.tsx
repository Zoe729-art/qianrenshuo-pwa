import { useState } from 'react'
import { TOPICS, currentWeeklyTopic, evergreenTopics, archivedTopics } from '../data/constants'
import { topicOp, useDB } from '../api/mock'
import { NavBar, Empty } from '../components/ui'
import { relTime } from '../data/seed'
import type { Story } from '../data/types'
import { useNav } from '../nav'

const OP_LABEL: Record<string, string> = {
  feature: '设为精选',
  unfeature: '取消精选',
  pin: '置顶',
  unpin: '取消置顶',
  deprioritize: '降权',
  restore: '恢复正常',
  takedown: '下线',
}

function StoryRow({ story, onDone }: { story: Story; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const nav = useNav()

  const run = async (op: Parameters<typeof topicOp>[1]) => {
    setBusy(true)
    try {
      await topicOp(story.id, op, note || undefined)
      nav.toast(`已${OP_LABEL[op]}`)
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card ops-story-row">
      <div className="ops-story-title" onClick={() => nav.push('story', { id: story.id })}>
        {story.pinned && <span className="badge-pin">置顶</span>}
        {story.featured && !story.pinned && <span className="badge-featured">精选</span>}
        {story.deprioritized && <span className="badge-deprio">降权</span>}
        {story.title}
      </div>
      <div className="muted small">{relTime(story.createdAt)} · {story.reactions.hug + story.reactions.sour + story.reactions.learned} 互动</div>
      <input
        className="ops-note"
        placeholder="操作原因（可选）"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={80}
      />
      <div className="ops-btns">
        {!story.pinned && <button className="btn small" disabled={busy} onClick={() => run('pin')}>置顶</button>}
        {story.pinned && <button className="btn small" disabled={busy} onClick={() => run('unpin')}>取消置顶</button>}
        {!story.featured && !story.pinned && <button className="btn small" disabled={busy} onClick={() => run('feature')}>精选</button>}
        {story.featured && <button className="btn small" disabled={busy} onClick={() => run('unfeature')}>取消精选</button>}
        {!story.deprioritized && <button className="btn small" disabled={busy} onClick={() => run('deprioritize')}>降权</button>}
        {story.deprioritized && <button className="btn small" disabled={busy} onClick={() => run('restore')}>恢复</button>}
        <button className="btn small danger" disabled={busy} onClick={() => run('takedown')}>下线</button>
      </div>
    </div>
  )
}

export default function OpsConsole({ topicId }: { topicId?: string }) {
  const db = useDB()
  const nav = useNav()
  const weekly = currentWeeklyTopic()
  const evergreen = evergreenTopics()
  const archived = archivedTopics()
  const allTopics = [...TOPICS]

  const tid = topicId ?? weekly.id
  const [activeTopic, setActiveTopic] = useState(tid)
  const [tab, setTab] = useState<'stories' | 'log'>('stories')
  const [refresh, setRefresh] = useState(0)

  const topic = allTopics.find((t) => t.id === activeTopic) ?? weekly
  const stories = db.stories.filter((s) => s.topicId === activeTopic && s.status === 'published')
  const pinned = stories.filter((s) => s.pinned)
  const featured = stories.filter((s) => s.featured && !s.pinned)
  const rest = stories.filter((s) => !s.pinned && !s.featured)
  const ordered = [...pinned, ...featured, ...rest]

  const log = db.topicOpsLog ?? []

  return (
    <div className="page">
      <NavBar title="话题运营后台" />
      <div className="pad">
        <div className="ops-notice">
          此为运营后台演示页。加热/降权仅作用于话题故事，评价不可加热。所有操作均记入日志。
        </div>

        <div className="section-label">选择话题</div>
        <div className="guide-row">
          {allTopics.map((t) => (
            <button
              key={t.id}
              className={'chip' + (activeTopic === t.id ? ' on' : '')}
              onClick={() => setActiveTopic(t.id)}
            >
              {t.type === 'weekly' ? '本周 · ' : t.type === 'archived' ? '往期 · ' : ''}#{t.name.slice(0, 10)}{t.name.length > 10 ? '…' : ''}
            </button>
          ))}
        </div>

        <div className="ops-topic-info card">
          <div className="b">#{topic.name}</div>
          <div className="muted small">
            {topic.type === 'weekly' ? '本周话题' : topic.type === 'evergreen' ? '常青话题' : '往期话题'}
            {topic.endsAt && ` · 结束于 ${new Date(topic.endsAt).toLocaleDateString('zh-CN')}`}
            {` · ${stories.length} 篇故事`}
            {` · 置顶 ${pinned.length}/2 · 精选 ${featured.length}/5`}
          </div>
        </div>

        <div className="ops-tabs">
          <button className={'ops-tab' + (tab === 'stories' ? ' on' : '')} onClick={() => setTab('stories')}>故事列表</button>
          <button className={'ops-tab' + (tab === 'log' ? ' on' : '')} onClick={() => setTab('log')}>操作日志 {log.length > 0 && `(${log.length})`}</button>
        </div>

        {tab === 'stories' && (
          <>
            {ordered.length === 0 && <Empty icon="sprout" text="该话题下还没有已发布的故事" />}
            {ordered.map((s) => (
              <StoryRow key={s.id + refresh} story={s} onDone={() => setRefresh((n) => n + 1)} />
            ))}
          </>
        )}

        {tab === 'log' && (
          <>
            {log.length === 0 && <Empty icon="book" text="本次会话暂无操作记录" />}
            {log.map((entry) => (
              <div key={entry.id} className="card ops-log-row">
                <div className="ops-log-op">{OP_LABEL[entry.op] ?? entry.op}</div>
                <div className="b small">{entry.storyTitle}</div>
                {entry.note && <div className="muted small">原因：{entry.note}</div>}
                <div className="muted small">{relTime(entry.at)}</div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
