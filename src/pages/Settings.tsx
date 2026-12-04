import { useState } from 'react'
import { AGE_RANGES, BLOCKED_PHONE_LIMIT, CITIES } from '../data/constants'
import {
  addBlockedPhone,
  ApiError,
  authorizeContacts,
  cancelDeactivate,
  changePhone,
  currentAccount,
  currentDevice,
  kickDevice,
  logout,
  maskPhone,
  removeBlockedPhone,
  requestDeactivate,
  revokeViewer,
  sendCode,
  setDiscoverable,
  setFollowPrivacy,
  setPushDetail,
  updateProfile,
  useDB,
  validateNickname,
} from '../api/mock'
import { Cell, Empty, NavBar, ReviewCard, Segmented, Switch } from '../components/ui'
import { daysLeft, relTime } from '../data/seed'
import { useNav } from '../nav'
import { Icon } from '../components/doodle'

export default function Settings() {
  const db = useDB()
  const nav = useNav()
  const acc = currentAccount()
  return (
    <div className="page">
      <NavBar title="设置" />
      <div className="pad">
        <div className="cell-group">
          <Cell title="账号与设备" detail={acc ? maskPhone(acc.phone) : ''} onClick={() => nav.push('account')} />
        </div>
        <div className="cell-group">
          <Cell title="编辑资料" onClick={() => nav.push('editProfile')} />
          <Cell title="隐私设置" sub="手机号找到我、关注信息、通讯录、推送" onClick={() => nav.push('privacy')} />
          <Cell title="谁能看我的主页" detail={`${db.viewers.length} 人`} onClick={() => nav.push('viewers')} />
          <Cell title="关注管理" onClick={() => nav.push('follows', { tab: 'followers' })} />
        </div>
        <div className="cell-group">
          <Cell title="我写的评价" onClick={() => nav.push('myReviews')} />
          <Cell title="我发布的故事" onClick={() => nav.push('myStories')} />
          <Cell title="我收到的邀请" onClick={() => nav.push('receivedPage')} />
        </div>
        <div className="cell-group">
          <Cell title="用户协议" onClick={() => nav.toast('暂未开放')} />
          <Cell title="隐私政策" onClick={() => nav.toast('暂未开放')} />
          <Cell title="评价规范" onClick={() => nav.push('rules')} />
        </div>
        <div className="cell-group">
          <Cell
            title="退出登录"
            danger
            onClick={async () => {
              const ok = await nav.confirm({ title: '退出登录？', message: '只退出这台设备。你的账号和数据都在，用同一个手机号随时可以再登录。', ok: '退出' })
              if (!ok) return
              await logout()
              nav.setTab('feed')
            }}
          />
          <Cell title="注销账号" danger onClick={() => nav.push('deactivate')} />
        </div>
      </div>
    </div>
  )
}

export function EditProfile() {
  const db = useDB()
  const nav = useNav()
  const me = db.users[db.meId]
  const [nickname, setNickname] = useState(me.nickname)
  const [bio, setBio] = useState(me.bio)
  const [city, setCity] = useState(me.city)
  const [ageRange, setAgeRange] = useState(me.ageRange)
  const changed = nickname !== me.nickname
  const nickErr = changed ? validateNickname(nickname) : null
  const last = db.me.nicknameChangedAt
  const lockDays = last ? 30 - Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : 0
  return (
    <div className="page">
      <NavBar
        title="编辑资料"
        right={
          <button
            className="link-btn"
            onClick={async () => {
              try {
                await updateProfile({ nickname: nickname.trim(), bio, city, ageRange })
                nav.toast('已保存')
                nav.pop()
              } catch (e) {
                nav.toast((e as ApiError).message)
              }
            }}
          >
            保存
          </button>
        }
      />
      <div className="pad">
        <div className="form-row col">
          <span>匿名昵称</span>
          <input className="text-input" maxLength={12} value={nickname} onChange={(e) => setNickname(e.target.value)} disabled={lockDays > 0} />
          {lockDays > 0 ? <span className="muted small">昵称每 30 天可以改一次，{lockDays} 天后可再改</span> : <span className="muted small">2–12 个字，全站唯一，每 30 天可改一次</span>}
          {nickErr && <span className="err">{nickErr}</span>}
        </div>
        <div className="form-row col">
          <span>一句话介绍</span>
          <input className="text-input" maxLength={30} value={bio} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div className="form-row">
          <span>城市</span>
          <div className="chips">
            {CITIES.map((c) => (
              <button key={c} className={'chip' + (city === c ? ' on' : '')} onClick={() => setCity(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="form-row">
          <span>年龄段</span>
          <div className="chips">
            {AGE_RANGES.map((a) => (
              <button key={a} className={'chip' + (ageRange === a ? ' on' : '')} onClick={() => setAgeRange(a)}>
                {a}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Privacy() {
  const db = useDB()
  const nav = useNav()
  return (
    <div className="page">
      <NavBar title="隐私设置" />
      <div className="pad">
        <div className="section-label">找到我</div>
        <div className="cell-group">
          <div className="cell">
            <div className="cell-main">
              <div className="cell-title">可以通过手机号找到我</div>
              <div className="cell-sub">关闭后，立即从所有人的匹配结果中消失。你仍然可以主动发邀请。</div>
            </div>
            <Switch
              on={db.me.discoverable}
              onChange={async (v) => {
                await setDiscoverable(v)
                nav.toast(v ? '已打开' : '已关闭，别人的通讯录里不会再匹配到你')
              }}
            />
          </div>
          <Cell title="不让这些号码找到我" sub="这些号码的主人不会匹配到你，也不会收到你上线的提醒" detail={`${db.blockedPhones.length} 个`} onClick={() => nav.push('blockedPhones')} />
        </div>

        <div className="section-label">关注</div>
        <div className="cell-group">
          <div className="cell col">
            <div className="cell-main">
              <div className="cell-title">谁能看到我的关注信息</div>
              <div className="cell-sub">包括"我关注的""关注我的"人数和名单。关注时长只有你自己能看到。</div>
            </div>
            <div className="seg-wrap">
              <Segmented
                value={db.users[db.meId].followPrivacy ?? 'all'}
                onChange={async (v) => {
                  await setFollowPrivacy(v)
                  nav.toast('已更新')
                }}
                options={[
                  { value: 'all', label: '所有人' },
                  { value: 'mutual', label: '仅互关' },
                  { value: 'self', label: '仅自己' },
                ]}
              />
            </div>
          </div>
          <Cell title="关注管理" sub="调整关注时长、移除关注者、处理申请" onClick={() => nav.push('follows', { tab: 'followers' })} />
        </div>

        <div className="section-label">通讯录与主页</div>
        <div className="cell-group">
          <Cell
            title="通讯录授权"
            detail={{ none: '未授权', partial: '部分联系人', full: '全部联系人' }[db.me.contactsAuth]}
            onClick={async () => {
              if (db.me.contactsAuth === 'none') return nav.setTab('invite')
              const ok = await nav.confirm({ title: '撤销通讯录授权？', message: '撤销后会清除已有的匹配结果。', ok: '撤销', danger: true })
              if (ok) {
                await authorizeContacts('none')
                nav.toast('已撤销并清除匹配结果')
              }
            }}
          />
          <Cell title="谁能看我的主页" detail={`${db.viewers.length} 人`} onClick={() => nav.push('viewers')} />
          <Cell title="屏蔽列表" detail={`${db.blocked.length} 人`} onClick={() => nav.toast(db.blocked.length ? db.blocked.join('、') : '屏蔽列表为空')} />
        </div>
        <div className="section-label">通知</div>
        <div className="cell-group">
          <div className="cell">
            <div className="cell-main">
              <div className="cell-title">推送显示详情</div>
              <div className="cell-sub">关闭时锁屏只显示"你有一条新消息"</div>
            </div>
            <Switch on={db.me.pushDetail} onChange={setPushDetail} />
          </div>
        </div>
        <div className="note">只上传手机号的加密值用于匹配，不上传姓名；匹配完不保存你的通讯录。</div>
      </div>
    </div>
  )
}

/** 不让这些号码找到我（D34）：通讯录匹配和"等 TA 上线"都不会把我匹配给这些号码 */
export function BlockedPhones() {
  const db = useDB()
  const nav = useNav()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <div className="page">
      <NavBar title="不让这些号码找到我" />
      <div className="pad">
        <div className="note">用这些号码注册的人，不会在通讯录里匹配到你，添加过你号码的也不会收到你上线的提醒。对方不会知道被你屏蔽了。</div>
        <div className="field">
          <span className="field-prefix">+86</span>
          <input inputMode="numeric" maxLength={11} placeholder="手机号" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
        </div>
        {err && <div className="err">{err}</div>}
        <button
          className="btn primary big"
          disabled={phone.length !== 11 || busy}
          onClick={async () => {
            setBusy(true)
            setErr('')
            try {
              await addBlockedPhone(phone)
              setPhone('')
              nav.toast('已添加')
            } catch (e) {
              setErr((e as ApiError).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          添加
        </button>
        <div className="section-label">
          已屏蔽 · {db.blockedPhones.length}/{BLOCKED_PHONE_LIMIT}
        </div>
        {db.blockedPhones.length === 0 ? (
          <Empty icon="shield" text="还没有屏蔽任何号码" />
        ) : (
          <div className="cell-group">
            {db.blockedPhones.map((p) => (
              <div key={p} className="cell">
                <div className="cell-main">
                  <div className="cell-title">{maskPhone(p)}</div>
                </div>
                <button
                  className="link-btn"
                  onClick={async () => {
                    await removeBlockedPhone(p)
                    nav.toast('已移除')
                  }}
                >
                  移除
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function Viewers() {
  const db = useDB()
  const nav = useNav()
  return (
    <div className="page">
      <NavBar title="谁能看我的主页" />
      <div className="pad">
        <div className="note">你邀请过的人，在邀请期间和评价完成后 90 天内能看你的主页。你可以随时撤回，对方不会收到通知。</div>
        {db.viewers.length === 0 && <Empty icon="lock" text="现在没有熟人能看你的主页" />}
        <div className="cell-group">
          {db.viewers.map((v) => (
            <div key={v.name} className="cell">
              <div className="cell-main">
                <div className="cell-title">{v.name}</div>
                <div className="cell-sub">
                  {v.source}
                  {v.until ? ` · 还剩 ${daysLeft(v.until)} 天` : ' · 邀请进行中'}
                </div>
              </div>
              <button
                className="btn small"
                onClick={async () => {
                  await revokeViewer(v.name)
                  nav.toast('已撤回')
                }}
              >
                撤回
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function MyReviews() {
  const db = useDB()
  const nav = useNav()
  const list = db.reviews.filter((r) => r.authorUserId === db.meId)
  return (
    <div className="page">
      <NavBar title="我写的评价" />
      <div className="list pad">
        <div className="note">只有你自己能看到这个列表，别人不知道你写过哪些评价。</div>
        {list.length === 0 && <Empty icon="book" text="还没有写过评价" />}
        {list.map((r) => (
          <ReviewCard key={r.id} review={r} target={db.users[r.targetUserId]} showTarget mine onOpen={() => nav.push('review', { id: r.id })} />
        ))}
      </div>
    </div>
  )
}

export function Deactivate() {
  const db = useDB()
  const nav = useNav()
  const [ack, setAck] = useState(false)
  if (db.me.deactivateAt)
    return (
      <div className="page">
        <NavBar title="注销账号" />
        <div className="pad center-col">
          <div className="done-ico">⏳</div>
          <div className="ob-h">注销冷静期中</div>
          <div className="muted center">将在 {daysLeft(db.me.deactivateAt)} 天后正式注销。在此之前你可以随时撤销。</div>
          <button
            className="btn primary"
            onClick={async () => {
              await cancelDeactivate()
              nav.toast('已撤销注销')
            }}
          >
            撤销注销
          </button>
        </div>
      </div>
    )
  return (
    <div className="page">
      <NavBar title="注销账号" />
      <div className="pad">
        <div className="note warn">
          <b>注销前请确认：</b>
          <br />· 主页、收到的评价、你写的评价和故事会全部下线
          <br />· <b>同一手机号 180 天内不能重新注册</b>
          <br />· 重新注册后，旧评价和旧画像<b>不会恢复</b>，主页会显示"该手机号曾注销过账号"1 年
          <br />· 提交后有 7 天冷静期，期间可以撤销
        </div>
        <label className="consent">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          <span>我已了解以上内容</span>
        </label>
        <button
          className="btn big danger-fill"
          disabled={!ack}
          onClick={async () => {
            const ok = await nav.confirm({ title: '确定注销？', message: '7 天后正式注销。', ok: '注销', danger: true })
            if (!ok) return
            await requestDeactivate()
            nav.toast('已提交注销申请')
          }}
        >
          申请注销
        </button>
        <div className="muted small center">更换手机号请在「设置 → 账号与设备」中操作，账号和评价会跟着走</div>
      </div>
    </div>
  )
}

export function Rules() {
  return (
    <div className="page">
      <NavBar title="评价规范" />
      <div className="pad rules">
        <h3>可以写</h3>
        <p>你们之间真实发生过的具体事情；你的感受；希望 TA 改进的地方；感谢。</p>
        <h3>不能写</h3>
        <p>性相关描述、身材和外貌羞辱、收入、疾病、真实姓名、工作单位、学校、住址、联系方式、第三人信息、违法犯罪指控（请走报警或司法途径）。</p>
        <h3>不能上传</h3>
        <p>任何裸露或亲密照片（直接封号）；未打码的人脸；能定位到住址或单位的画面；他人证件；未遮挡的聊天截图。</p>
        <h3>被评价者</h3>
        <p>不能删除或隐藏已公开的评价，可以回复一次；回复不能点名或透露评价者身份。认为评价违规可以申诉，每条评价一次。</p>
      </div>
    </div>
  )
}

const PLATFORM_ICON: Record<string, string> = { iOS: 'phone', iPadOS: 'tablet', Android: 'android', Web: 'laptop', 微信小程序: 'mini' }

/** 账号与设备（D28）：手机号是唯一凭证，账号 ID 跨平台不变 */
export function AccountPage() {
  useDB()
  const nav = useNav()
  const acc = currentAccount()
  const dev = currentDevice()
  if (!acc) return null
  const devices = [...acc.devices].sort((a, b) => (a.deviceId === dev.id ? -1 : b.deviceId === dev.id ? 1 : b.lastActiveAt.localeCompare(a.lastActiveAt)))
  return (
    <div className="page">
      <NavBar title="账号与设备" />
      <div className="pad">
        <div className="account-card">
          <div className="muted small">登录手机号（唯一凭证）</div>
          <div className="account-phone">{maskPhone(acc.phone)}</div>
          <div className="muted small">账号 ID：{acc.accountId} · 注册于 {acc.createdAt.slice(0, 10)}</div>
          {acc.phoneChangedAt && <div className="muted small">{relTime(acc.phoneChangedAt)}更换过手机号</div>}
        </div>
        <div className="cell-group">
          <Cell title="更换手机号" sub="换号后账号 ID 不变，评价、画像、邀请都跟着走" onClick={() => nav.push('changePhone')} />
        </div>

        <div className="section-label">已登录的设备 · {devices.length}</div>
        <div className="cell-group">
          {devices.map((x) => (
            <div key={x.deviceId} className="cell">
              <span className="device-ico">
                <Icon name={PLATFORM_ICON[x.platform]} size={30} />
              </span>
              <div className="cell-main">
                <div className="cell-title">
                  {x.name}
                  {x.deviceId === dev.id && <span className="badge-mine">本机</span>}
                </div>
                <div className="cell-sub">
                  {x.platform} · 首次登录 {x.firstLoginAt.slice(0, 10)} · 最近活跃 {relTime(x.lastActiveAt)}
                </div>
              </div>
              {x.deviceId !== dev.id && (
                <button
                  className="btn small"
                  onClick={async () => {
                    const ok = await nav.confirm({ title: `让「${x.name}」下线？`, message: '该设备需要重新用手机号验证码登录。', ok: '下线', danger: true })
                    if (!ok) return
                    await kickDevice(x.deviceId)
                    nav.toast('已下线')
                  }}
                >
                  下线
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="note">
          <b>账号规则</b>
          <br />· 一个手机号只对应一个账号，一个账号只绑定一个手机号
          <br />· 在任何平台用同一个手机号登录，进入的都是同一个账号，数据实时同步
          <br />· 暂不支持微信、Apple 等第三方登录；以后接入时只能作为"绑定到手机号账号"的快捷登录方式
        </div>
      </div>
    </div>
  )
}

export function ChangePhone() {
  const nav = useNav()
  const acc = currentAccount()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  if (!acc) return null
  return (
    <div className="page">
      <NavBar title="更换手机号" />
      <div className="pad">
        <div className="note">
          当前手机号 <b>{maskPhone(acc.phone)}</b>
          <br />
          换绑后用新手机号登录，旧手机号不能再登录这个账号。账号 ID、评价、画像、邀请记录都不变，不能借换号清掉评价。
        </div>
        <div className="field">
          <span className="field-prefix">+86</span>
          <input inputMode="numeric" maxLength={11} placeholder="新手机号" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
        </div>
        {sent && (
          <div className="field">
            <input inputMode="numeric" maxLength={6} placeholder="新手机号收到的验证码" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </div>
        )}
        {err && <div className="err">{err}</div>}
        {!sent ? (
          <button
            className="btn primary big"
            disabled={phone.length !== 11 || busy}
            onClick={async () => {
              setErr('')
              setBusy(true)
              try {
                await sendCode(phone)
                setSent(true)
                nav.toast('验证码已发送')
              } catch (e) {
                setErr((e as ApiError).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            获取验证码
          </button>
        ) : (
          <button
            className="btn primary big"
            disabled={code.length !== 6 || busy}
            onClick={async () => {
              setErr('')
              setBusy(true)
              try {
                await changePhone(phone, code)
                nav.toast('手机号已更换')
                nav.pop()
              } catch (e) {
                setErr((e as ApiError).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            确认更换
          </button>
        )}
      </div>
    </div>
  )
}
