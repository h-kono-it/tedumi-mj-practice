import { useCallback, useState, type ReactNode } from 'react'
import { Button, ButtonRow } from './ui'
import styles from './Drill.module.css'

export interface DrillResult {
  correct: boolean
  /** 正解・不正解の理由。ここが練習の本体なので必ず書く。 */
  explain: ReactNode
}

export interface DrillState<Q> {
  question: Q
  result: DrillResult | null
  stats: { asked: number; correct: number }
  /** 採点する。採点済みなら何もしない。 */
  judge: (correct: boolean, explain: ReactNode) => void
  /** 次の問題へ */
  next: () => void
}

/**
 * ドリル共通の状態管理。問題の生成関数を渡すと、出題・採点・成績を面倒みる。
 */
export function useDrill<Q>(generate: () => Q): DrillState<Q> {
  const [question, setQuestion] = useState<Q>(generate)
  const [result, setResult] = useState<DrillResult | null>(null)
  const [stats, setStats] = useState({ asked: 0, correct: 0 })

  const judge = useCallback(
    (correct: boolean, explain: ReactNode) => {
      if (result) return
      setResult({ correct, explain })
      setStats((s) => ({ asked: s.asked + 1, correct: s.correct + (correct ? 1 : 0) }))
    },
    [result],
  )

  const next = useCallback(() => {
    setQuestion(generate())
    setResult(null)
  }, [generate])

  return { question, result, stats, judge, next }
}

export function Drill<Q>({
  title,
  instruction,
  state,
  onCheck,
  canCheck = true,
  checkLabel = '答え合わせ',
  children,
}: {
  title: string
  instruction: ReactNode
  state: DrillState<Q>
  /** 採点ボタンを出す場合の処理。選択した瞬間に採点するドリルでは省略する。 */
  onCheck?: () => void
  canCheck?: boolean
  checkLabel?: string
  children: ReactNode
}) {
  const { result, stats, next } = state
  const rate = stats.asked === 0 ? null : Math.round((stats.correct / stats.asked) * 100)

  return (
    <div className={styles.drill}>
      <div className={styles.head}>
        <span className={styles.headTitle}>{title}</span>
        <span className={styles.stats}>
          {stats.asked === 0 ? '　' : `${stats.correct} / ${stats.asked}　${rate}%`}
        </span>
      </div>

      <div className={styles.body}>
        <p className={styles.instruction}>{instruction}</p>
        {children}
      </div>

      <div className={styles.foot}>
        {result && (
          <div className={[styles.result, result.correct ? styles.correct : styles.wrong].join(' ')}>
            <span className={styles.verdict}>{result.correct ? '正解' : '不正解'}</span>
            <div className={styles.explain}>{result.explain}</div>
          </div>
        )}
        <ButtonRow>
          {onCheck && (
            <Button onClick={onCheck} disabled={!canCheck || result !== null}>
              {checkLabel}
            </Button>
          )}
          <Button onClick={next} variant={result ? 'primary' : 'secondary'}>
            {result ? '次の問題' : '別の問題にする'}
          </Button>
        </ButtonRow>
      </div>
    </div>
  )
}
