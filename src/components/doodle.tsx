import type { ReactNode } from 'react'

/**
 * 手绘线稿库（参考 grug 与头像参考图）：
 * 统一 100×100 画布、黑色圆头线条、略带抖动，不填色；
 * 颜色由外层色块提供。
 */

const INK = '#1d1b16'

function Svg({ size, children, stroke = 4, title, viewBox = '0 0 100 100' }: { size: number; children: ReactNode; stroke?: number; title?: string; viewBox?: string }) {
  return (
    <svg width={size} height={size} viewBox={viewBox} fill="none" stroke={INK} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={title}>
      {children}
    </svg>
  )
}

/** 小圆点眼睛等需要填色的元素 */
const Dot = ({ cx, cy, r = 3.2 }: { cx: number; cy: number; r?: number }) => <circle cx={cx} cy={cy} r={r} fill={INK} stroke="none" />

// ---------------- 头像 ----------------

export interface AvatarDef {
  key: string
  label: string
  bg: string
  draw: ReactNode
}

/** 色板取自参考图：橄榄、粉、珊瑚、雾蓝、芥末、鼠尾草、奶油紫、陶土 */
export const PALETTE = {
  olive: '#C9C38A',
  oliveDeep: '#6E6A22',
  pink: '#F7949C',
  coral: '#EE7E58',
  blue: '#8FAEC4',
  mustard: '#E8C15A',
  sage: '#A9C3A0',
  lilac: '#C7B6DD',
  clay: '#D99A78',
  cream: '#F1E2D6',
}

export const AVATAR_DEFS: AvatarDef[] = [
  {
    key: 'girl',
    label: '卷发女孩',
    bg: PALETTE.olive,
    draw: (
      <>
        <path d="M30 52c-2-16 8-28 21-28s23 11 21 27" />
        <path d="M33 50c2 15 9 24 18 24s17-9 18-24" />
        <path d="M34 42c8-1 15-7 18-14 3 7 9 12 17 13" />
        <path d="M30 52c-6 4-5 11-1 14-4 3-3 9 1 11" />
        <path d="M71 51c6 4 5 11 1 14 4 3 3 9-1 11" />
        <path d="M43 55q3-3 6 0M53 55q3-3 6 0" />
        <path d="M45 64q6 5 12 0" />
      </>
    ),
  },
  {
    key: 'flower',
    label: '小花',
    bg: PALETTE.pink,
    draw: (
      <>
        <path d="M36 40c-4-12 6-18 12-10 2-10 14-10 15 0 7-7 16 0 11 10-4 9-12 12-19 12s-16-3-19-12z" />
        <path d="M55 52v14" />
        <path d="M54 66c-8-6-20-5-22 2s12 9 22-2z" />
        <path d="M56 66c8-6 20-5 22 2s-12 9-22-2z" />
      </>
    ),
  },
  {
    key: 'dog',
    label: '小狗',
    bg: PALETTE.oliveDeep,
    draw: (
      <>
        <path d="M30 44c0-14 9-20 20-20s20 6 20 20v10c0 13-9 20-20 20s-20-7-20-20z" />
        <path d="M32 34c-9-4-18 4-15 14 2 7 8 8 12 4" />
        <path d="M68 34c9-4 18 4 15 14-2 7-8 8-12 4" />
        <Dot cx={42} cy={50} />
        <Dot cx={58} cy={50} />
        <path d="M47 57h6l-3 3z" fill={INK} />
        <path d="M44 63q6 4 12 0" />
      </>
    ),
  },
  {
    key: 'cat',
    label: '小猫',
    bg: PALETTE.coral,
    draw: (
      <>
        <path d="M28 46l2-20 13 11c5-1 9-1 14 0l13-11 2 20" />
        <path d="M28 46c0 18 10 28 22 28s22-10 22-28" />
        <Dot cx={41} cy={52} />
        <Dot cx={59} cy={52} />
        <path d="M47 59q3 3 6 0" />
        <path d="M22 57l11 2M22 64l11-1M78 57l-11 2M78 64l-11-1" />
      </>
    ),
  },
  {
    key: 'boy',
    label: '短发男孩',
    bg: PALETTE.blue,
    draw: (
      <>
        <path d="M31 50c0-15 8-24 19-24s19 9 19 24" />
        <path d="M31 50c0 15 8 24 19 24s19-9 19-24" />
        <path d="M31 44c4-8 9-10 14-7 2-6 9-8 13-4 5-3 11 1 11 9" />
        <Dot cx={43} cy={53} />
        <Dot cx={57} cy={53} />
        <path d="M46 63h8" />
        <path d="M29 52c-4 0-5 7 0 8M71 52c4 0 5 7 0 8" />
      </>
    ),
  },
  {
    key: 'bunny',
    label: '小兔',
    bg: PALETTE.lilac,
    draw: (
      <>
        <path d="M38 40c-6-12-6-24 0-24s8 12 6 23" />
        <path d="M62 40c6-12 6-24 0-24s-8 12-6 23" />
        <path d="M28 58c0-12 10-20 22-20s22 8 22 20-10 18-22 18-22-6-22-18z" />
        <Dot cx={41} cy={56} />
        <Dot cx={59} cy={56} />
        <path d="M46 63q4 4 8 0M50 63v-2" />
      </>
    ),
  },
  {
    key: 'bear',
    label: '小熊',
    bg: PALETTE.clay,
    draw: (
      <>
        <circle cx="31" cy="32" r="8" />
        <circle cx="69" cy="32" r="8" />
        <path d="M26 52c0-15 11-24 24-24s24 9 24 24-11 22-24 22-24-7-24-22z" />
        <Dot cx={41} cy={50} />
        <Dot cx={59} cy={50} />
        <ellipse cx="50" cy="61" rx="8" ry="6" />
        <Dot cx={50} cy={59} r={2.6} />
      </>
    ),
  },
  {
    key: 'moon',
    label: '月亮',
    bg: PALETTE.mustard,
    draw: (
      <>
        <path d="M60 22c-18 2-30 16-28 32s16 26 32 22c-12-4-20-15-19-28 1-11 7-20 15-26z" />
        <path d="M45 50q2-2 4 0" />
        <path d="M43 60q4 3 7 0" />
        <path d="M72 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
      </>
    ),
  },
  {
    key: 'cloud',
    label: '云朵',
    bg: PALETTE.blue,
    draw: (
      <>
        <path d="M26 64c-8 0-11-12-2-15 0-10 11-14 17-8 3-11 20-12 23 0 9-3 16 6 12 13 6 3 4 10-2 10z" />
        <Dot cx={42} cy={56} />
        <Dot cx={58} cy={56} />
        <path d="M46 62q4 3 8 0" />
      </>
    ),
  },
  {
    key: 'cactus',
    label: '仙人掌',
    bg: PALETTE.sage,
    draw: (
      <>
        <path d="M42 76V32c0-10 16-10 16 0v44" />
        <path d="M42 54H33c-5 0-6-5-6-10v-6" />
        <path d="M58 48h9c5 0 6-5 6-10v-6" />
        <path d="M34 76h32" />
        <Dot cx={47} cy={42} r={2.6} />
        <Dot cx={53} cy={42} r={2.6} />
        <path d="M47 48q3 2 6 0" />
      </>
    ),
  },
  {
    key: 'fish',
    label: '小鱼',
    bg: PALETTE.pink,
    draw: (
      <>
        <path d="M22 50c10-14 32-18 46 0-14 18-36 14-46 0z" />
        <path d="M68 50l12-10v20z" />
        <Dot cx={34} cy={47} />
        <path d="M44 42q4 8 0 16" />
      </>
    ),
  },
  {
    key: 'mushroom',
    label: '蘑菇',
    bg: PALETTE.coral,
    draw: (
      <>
        <path d="M24 50c0-16 12-26 26-26s26 10 26 26z" />
        <path d="M38 50v18c0 5 4 8 12 8s12-3 12-8V50" />
        <circle cx="38" cy="38" r="4" />
        <circle cx="58" cy="34" r="3" />
        <Dot cx={45} cy={60} r={2.6} />
        <Dot cx={55} cy={60} r={2.6} />
      </>
    ),
  },
]

/** 匿名发布专用：一张眼罩面具，深色底（D27） */
export const ANON_DEF: AvatarDef = {
  key: 'anon',
  label: '匿名',
  bg: '#3a3630',
  draw: (
    <g stroke={PALETTE.cream}>
      <path d="M18 42c10-8 54-8 64 0-1 16-12 22-22 16-5-3-9-6-10-6s-5 3-10 6c-10 6-21 0-22-16z" fill={PALETTE.mustard} stroke="#1d1b16" />
      <circle cx="37" cy="47" r="5" fill="#1d1b16" stroke="none" />
      <circle cx="63" cy="47" r="5" fill="#1d1b16" stroke="none" />
      <path d="M40 72q10 6 20 0" />
    </g>
  ),
}

export function avatarDef(key: string) {
  return AVATAR_DEFS.find((a) => a.key === key) || AVATAR_DEFS[0]
}

/** 头像：色块 + 手绘线稿，形状是圆角方块（参考图卡片形态）。画布裁到中间 76×76，让线稿撑满色块 */
export function Doodle({ k, size = 40, anon }: { k: string; size?: number; anon?: boolean }) {
  const def = anon ? ANON_DEF : avatarDef(k)
  const stroke = size < 36 ? 5 : size < 60 ? 4 : 3.4
  return (
    <div className="doodle-avatar" style={{ width: size, height: size, background: def.bg, borderRadius: size * 0.32 }} title={def.label}>
      <Svg size={size} stroke={stroke} viewBox="12 12 76 76">
        {def.draw}
      </Svg>
    </div>
  )
}

// ---------------- UI 图标（底栏、按钮、提示） ----------------

const ICONS: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M18 50l32-28 32 28" />
      <path d="M26 44v34h48V44" />
      <path d="M44 78V60h12v18" />
    </>
  ),
  letter: (
    <>
      <path d="M16 30h68v44H16z" />
      <path d="M16 30l34 26 34-26" />
      <path d="M50 66c-6-6-10-8-10-12 0-3 4-5 10 0 6-5 10-3 10 0 0 4-4 6-10 12z" fill="#1d1b16" />
    </>
  ),
  bell: (
    <>
      <path d="M30 66V48c0-12 9-22 20-22s20 10 20 22v18l6 6H24z" />
      <path d="M44 80q6 6 12 0" />
      <path d="M50 20v6" />
    </>
  ),
  me: (
    <>
      <circle cx="50" cy="36" r="14" />
      <path d="M22 82c2-16 14-24 28-24s26 8 28 24" />
    </>
  ),
  pen: (
    <>
      <path d="M26 74l6-18 34-34 12 12-34 34z" />
      <path d="M60 28l12 12" />
      <path d="M22 82h56" />
    </>
  ),
  gear: (
    <>
      <circle cx="50" cy="50" r="12" />
      <path d="M50 18v10M50 72v10M18 50h10M72 50h10M27 27l7 7M66 66l7 7M27 73l7-7M66 34l7-7" />
    </>
  ),
  lock: (
    <>
      <path d="M28 46h44v34H28z" />
      <path d="M36 46V36c0-9 6-14 14-14s14 5 14 14v10" />
      <path d="M50 58v10" />
    </>
  ),
  link: (
    <>
      <path d="M44 56l12-12" />
      <path d="M40 46l-8 8c-6 6-6 14 0 18s12 4 18-2l8-8" />
      <path d="M60 54l8-8c6-6 6-14 0-18s-12-4-18 2l-8 8" />
    </>
  ),
  book: (
    <>
      <path d="M50 30c-8-6-20-8-32-6v52c12-2 24 0 32 6 8-6 20-8 32-6V24c-12-2-24 0-32 6z" />
      <path d="M50 30v52" />
    </>
  ),
  contacts: (
    <>
      <path d="M24 18h52v66H24z" />
      <circle cx="50" cy="42" r="9" />
      <path d="M36 68c2-8 8-12 14-12s12 4 14 12" />
      <path d="M18 32h8M18 50h8M18 68h8" />
    </>
  ),
  bulb: (
    <>
      <path d="M36 58c-8-6-10-14-8-22 3-10 12-14 22-14s19 4 22 14c2 8 0 16-8 22v8H36z" />
      <path d="M40 76h20M44 84h12" />
    </>
  ),
  warn: (
    <>
      <path d="M50 18l34 60H16z" />
      <path d="M50 42v16" />
      <Dot cx={50} cy={67} r={3.5} />
    </>
  ),
  check: (
    <>
      <circle cx="50" cy="50" r="32" />
      <path d="M34 50l11 11 21-22" />
    </>
  ),
  hourglass: (
    <>
      <path d="M30 18h40M30 82h40" />
      <path d="M34 18c0 18 32 18 32 32S34 64 34 82" />
      <path d="M66 18c0 18-32 18-32 32s32 14 32 32" />
    </>
  ),
  key: (
    <>
      <circle cx="34" cy="50" r="14" />
      <path d="M48 50h34M72 50v12M62 50v8" />
    </>
  ),
  chart: (
    <>
      <path d="M18 80h64" />
      <path d="M28 80V56M44 80V40M60 80V48M76 80V26" />
    </>
  ),
  clock: (
    <>
      <circle cx="50" cy="50" r="32" />
      <path d="M50 30v20l14 8" />
    </>
  ),
  shield: (
    <>
      <path d="M50 16l30 10v22c0 18-12 30-30 36-18-6-30-18-30-36V26z" />
      <path d="M38 50l9 9 16-18" />
    </>
  ),
  chat: (
    <>
      <path d="M18 26h64v40H44l-16 14V66H18z" />
      <path d="M32 46h36" />
    </>
  ),
  sprout: (
    <>
      <path d="M50 82V50" />
      <path d="M50 54c-14 0-24-8-24-22 14 0 24 8 24 22z" />
      <path d="M50 46c0-14 10-22 24-22 0 14-10 22-24 22z" />
    </>
  ),
  inbox: (
    <>
      <path d="M18 56l10-32h44l10 32v24H18z" />
      <path d="M18 56h20q2 10 12 10t12-10h20" />
    </>
  ),
  dice: (
    <>
      <path d="M22 22h56v56H22z" />
      <Dot cx={36} cy={36} r={4} />
      <Dot cx={50} cy={50} r={4} />
      <Dot cx={64} cy={64} r={4} />
    </>
  ),
  phone: (
    <>
      <path d="M32 14h36v72H32z" />
      <path d="M44 76h12" />
    </>
  ),
  tablet: (
    <>
      <path d="M22 16h56v68H22z" />
      <path d="M44 76h12" />
    </>
  ),
  laptop: (
    <>
      <path d="M24 26h52v36H24z" />
      <path d="M14 72h72" />
    </>
  ),
  android: (
    <>
      <path d="M28 46h44v30H28z" />
      <path d="M28 44c0-12 10-20 22-20s22 8 22 20" />
      <path d="M36 22l-4-6M64 22l4-6" />
      <Dot cx={41} cy={35} r={3} />
      <Dot cx={59} cy={35} r={3} />
    </>
  ),
  mini: (
    <>
      <circle cx="38" cy="44" r="16" />
      <circle cx="62" cy="56" r="16" />
    </>
  ),
  compass: (
    <>
      <circle cx="50" cy="50" r="32" />
      <path d="M60 40l-6 20-14 0 6-20z" />
    </>
  ),
}

export function Icon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  return (
    <span className="doodle-icon" style={{ width: size, height: size }}>
      <Svg size={size} stroke={size <= 20 ? 9 : size <= 28 ? 7.5 : size <= 40 ? 6 : 4.5}>
        {ICONS[name] ?? ICONS.sprout}
      </Svg>
    </span>
  )
}

// ---------------- 表态图标 ----------------

export const REACTION_ICONS: Record<string, ReactNode> = {
  // 抱抱：两只手臂环抱的小人
  hug: (
    <>
      <circle cx="50" cy="34" r="12" />
      <path d="M30 82c0-18 8-28 20-28s20 10 20 28" />
      <path d="M22 54c10 10 20 14 28 14s18-4 28-14" />
    </>
  ),
  // 皱眉：眉头下压、嘴角向下
  frown: (
    <>
      <circle cx="50" cy="50" r="32" />
      <path d="M34 38l10 5M66 38l-10 5" />
      <Dot cx={40} cy={50} />
      <Dot cx={60} cy={50} />
      <path d="M40 68q10-8 20 0" />
    </>
  ),
  // 我也是：举手
  metoo: (
    <>
      <circle cx="42" cy="44" r="12" />
      <path d="M24 82c0-14 8-22 18-22s18 8 18 22" />
      <path d="M56 62l12-30" />
      <path d="M64 30c0-6 10-6 10 0" />
    </>
  ),
  // 酸了：一颗柠檬（两端尖），旁边一滴酸水
  sour: (
    <>
      <path d="M14 52c6-18 22-28 38-26 14 2 26 10 34 22-6 18-22 28-38 26-14-2-26-10-34-22z" fill="#F3E07A" />
      <path d="M10 54l6-2M84 46l6-2" />
      <path d="M34 50q16-12 34 0" />
      <path d="M78 14c-4 6-4 10 0 12 4-2 4-6 0-12z" />
    </>
  ),
  // 红旗
  red: (
    <>
      <path d="M30 86V16" />
      <path d="M30 20c14-6 22 6 40 0v30c-18 6-26-6-40 0z" fill="#E4573E" />
    </>
  ),
  // 绿旗
  green: (
    <>
      <path d="M30 86V16" />
      <path d="M30 20c14-6 22 6 40 0v30c-18 6-26-6-40 0z" fill="#7FB069" />
    </>
  ),
  // 学到了：翻开的书 + 小星
  learned: (
    <>
      <path d="M50 36c-8-6-20-8-30-6v46c10-2 22 0 30 6 8-6 20-8 30-6V30c-10-2-22 0-30 6z" />
      <path d="M50 36v46" />
      <path d="M50 12l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
    </>
  ),
  // 吃瓜：一角西瓜
  melon: (
    <>
      <path d="M16 40h68c0 20-16 36-34 36S16 60 16 40z" />
      <path d="M24 44c2 14 12 24 26 24s24-10 26-24" />
      <Dot cx={38} cy={52} r={2.6} />
      <Dot cx={50} cy={58} r={2.6} />
      <Dot cx={62} cy={52} r={2.6} />
    </>
  ),
}

export function ReactionIcon({ k, size = 22 }: { k: string; size?: number }) {
  return (
    <span className="doodle-icon" style={{ width: size, height: size }}>
      <Svg size={size} stroke={size <= 20 ? 9 : size <= 30 ? 6.5 : 5}>
        {REACTION_ICONS[k]}
      </Svg>
    </span>
  )
}

// ---------------- 配图插画（原型里代替真实照片） ----------------

export const PICTURES: Record<string, ReactNode> = {
  noodle: (
    <>
      <path d="M18 50h64c0 16-14 28-32 28S18 66 18 50z" />
      <path d="M30 50c0-12 6-20 6-30M44 50c0-12 4-20 4-30M58 50c0-12 6-20 6-30" />
      <path d="M62 18l20 26" />
    </>
  ),
  card: (
    <>
      <path d="M18 30h64v44H18z" />
      <path d="M18 30l32 24 32-24" />
    </>
  ),
  map: (
    <>
      <path d="M16 26l22-8 24 8 22-8v56l-22 8-24-8-22 8z" />
      <path d="M38 18v56M62 26v56" />
    </>
  ),
  // 早饭：一个牛角包
  bread: (
    <>
      <path d="M14 62c4-20 20-34 36-34s32 14 36 34c-8 6-18 2-22-4-4 8-24 8-28 0-4 6-14 10-22 4z" />
      <path d="M38 34l6 24M50 30v28M62 34l-6 24" />
    </>
  ),
  train: (
    <>
      <path d="M28 18h44c6 0 8 4 8 10v34c0 6-4 10-10 10H30c-6 0-10-4-10-10V28c0-6 2-10 8-10z" />
      <path d="M20 46h60" />
      <circle cx="34" cy="60" r="4" />
      <circle cx="66" cy="60" r="4" />
      <path d="M32 72l-8 12M68 72l8 12" />
    </>
  ),
  car: (
    <>
      <path d="M14 62V50l10-16h40l14 16h8v12z" />
      <circle cx="30" cy="64" r="8" />
      <circle cx="70" cy="64" r="8" />
    </>
  ),
  phone: ICONS.phone,
  book: ICONS.book,
  plane: (
    <>
      <path d="M16 56l68-30-24 52-12-18z" />
      <path d="M48 60l36-34" />
    </>
  ),
  bricks: (
    <>
      <path d="M18 44h64v32H18z" />
      <circle cx="34" cy="38" r="6" />
      <circle cx="66" cy="38" r="6" />
    </>
  ),
  chat: ICONS.chat,
  cake: (
    <>
      <path d="M22 48h56v30H22z" />
      <path d="M22 60q7 6 14 0t14 0 14 0 14 0" />
      <path d="M50 48V32" />
      <path d="M50 26c-4-4 0-10 0-10s4 6 0 10z" />
    </>
  ),
  couple: (
    <>
      <circle cx="36" cy="34" r="10" />
      <circle cx="64" cy="34" r="10" />
      <path d="M20 80c0-16 8-26 16-26s16 10 16 26M48 80c0-16 8-26 16-26s16 10 16 26" />
    </>
  ),
  station: (
    <>
      <path d="M14 76h72" />
      <path d="M22 76V40h56v36" />
      <path d="M22 40l28-18 28 18" />
      <path d="M40 76V56h20v20" />
    </>
  ),
  sunset: (
    <>
      <path d="M14 64h72" />
      <path d="M28 64c0-12 10-22 22-22s22 10 22 22" />
      <path d="M22 76h56M32 86h36" />
    </>
  ),
  ticket: (
    <>
      <path d="M16 34h68v10c-6 0-6 12 0 12v10H16V56c6 0 6-12 0-12z" />
      <path d="M58 34v32" strokeDasharray="4 6" />
    </>
  ),
  house: ICONS.home,
}

export function Picture({ k, size = 46 }: { k: string; size?: number }) {
  return (
    <Svg size={size} stroke={4.5}>
      {PICTURES[k] ?? PICTURES.card}
    </Svg>
  )
}

/** 首页"手绘"装饰线：标题下方的一笔波浪线 */
export function Squiggle({ width = 80, color = INK }: { width?: number; color?: string }) {
  return (
    <svg width={width} height="10" viewBox="0 0 80 10" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round">
      <path d="M2 6c8-6 14 4 22-1s14-5 22 0 14 4 22-1 8-3 10-1" />
    </svg>
  )
}
