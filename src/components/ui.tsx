import type { ReactNode } from 'react'
import styles from './ui.module.css'

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={[styles.card, className].filter(Boolean).join(' ')}>{children}</section>
}

export function Sunk({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={[styles.sunk, className].filter(Boolean).join(' ')}>{children}</div>
}

export function Heading({ no, children }: { no?: string; children: ReactNode }) {
  return (
    <div className={styles.heading}>
      {no && <span className={styles.headingNo}>{no}</span>}
      <h2 className={styles.headingText}>{children}</h2>
    </div>
  )
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className={styles.lead}>{children}</p>
}

type CalloutKind = 'note' | 'local' | 'warn'

const CALLOUT_LABEL: Record<CalloutKind, string> = {
  note: 'ヒント',
  local: '流儀による違い',
  warn: '注意',
}

export function Callout({
  kind = 'note',
  title,
  children,
}: {
  kind?: CalloutKind
  title?: string
  children: ReactNode
}) {
  const cls = [styles.callout, kind === 'local' && styles.local, kind === 'warn' && styles.warn]
  return (
    <div className={cls.filter(Boolean).join(' ')}>
      <span className={styles.calloutTitle}>{title ?? CALLOUT_LABEL[kind]}</span>
      {children}
    </div>
  )
}

export function Button({
  children,
  onClick,
  disabled,
  variant = 'primary',
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: 'primary' | 'secondary'
  type?: 'button' | 'submit'
}) {
  return (
    <button
      type={type}
      className={[styles.button, variant === 'secondary' && styles.secondary].filter(Boolean).join(' ')}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

export function ButtonRow({ children }: { children: ReactNode }) {
  return <div className={styles.buttonRow}>{children}</div>
}

export type ChoiceState = 'idle' | 'picked' | 'correct' | 'wrong'

export function Choices({ children }: { children: ReactNode }) {
  return <div className={styles.choices}>{children}</div>
}

export function Choice({
  children,
  state = 'idle',
  onClick,
  disabled,
}: {
  children: ReactNode
  state?: ChoiceState
  onClick?: () => void
  disabled?: boolean
}) {
  const cls = [
    styles.choice,
    state === 'picked' && styles.choicePicked,
    state === 'correct' && styles.choiceCorrect,
    state === 'wrong' && styles.choiceWrong,
  ]
  return (
    <button type="button" className={cls.filter(Boolean).join(' ')} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}

/** 表の中で数値を右寄せ・等幅にするセル用クラス */
export const numCell = styles.n

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className={styles.tableWrap}>{children}</div>
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <TableWrap>
      <table className={styles.table}>{children}</table>
    </TableWrap>
  )
}

/** 数字を等幅・桁揃えで出す。点数や符の表示に使う。 */
export function Num({ children }: { children: ReactNode }) {
  return <span className="num">{children}</span>
}

export function TileRow({ children }: { children: ReactNode }) {
  return <div className={styles.tileRow}>{children}</div>
}

/** 牌の並びに区切りの隙間を入れる（面子の切れ目など） */
export function Gap() {
  return <span className={styles.gap} />
}
