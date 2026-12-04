import { useState } from 'react'
import { AGE_RANGES, AVATARS, CITIES, pick, randomNickname } from '../data/constants'
import { currentDevice, finishOnboarding, login, sendCode, useDB, validateNickname } from '../api/mock'
import { Avatar, Switch } from '../components/ui'
import { useNav } from '../nav'
import { Icon } from '../components/doodle'

type Step = 'welcome' | 'phone' | 'consent' | 'discover' | 'nickname' | 'basic'

export default function Onboarding() {
  const nav = useNav()
  const db = useDB()
  // 已登录但没走完引导（例如中途退出 App）：直接从协议页继续
  const [step, setStep] = useState<Step>(db.meId ? 'consent' : 'welcome')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [isNew, setIsNew] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [agree, setAgree] = useState({ age: false, terms: false, sensitive: false })
  const [discoverable, setDiscoverable] = useState(true)
  const [nickname, setNickname] = useState(randomNickname())
  const [custom, setCustom] = useState(false)
  const [avatar, setAvatar] = useState(pick(AVATARS))
  const [gender, setGender] = useState<'男' | '女' | '不展示'>('不展示')
  const [ageRange, setAgeRange] = useState('25-29')
  const [city, setCity] = useState('上海')
  const [bio, setBio] = useState('')

  const nickErr = validateNickname(nickname)

  if (step === 'welcome')
    return (
      <div className="ob ob-welcome">
        <div className="ob-welcome-art">
          <Avatar user={{ avatar: 'girl' }} size={92} />
          <Avatar user={{ avatar: 'dog' }} size={92} />
          <Avatar user={{ avatar: 'flower' }} size={92} />
        </div>
        <div className="ob-logo">前任说</div>
        <div className="ob-slogan">听听 TA 们怎么说你</div>
        <div className="ob-points">
          <div>
            <Icon name="letter" size={26} />
            邀请前任，听一句真心话
          </div>
          <div>
            <Icon name="compass" size={26} />8 个维度，看见亲密关系里的自己
          </div>
          <div>
            <Icon name="lock" size={26} />
            全程匿名昵称，对公众匿名
          </div>
        </div>
        <button className="btn primary big" onClick={() => setStep('phone')}>
          手机号登录 / 注册
        </button>
        <div className="ob-foot muted small">仅限 18 岁以上用户使用</div>
      </div>
    )

  if (step === 'phone')
    return (
      <div className="ob">
        <div className="ob-h">输入手机号</div>
        <div className="ob-sub">手机号就是你的账号。在 iPhone、iPad、安卓或网页上，用同一个手机号登录，看到的都是同一个账号。未注册的手机号验证后自动注册。</div>
        <div className="field">
          <span className="field-prefix">+86</span>
          <input inputMode="numeric" maxLength={11} placeholder="手机号" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
        </div>
        {sent && (
          <div className="field">
            <input inputMode="numeric" maxLength={6} placeholder="6 位验证码" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
          </div>
        )}
        {sent && <div className="muted small">{isNew ? '这个手机号还没有账号，验证后会新建一个' : '欢迎回来，验证后登录你的账号'}</div>}
        {err && <div className="err">{err}</div>}
        {!sent ? (
          <button
            className="btn primary big"
            disabled={phone.length !== 11 || busy}
            onClick={async () => {
              setErr('')
              setBusy(true)
              try {
                const r = await sendCode(phone)
                setIsNew(r.isNewAccount)
                setSent(true)
                nav.toast('验证码已发送（原型固定为 123456）')
              } catch (e) {
                setErr((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? '发送中…' : '获取验证码'}
          </button>
        ) : (
          <button
            className="btn primary big"
            disabled={code.length !== 6 || busy}
            onClick={async () => {
              setErr('')
              setBusy(true)
              try {
                const r = await login(phone, code)
                if (r.isNew) setStep('consent')
                else nav.toast(`已在${currentDevice().name}登录`)
              } catch (e) {
                setErr((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? '登录中…' : '登录'}
          </button>
        )}
        <div className="ob-tip muted small">
          演示：13812345678 是有数据的老账号；13900000000 注销未满 180 天；13700000000 注销已满 180 天（可重新注册，主页会挂标记）；其他号码会新建账号
        </div>
      </div>
    )

  if (step === 'consent')
    return (
      <div className="ob">
        <div className="ob-h">开始之前</div>
        <div className="ob-sub">请阅读并同意以下内容</div>
        <div className="consent-list">
          <label className="consent">
            <input type="checkbox" checked={agree.age} onChange={(e) => setAgree({ ...agree, age: e.target.checked })} />
            <span>我已年满 18 周岁</span>
          </label>
          <label className="consent">
            <input type="checkbox" checked={agree.terms} onChange={(e) => setAgree({ ...agree, terms: e.target.checked })} />
            <span>
              同意<a>《用户协议》</a>、<a>《隐私政策》</a>和<a>《评价规范》</a>
            </span>
          </label>
          <label className="consent">
            <input type="checkbox" checked={agree.sensitive} onChange={(e) => setAgree({ ...agree, sensitive: e.target.checked })} />
            <span>
              单独同意处理<b>敏感个人信息</b>：你的交往经历和收到的情感评价会被存储并展示在你的匿名主页上
            </span>
          </label>
        </div>
        <div className="note">
          <b>评价规范要点</b>
          <br />
          · 你邀请别人评价后，评价公开后<b>不能删除或隐藏</b>，你可以回复一次
          <br />· 禁止真实姓名、单位、学校、住址、联系方式、性相关内容、亲密照片
        </div>
        <button className="btn primary big" disabled={!agree.age || !agree.terms || !agree.sensitive} onClick={() => setStep('discover')}>
          同意并继续
        </button>
      </div>
    )

  if (step === 'discover')
    return (
      <div className="ob">
        <div className="ob-illus">
          <Icon name="contacts" size={64} />
        </div>
        <div className="ob-h">可以通过手机号找到我</div>
        <div className="ob-sub">通讯录里存了你手机号的人，会看到"你也在前任说"，并可以邀请你评价 TA。</div>
        <div className="cell-group">
          <div className="cell">
            <div className="cell-main">
              <div className="cell-title">可以通过手机号找到我</div>
              <div className="cell-sub">你可以随时在「我的 → 隐私设置」里关闭</div>
            </div>
            <Switch on={discoverable} onChange={setDiscoverable} />
          </div>
        </div>
        <div className="note">
          熟人只会看到你在他通讯录里的名字，<b>看不到你的匿名昵称，也进不了你的主页</b>。只有你主动邀请的人，才能看到你的主页。
        </div>
        <button className="btn primary big" onClick={() => setStep('nickname')}>
          继续
        </button>
      </div>
    )

  if (step === 'nickname')
    return (
      <div className="ob">
        <div className="ob-h">你的匿名昵称</div>
        <div className="ob-sub">在前任说里，所有人都只看到这个昵称</div>
        <div className="nick-preview">
          <Avatar user={{ avatar }} size={96} />
          {!custom ? (
            <div className="nick-name">{nickname}</div>
          ) : (
            <input className="nick-input" value={nickname} maxLength={12} onChange={(e) => setNickname(e.target.value)} autoFocus />
          )}
          {custom && nickErr && <div className="err">{nickErr}</div>}
          {custom && <div className="muted small">建议不要用你在其他平台常用的名字，以免被熟人认出</div>}
        </div>
        <div className="nick-actions">
          <button
            className="btn"
            onClick={() => {
              setCustom(false)
              setNickname(randomNickname())
              setAvatar(pick(AVATARS.filter((x) => x !== avatar)))
            }}
          >
            <Icon name="dice" size={18} /> 换一个
          </button>
          <button className="btn" onClick={() => setCustom(true)}>
            <Icon name="pen" size={18} /> 自定义
          </button>
        </div>
        <div className="section-label">选一个头像</div>
        <div className="avatar-pick">
          {AVATARS.map((a) => (
            <button key={a} className={'avatar-opt' + (a === avatar ? ' on' : '')} onClick={() => setAvatar(a)}>
              <Avatar user={{ avatar: a }} size={44} />
            </button>
          ))}
        </div>
        <div className="muted small center">系统为你画的头像，不支持上传真人照片</div>
        <button className="btn primary big" disabled={!!nickErr} onClick={() => setStep('basic')}>
          就用这个
        </button>
      </div>
    )

  return (
    <div className="ob">
      <div className="ob-h">简单介绍一下</div>
      <div className="ob-sub">这些信息会展示在你的匿名主页上</div>
      <div className="form-row">
        <span>性别</span>
        <div className="chips">
          {(['女', '男', '不展示'] as const).map((g) => (
            <button key={g} className={'chip' + (gender === g ? ' on' : '')} onClick={() => setGender(g)}>
              {g}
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
      <div className="form-row col">
        <span>一句话介绍（选填）</span>
        <input className="text-input" maxLength={30} placeholder="比如：慢慢学会好好说再见" value={bio} onChange={(e) => setBio(e.target.value)} />
      </div>
      <button
        className="btn primary big"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await finishOnboarding({ nickname: nickname.trim(), avatar, discoverable, gender, ageRange, city, bio })
          nav.toast('欢迎来到前任说')
        }}
      >
        {busy ? '请稍候…' : '进入前任说'}
      </button>
    </div>
  )
}
