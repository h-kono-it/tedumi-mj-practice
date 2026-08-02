import { useCallback, useState, type ReactNode } from 'react'
import { Button, ButtonRow, Callout, Card, Choice, Choices, Heading, Lead, Num, Sunk } from '../../components/ui'
import { Drill, useDrill } from '../../components/Drill'
import { SEAT_WINDS, countSeat, rollDice, type DiceRoll, type Seat } from '../../core/wall'
import styles from './Dealer.module.css'

/** 卓を上から見た図での席の位置。0＝手前（最初に振る人）から反時計回り。 */
const SEAT_LABELS = ['自分', '右の人', '向かいの人', '左の人']
const PLACE_CLASS = ['bottom', 'right', 'top', 'left'] as const

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
}

function Die({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 30 30" className={styles.die} role="img" aria-label={`サイコロの${value}`}>
      <rect x={1} y={1} width={28} height={28} rx={6} className={styles.dieBody} />
      {PIPS[value].map(([x, y], i) => (
        <circle key={i} cx={7.5 + x * 7.5} cy={7.5 + y * 7.5} r={2.6} className={styles.pip} />
      ))}
    </svg>
  )
}

function Dice({ roll }: { roll: DiceRoll }) {
  return (
    <span className={styles.dice}>
      <Die value={roll.a} />
      <Die value={roll.b} />
      <span className={styles.diceTotal}>
        合計 <Num>{roll.total}</Num>
      </span>
    </span>
  )
}

/** 席 `seat` が数えられるときに読み上げる数（振った人が 1）。 */
function numbersFor(from: Seat, seat: Seat, total: number): number[] {
  const ns: number[] = []
  for (let n = 1; n <= total; n++) if (countSeat(from, n) === seat) ns.push(n)
  return ns
}

function TableFigure({
  from,
  total,
  tempDealer,
  starter,
}: {
  from: Seat | null
  total: number | null
  tempDealer: Seat | null
  starter: Seat | null
}) {
  return (
    <div className={styles.table}>
      {([0, 1, 2, 3] as Seat[]).map((seat) => {
        const numbers = from !== null && total !== null ? numbersFor(from, seat, total) : []
        const isStarter = starter === seat
        const isTemp = tempDealer === seat && starter === null
        const cls = [styles.seat, styles[PLACE_CLASS[seat]]]
        if (isStarter) cls.push(styles.starter)
        else if (isTemp) cls.push(styles.temp)
        return (
          <div key={seat} className={cls.join(' ')}>
            <span className={styles.seatName}>{SEAT_LABELS[seat]}</span>
            {numbers.length > 0 && (
              <span className={styles.counts}>
                {numbers.map((n, i) => (
                  <span key={n} className={n === total ? styles.hit : undefined}>
                    {i > 0 && '・'}
                    {n}
                  </span>
                ))}
              </span>
            )}
            {isTemp && <span className={styles.badge}>仮親</span>}
            {isStarter && <span className={styles.badge}>起家＝東家</span>}
            {starter !== null && (
              <span className={styles.wind}>{SEAT_WINDS[(seat - starter + 4) % 4]}</span>
            )}
          </div>
        )
      })}
      <div className={styles.center}>卓</div>
    </div>
  )
}

function Stage() {
  const [first, setFirst] = useState<DiceRoll | null>(null)
  const [second, setSecond] = useState<DiceRoll | null>(null)

  const tempDealer = first ? countSeat(0, first.total) : null
  const starter = second && tempDealer !== null ? countSeat(tempDealer, second.total) : null

  const from = second ? tempDealer : first ? 0 : null
  const total = second ? second.total : first ? first.total : null

  return (
    <Sunk>
      <TableFigure from={from} total={total} tempDealer={tempDealer} starter={starter} />

      <ol className={styles.steps}>
        <li className={first ? styles.stepDone : styles.stepNow}>
          <strong>1度目：</strong>誰かが振り、自分を 1 として反時計回りに数える → 仮親
          {first && (
            <>
              {' '}
              <Dice roll={first} /> → {SEAT_LABELS[tempDealer as Seat]}が仮親
            </>
          )}
        </li>
        <li className={second ? styles.stepDone : first ? styles.stepNow : undefined}>
          <strong>2度目：</strong>仮親が振り、仮親を 1 として同じように数える → 起家
          {second && (
            <>
              {' '}
              <Dice roll={second} /> → {SEAT_LABELS[starter as Seat]}が起家
            </>
          )}
        </li>
      </ol>

      <ButtonRow>
        <Button onClick={() => setFirst(rollDice())} disabled={first !== null}>
          1度目を振る
        </Button>
        <Button onClick={() => setSecond(rollDice())} disabled={first === null || second !== null}>
          2度目を振る（仮親が振る）
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setFirst(null)
            setSecond(null)
          }}
          disabled={first === null}
        >
          最初から
        </Button>
      </ButtonRow>
    </Sunk>
  )
}

interface DealerQuestion {
  total: number
  /** 仮親から見た相対位置（0＝仮親自身） */
  answer: Seat
}

const RELATIVE_LABELS = ['仮親自身', '仮親の右の人（下家）', '仮親の向かいの人（対面）', '仮親の左の人（上家）']

function makeQuestion(): DealerQuestion {
  const total = 2 + Math.floor(Math.random() * 11)
  return { total, answer: countSeat(0, total) }
}

function DealerDrill() {
  const drill = useDrill<DealerQuestion>(makeQuestion)
  const [picked, setPicked] = useState<Seat | null>(null)

  const check = useCallback(() => {
    if (picked === null) return
    const { total, answer } = drill.question
    const explain: ReactNode = (
      <>
        仮親を 1 として反時計回りに数えると、
        {([0, 1, 2, 3] as Seat[]).map((s) => (
          <span key={s}>
            {s > 0 && '、'}
            {RELATIVE_LABELS[s]}が {numbersFor(0, s, total).join('・')}
          </span>
        ))}
        。{total} は{RELATIVE_LABELS[answer]}なので、ここが起家（東家）になる。
        {(total === 5 || total === 9) && <>　5 と 9 は 4人ぶん一周して振った人自身に戻る。</>}
      </>
    )
    drill.judge(picked === answer, explain)
  }, [drill, picked])

  const state = {
    ...drill,
    next: () => {
      setPicked(null)
      drill.next()
    },
  }

  return (
    <Drill
      title="起家を決める"
      instruction={
        <>
          仮親が振ったら <Num>{drill.question.total}</Num> が出た。起家になるのは誰？
        </>
      }
      state={state}
      onCheck={check}
      canCheck={picked !== null}
    >
      <Choices>
        {([0, 1, 2, 3] as Seat[]).map((s) => (
          <Choice
            key={s}
            state={
              drill.result
                ? s === drill.question.answer
                  ? 'correct'
                  : picked === s
                    ? 'wrong'
                    : 'idle'
                : picked === s
                  ? 'picked'
                  : 'idle'
            }
            onClick={() => setPicked(s)}
            disabled={drill.result !== null}
          >
            {RELATIVE_LABELS[s]}
          </Choice>
        ))}
      </Choices>
    </Drill>
  )
}

export function Dealer() {
  return (
    <>
      <Card>
        <Heading no="1.1">親番の決め方</Heading>
        <Lead>サイコロを2度振る。1度目で仮親、2度目で起家（最初の親）。</Lead>

        <p>
          ネット麻雀では席も親も勝手に決まるが、手積みでは全員でこれを決める。
          面倒に見えるが、<strong>「振った人を 1 として、反時計回りに出目の数だけ数える」</strong>
          という同じ動作を2回やるだけ。この数え方は 1.2 の開門位置でもそのまま使う。
        </p>

        <ol>
          <li>
            <strong>1度目を振る。</strong>誰か1人が2個のサイコロを振り、
            自分を 1 として反時計回り（＝自分の右隣が 2）に数える。当たった人が<strong>仮親</strong>。
          </li>
          <li>
            <strong>席を決める。</strong>仮親を東として、伏せた東南西北の風牌をつかみ取り、
            引いた牌の順に席へ着く。ここは省略して座ったままの場も多い。
          </li>
          <li>
            <strong>2度目を振る。</strong>今度は<strong>仮親が</strong>振り、
            仮親を 1 として同じように数える。当たった人が<strong>起家</strong>＝最初の親（東家）。
          </li>
          <li>
            <strong>起家マークを置く。</strong>起家の右手前に置き、東場の間はそのまま。
            親は流局・放銃で反時計回りに移る。
          </li>
        </ol>

        <Stage />

        <Callout kind="warn" title="つまずきやすい所">
          <ul>
            <li>
              <strong>数え始めが「振った人」。</strong>右隣から 1 と数えない。
              だから <Num>5</Num> と <Num>9</Num> は一周して振った人自身になる。
            </li>
            <li>
              <strong>反時計回り＝自分の右隣が次。</strong>
              打順（東→南→西→北）と同じ向き。麻雀で「回る」と言えばこの向き。
            </li>
            <li>
              <strong>2度目を振るのは仮親。</strong>1度目を振った人がもう一度振るのではない。
            </li>
            <li>
              <strong>起家が決まれば風も決まる。</strong>
              起家が東、その右隣が南、対面が西、左隣が北。席は動かさない。
            </li>
          </ul>
        </Callout>

        <Callout kind="local">
          このサイトは2度振りを標準とする。1度振りだけで起家を決める場、
          最初に風牌のつかみ取りで席を決めてから振る場、
          「サイコロを振る人＝東を引いた人」と決めている場など、入り方は場によって違う。
          迷ったらその卓の常連に振ってもらえばよい。
        </Callout>
      </Card>

      <Card>
        <DealerDrill />
      </Card>
    </>
  )
}
