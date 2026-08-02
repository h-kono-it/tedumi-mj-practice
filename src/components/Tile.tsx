import type { CSSProperties, ReactNode } from 'react'
import { tileName, type Tile as TileType } from '../core/tile'
import { TileFace } from './TileFace'
import styles from './Tile.module.css'

export type TileMark = 'none' | 'selected' | 'correct' | 'wrong'

export interface TileProps {
  /** 省略すると裏向きの牌になる */
  tile?: TileType
  /** 幅(px)。高さは 1.4 倍で自動的に決まる */
  size?: number
  /** 鳴いた牌のように横向きにする */
  rotated?: boolean
  /** 正誤や選択の枠を出す */
  mark?: TileMark
  /** 対象外であることを示す（灰色＋半透明） */
  dim?: boolean
  /** 牌の下に添える小さな注釈 */
  caption?: ReactNode
  onClick?: () => void
  disabled?: boolean
  title?: string
  className?: string
}

function Back() {
  return (
    <g>
      <rect x={1.5} y={1.5} width={57} height={81} rx={7} fill="#1f7a5e" />
      <rect x={5} y={5} width={50} height={74} rx={5} fill="#26936f" />
      <rect x={9} y={9} width={42} height={66} rx={4} fill="none" stroke="#1a6b52" strokeWidth={1.5} />
    </g>
  )
}

function Front({ tile }: { tile: TileType }) {
  return (
    <g>
      {/* 牌の厚みを下端の帯で表現する */}
      <rect x={1.5} y={1.5} width={57} height={81} rx={7} fill="#e8e0cb" />
      <rect x={1.5} y={1.5} width={57} height={76} rx={7} fill="#faf6ea" />
      <rect x={1.5} y={1.5} width={57} height={76} rx={7} fill="none" stroke="#cfc6ad" strokeWidth={1} />
      <TileFace tile={tile} />
    </g>
  )
}

export function Tile({
  tile,
  size = 44,
  rotated = false,
  mark = 'none',
  dim = false,
  caption,
  onClick,
  disabled = false,
  title,
  className,
}: TileProps) {
  const classes = [styles.tile, className]
  if (rotated) classes.push(styles.rotated)
  if (onClick && !disabled) classes.push(styles.clickable)
  if (dim) classes.push(styles.dim)
  if (mark === 'selected') classes.push(styles.selected, styles.marked)
  if (mark === 'correct') classes.push(styles.marked, styles.correct)
  if (mark === 'wrong') classes.push(styles.marked, styles.wrong)

  const style = { '--tile-w': `${size}px` } as CSSProperties
  const label = title ?? (tile ? tileName(tile) : '裏向きの牌')

  const svg = (
    <svg viewBox="0 0 60 84" role="img" aria-label={label} className={styles.face}>
      {tile ? <Front tile={tile} /> : <Back />}
    </svg>
  )

  const content = (
    <>
      {svg}
      {caption != null && <span className={styles.caption}>{caption}</span>}
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        className={classes.filter(Boolean).join(' ')}
        style={style}
        onClick={onClick}
        disabled={disabled}
        title={label}
      >
        {content}
      </button>
    )
  }

  return (
    <span className={classes.filter(Boolean).join(' ')} style={style} title={label}>
      {content}
    </span>
  )
}
