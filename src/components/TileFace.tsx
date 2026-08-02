/**
 * 牌の表面をSVGで描く。画像を持たずに済むよう、図柄はすべてパスと図形で組む。
 * 座標系は 60 x 84 の viewBox 内、牌面として使うのは x:6〜54 / y:8〜76 あたり。
 */
import { CHUN, HAKU, HATSU, isRed, rankOf, suitOf, type Tile } from '../core/tile'

const KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
const HONOR_CHAR = ['', '東', '南', '西', '北', '', '發', '中']

const INK = '#2b2b2b'
const RED = '#c0392b'
const GREEN = '#1f7a45'
const BLUE = '#1f5fa8'

/** 筒子の丸の中心座標。索子のグリッドとしても使い回す。 */
const PIN_LAYOUT: Record<number, [number, number][]> = {
  1: [[30, 42]],
  2: [
    [30, 26],
    [30, 58],
  ],
  3: [
    [17, 22],
    [30, 42],
    [43, 62],
  ],
  4: [
    [19, 26],
    [41, 26],
    [19, 58],
    [41, 58],
  ],
  5: [
    [18, 24],
    [42, 24],
    [30, 42],
    [18, 60],
    [42, 60],
  ],
  6: [
    [19, 22],
    [41, 22],
    [19, 42],
    [41, 42],
    [19, 62],
    [41, 62],
  ],
  7: [
    [17, 16],
    [30, 24],
    [43, 32],
    [19, 50],
    [41, 50],
    [19, 68],
    [41, 68],
  ],
  8: [
    [19, 18],
    [41, 18],
    [19, 34],
    [41, 34],
    [19, 50],
    [41, 50],
    [19, 66],
    [41, 66],
  ],
  9: [
    [17, 20],
    [30, 20],
    [43, 20],
    [17, 42],
    [30, 42],
    [43, 42],
    [17, 64],
    [30, 64],
    [43, 64],
  ],
}

/** 索子の竹の配置。8索だけは伝統に倣って末広がりに並べる。 */
const SOU_LAYOUT: Record<number, [number, number][]> = {
  ...PIN_LAYOUT,
  8: [
    [22, 18],
    [38, 18],
    [24, 36],
    [36, 36],
    [22, 54],
    [38, 54],
    [20, 70],
    [40, 70],
  ],
}

function pinDotColor(rank: number, index: number, red: boolean): string {
  // 赤ドラは丸を全部赤くして一目で分かるようにする。
  if (red) return RED
  // 1筒は赤青の二重丸、5筒は中央が赤、それ以外は青を基調にする。
  if (rank === 5 && index === 2) return RED
  if (rank === 7 && index < 3) return GREEN
  return BLUE
}

function PinFace({ rank, red }: { rank: number; red: boolean }) {
  if (rank === 1) {
    return (
      <g>
        <circle cx={30} cy={42} r={15} fill={BLUE} />
        <circle cx={30} cy={42} r={10} fill="#f7f3e8" />
        <circle cx={30} cy={42} r={6} fill={RED} />
        <circle cx={30} cy={42} r={2.4} fill="#f7f3e8" />
      </g>
    )
  }
  const dots = PIN_LAYOUT[rank] ?? []
  const r = rank >= 8 ? 6.4 : rank >= 6 ? 7.2 : 8
  return (
    <g>
      {dots.map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r} fill={pinDotColor(rank, i, red)} />
          <circle cx={cx} cy={cy} r={r * 0.42} fill="#f7f3e8" />
        </g>
      ))}
    </g>
  )
}

/** 索子の竹一本。中心座標を受けて縦向きに描く。 */
function Bamboo({ cx, cy, h, color }: { cx: number; cy: number; h: number; color: string }) {
  const w = h * 0.38
  return (
    <g>
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={w / 2} fill={color} />
      <rect x={cx - w / 2 - 1.2} y={cy - h * 0.12} width={w + 2.4} height={h * 0.24} rx={1} fill="#f7f3e8" />
      <rect x={cx - w / 2} y={cy - h * 0.08} width={w} height={h * 0.16} fill={color} />
    </g>
  )
}

/** 1索の孔雀。細部は追わず、鳥だと分かるシルエットに寄せる。 */
function PeacockFace() {
  return (
    <g>
      <path d="M30 14 C22 22 20 32 24 40 C26 44 28 48 28 54 L32 54 C32 48 34 44 36 40 C40 32 38 22 30 14 Z" fill={GREEN} />
      <circle cx={30} cy={19} r={4.2} fill={RED} />
      <circle cx={30} cy={19} r={1.6} fill="#f7f3e8" />
      <path d="M30 54 C24 58 20 64 21 72 C25 68 27 66 30 65 C33 66 35 68 39 72 C40 64 36 58 30 54 Z" fill={GREEN} />
      <path d="M24 40 C18 44 15 52 17 60" stroke={GREEN} strokeWidth={2} fill="none" strokeLinecap="round" />
      <path d="M36 40 C42 44 45 52 43 60" stroke={GREEN} strokeWidth={2} fill="none" strokeLinecap="round" />
    </g>
  )
}

function SouFace({ rank, red }: { rank: number; red: boolean }) {
  if (rank === 1) return <PeacockFace />
  const spots = SOU_LAYOUT[rank] ?? []
  const h = rank >= 8 ? 15 : rank >= 6 ? 17 : 20
  return (
    <g>
      {spots.map(([cx, cy], i) => (
        <Bamboo key={i} cx={cx} cy={cy} h={h} color={red || (rank === 5 && i === 2) ? RED : GREEN} />
      ))}
    </g>
  )
}

function ManFace({ rank, red }: { rank: number; red: boolean }) {
  return (
    <g>
      <text
        x={30}
        y={34}
        textAnchor="middle"
        fontSize={30}
        fontFamily="'Hiragino Mincho ProN', 'Yu Mincho', serif"
        fill={red ? RED : INK}
      >
        {KANJI[rank]}
      </text>
      <text
        x={30}
        y={70}
        textAnchor="middle"
        fontSize={26}
        fontFamily="'Hiragino Mincho ProN', 'Yu Mincho', serif"
        fill={RED}
      >
        萬
      </text>
    </g>
  )
}

function HonorFace({ rank }: { rank: number }) {
  // 白は文字を持たず、青い枠だけで表す。
  if (rank === HAKU) {
    return (
      <g>
        <rect x={14} y={17} width={32} height={50} rx={3} fill="none" stroke={BLUE} strokeWidth={2.4} />
        <rect x={18} y={21} width={24} height={42} rx={2} fill="none" stroke={BLUE} strokeWidth={1} />
      </g>
    )
  }
  return (
    <text
      x={30}
      y={58}
      textAnchor="middle"
      fontSize={40}
      fontFamily="'Hiragino Mincho ProN', 'Yu Mincho', serif"
      fill={rank === HATSU ? GREEN : rank === CHUN ? RED : INK}
    >
      {HONOR_CHAR[rank]}
    </text>
  )
}

export function TileFace({ tile }: { tile: Tile }) {
  const suit = suitOf(tile)
  const rank = rankOf(tile)
  const red = isRed(tile)
  if (suit === 'm') return <ManFace rank={rank} red={red} />
  if (suit === 'p') return <PinFace rank={rank} red={red} />
  if (suit === 's') return <SouFace rank={rank} red={red} />
  return <HonorFace rank={rank} />
}
