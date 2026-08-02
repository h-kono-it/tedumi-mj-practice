import { useCallback, useState, type ReactNode } from 'react'
import {
  Button,
  ButtonRow,
  Callout,
  Card,
  Choice,
  Choices,
  Heading,
  Lead,
  Num,
  Sunk,
  Table,
  numCell,
} from '../../components/ui'
import { Drill, useDrill } from '../../components/Drill'
import {
  DEAD_WALL_STACKS,
  DICE_TOTALS,
  SEAT_NAMES,
  STACKS_PER_WALL,
  breakPoint,
  countSeat,
  deadWallStacks,
  firstDrawStack,
  rollDice,
  stackRole,
  type BreakPoint as BreakPointT,
  type Seat,
} from '../../core/wall'
import styles from './BreakPoint.module.css'

/**
 * 卓を上から見た図の並び。親（東家）を手前に置き、反時計回りに 南家（右）・西家（上）・北家（左）。
 * `asc` は「その山を DOM 上で右端（右から1幢目）から並べるか」。
 * 各自から見た右端は、東家＝画面の右、南家＝画面の上、西家＝画面の左、北家＝画面の下にある。
 */
interface WallDef {
  seat: Seat
  place: 'top' | 'right' | 'bottom' | 'left'
  asc: boolean
  vertical: boolean
}

const WALLS: WallDef[] = [
  { seat: 2, place: 'top', asc: true, vertical: false },
  { seat: 1, place: 'right', asc: true, vertical: true },
  { seat: 0, place: 'bottom', asc: false, vertical: false },
  { seat: 3, place: 'left', asc: false, vertical: true },
]

function WallStrip({ wall, bp }: { wall: WallDef; bp: BreakPointT | null }) {
  const first = bp ? firstDrawStack(bp) : null
  const numbers = Array.from({ length: STACKS_PER_WALL }, (_, i) =>
    wall.asc ? i + 1 : STACKS_PER_WALL - i,
  )

  return (
    <div className={[styles.strip, wall.vertical ? styles.v : styles.h].join(' ')}>
      {numbers.map((fromRight) => {
        const pos = { seat: wall.seat, fromRight }
        const role = bp ? stackRole(pos, bp) : ({ kind: 'live' } as const)
        const isBreak = bp !== null && bp.seat === wall.seat && bp.stackFromRight === fromRight
        const isFirst = first !== null && first.seat === wall.seat && first.fromRight === fromRight

        const cls = [styles.stack, wall.vertical ? styles.v : styles.h]
        if (role.kind === 'rinshan') cls.push(styles.dead)
        if (role.kind === 'indicator') cls.push(role.kan === 0 ? styles.dora : styles.dead)
        if (isFirst) cls.push(styles.first)
        if (fromRight === 1) cls.push(styles.rightEnd)
        // 割れ目は「割る幢」と「取り始めの幢」の間。DOM の並び順に応じて隙間を空ける側を変える
        if (isBreak) cls.push(wall.asc ? styles.splitEnd : styles.splitStart)

        const title = `${SEAT_NAMES[wall.seat]}の山 右から${fromRight}幢目`
        return <span key={fromRight} className={cls.join(' ')} title={title} />
      })}
    </div>
  )
}

function WallTable({
  bp,
  pickedSeat,
  onPickSeat,
  center,
}: {
  bp: BreakPointT | null
  pickedSeat?: Seat | null
  onPickSeat?: (seat: Seat) => void
  center?: ReactNode
}) {
  return (
    <div className={styles.scroll}>
      <div className={styles.table}>
        {WALLS.map((wall) => {
          const label = (
            <span className={styles.wallName}>
              {SEAT_NAMES[wall.seat]}
              {wall.seat === 0 ? '（親）' : ''}
            </span>
          )
          const body = (
            <>
              {label}
              <WallStrip wall={wall} bp={bp} />
            </>
          )
          const cellCls = [styles.cell, styles[wall.place]].join(' ')
          return onPickSeat ? (
            <button
              key={wall.seat}
              type="button"
              className={[cellCls, styles.pickable, pickedSeat === wall.seat && styles.picked]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onPickSeat(wall.seat)}
              aria-pressed={pickedSeat === wall.seat}
            >
              {body}
            </button>
          ) : (
            <div key={wall.seat} className={cellCls}>
              {body}
            </div>
          )
        })}
        <div className={styles.center}>{center}</div>
      </div>
    </div>
  )
}

function Legend() {
  return (
    <ul className={styles.legend}>
      <li>
        <span className={[styles.chip, styles.liveChip].join(' ')} />
        生牌（ここから取る）
      </li>
      <li>
        <span className={[styles.chip, styles.deadChip].join(' ')} />
        王牌 7幢＝14枚
      </li>
      <li>
        <span className={[styles.chip, styles.doraChip].join(' ')} />
        ドラ表示牌の幢
      </li>
      <li>
        <span className={[styles.chip, styles.firstChip].join(' ')} />
        取り始めの幢
      </li>
      <li>
        <span className={[styles.chip, styles.endChip].join(' ')} />
        各自の右端（数え始め）
      </li>
    </ul>
  )
}

function Stage() {
  const [total, setTotal] = useState<number | null>(null)
  const bp = total === null ? null : breakPoint(total)

  return (
    <Sunk>
      <WallTable
        bp={bp}
        center={
          total === null ? (
            <span className={styles.centerHint}>出目を選ぶ</span>
          ) : (
            <span className={styles.centerDice}>
              <Num>{total}</Num>
            </span>
          )
        }
      />

      <ButtonRow>
        <Button onClick={() => setTotal(rollDice().total)}>サイコロを振る</Button>
        <Button variant="secondary" onClick={() => setTotal(null)} disabled={total === null}>
          消す
        </Button>
      </ButtonRow>

      <div className={styles.dicePicker}>
        <span className={styles.pickerLabel}>出目を選ぶ</span>
        {DICE_TOTALS.map((n) => (
          <button
            key={n}
            type="button"
            className={[styles.diceButton, total === n && styles.diceButtonOn].filter(Boolean).join(' ')}
            onClick={() => setTotal(n)}
          >
            {n}
          </button>
        ))}
      </div>

      {bp && (
        <p className={styles.readout}>
          出目 <Num>{bp.total}</Num>：親（東家）を 1 として反時計回りに数えて{' '}
          <strong>{SEAT_NAMES[bp.seat]}の山</strong>。その山を<strong>その人から見た右端</strong>から{' '}
          <Num>{bp.stackFromRight}</Num> 幢数え、そこで割る。取り始めは割れ目の左隣、
          割れ目から右へ <Num>{DEAD_WALL_STACKS}</Num> 幢（
          <Num>14</Num> 枚）が王牌。
          {bp.stackFromRight < DEAD_WALL_STACKS && (
            <>
              　この出目だと王牌が{SEAT_NAMES[deadWallStacks(bp)[DEAD_WALL_STACKS - 1].seat]}
              の山にまたがる。
            </>
          )}
        </p>
      )}

      <Legend />
    </Sunk>
  )
}

interface BreakQuestion {
  total: number
  seat: Seat
  stack: number
  stackChoices: number[]
}

function makeQuestion(): BreakQuestion {
  const total = DICE_TOTALS[Math.floor(Math.random() * DICE_TOTALS.length)]
  const bp = breakPoint(total)
  // まぎらわしい数を混ぜる：人を数えたときの番号、王牌の 7幢、出目から 4 ずれた数
  const distractors = [((total - 1) % 4) + 1, DEAD_WALL_STACKS, total <= 6 ? total + 4 : total - 4]
  const choices = new Set<number>([total])
  for (const d of distractors) if (d >= 1 && d <= STACKS_PER_WALL) choices.add(d)
  for (let n = 2; choices.size < 4; n++) choices.add(n)
  return {
    total,
    seat: bp.seat,
    stack: bp.stackFromRight,
    stackChoices: [...choices].sort((a, b) => a - b),
  }
}

function BreakDrill() {
  const drill = useDrill<BreakQuestion>(makeQuestion)
  const [seat, setSeat] = useState<Seat | null>(null)
  const [stack, setStack] = useState<number | null>(null)
  const q = drill.question
  const answered = drill.result !== null

  const check = useCallback(() => {
    if (seat === null || stack === null) return
    const bp = breakPoint(q.total)
    const dead = deadWallStacks(bp)
    const last = dead[DEAD_WALL_STACKS - 1]
    const explain: ReactNode = (
      <>
        <p>
          <strong>① 誰の山か。</strong>親（東家）を 1 として反時計回りに数えると、
          東家 1・5・9、南家 2・6・10、西家 3・7・11、北家 4・8・12。
          <Num>{q.total}</Num> は<strong>{SEAT_NAMES[q.seat]}</strong>。
          {(q.total === 5 || q.total === 9) && '出目が 5 と 9 のときだけ親が自分の山を割る。'}
        </p>
        <p>
          <strong>② 右から何幢目か。</strong>同じ出目をもう一度使う。
          {SEAT_NAMES[q.seat]}から見た右端から <Num>{q.stack}</Num> 幢数え、その幢の左で割る。
          数えるのは枚数ではなく幢（2枚1組）で、右端は<strong>山を積んだ人から見た右</strong>。
        </p>
        <p>
          割れ目の左隣（右から <Num>{q.stack + 1}</Num> 幢目）から取り始め、
          割れ目から右へ 7幢＝14枚が王牌。この出目なら王牌は{SEAT_NAMES[q.seat]}の山の
          右から <Num>{q.stack}</Num> 幢目から
          {last.seat === q.seat ? (
            <>
              {' '}
              <Num>{last.fromRight}</Num> 幢目まで。
            </>
          ) : (
            <>
              {' '}
              右端までと、{SEAT_NAMES[last.seat]}の山の左端から <Num>
                {STACKS_PER_WALL - last.fromRight + 1}
              </Num> 幢ぶん。
            </>
          )}
        </p>
      </>
    )
    drill.judge(seat === q.seat && stack === q.stack, explain)
  }, [drill, q, seat, stack])

  const state = {
    ...drill,
    next: () => {
      setSeat(null)
      setStack(null)
      drill.next()
    },
  }

  return (
    <Drill
      title="開門位置"
      instruction={
        <>
          親（東家）がサイコロを振って <Num>{q.total}</Num>。どこで山を割る？
          まず山を選び、次に右から何幢目かを選ぶ。
        </>
      }
      state={state}
      onCheck={check}
      canCheck={seat !== null && stack !== null}
    >
      <WallTable
        bp={answered ? breakPoint(q.total) : null}
        pickedSeat={answered ? null : seat}
        onPickSeat={answered ? undefined : setSeat}
        center={
          <span className={styles.centerDice}>
            <Num>{q.total}</Num>
          </span>
        }
      />

      <p className={styles.step}>
        ① どの人の山？{' '}
        <strong>{seat === null ? '未選択' : SEAT_NAMES[seat]}</strong>
      </p>
      <Choices>
        {([0, 1, 2, 3] as Seat[]).map((s) => (
          <Choice
            key={s}
            state={
              answered
                ? s === q.seat
                  ? 'correct'
                  : seat === s
                    ? 'wrong'
                    : 'idle'
                : seat === s
                  ? 'picked'
                  : 'idle'
            }
            onClick={() => setSeat(s)}
            disabled={answered}
          >
            {SEAT_NAMES[s]}
            {s === 0 ? '（親）' : ''}
          </Choice>
        ))}
      </Choices>

      <p className={styles.step}>② その山の右から何幢目で割る？</p>
      <Choices>
        {q.stackChoices.map((n) => (
          <Choice
            key={n}
            state={
              answered
                ? n === q.stack
                  ? 'correct'
                  : stack === n
                    ? 'wrong'
                    : 'idle'
                : stack === n
                  ? 'picked'
                  : 'idle'
            }
            onClick={() => setStack(n)}
            disabled={answered}
          >
            {n} 幢目
          </Choice>
        ))}
      </Choices>
    </Drill>
  )
}

export function BreakPoint() {
  return (
    <>
      <Card>
        <Heading no="1.2">どこから山をとるか</Heading>
        <Lead>出目を2回使う。1回目で「誰の山か」、2回目で「右から何幢目か」。</Lead>

        <p>
          局が始まるたびに親がサイコロを振り、山を割る場所（開門位置）を決める。
          ここが手積みで最初にとまどう所だが、手順は次の3つだけ。
        </p>

        <ol>
          <li>
            <strong>山を割る人を決める。</strong>親を 1 として反時計回りに、出目の数だけ数える。
            当たった人の山を割る。
          </li>
          <li>
            <strong>幢を数える。</strong>その人の山を、
            <strong>その人から見た右端</strong>から出目の数だけ幢（2枚1組）を数える。
          </li>
          <li>
            <strong>割れ目の左から取る。</strong>数えた幢とその左隣の間で山を割り、
            左側から順に取っていく。割れ目から右へ 7幢＝14枚は王牌として最後まで残す。
          </li>
        </ol>

        <Table>
          <thead>
            <tr>
              <th className={numCell}>出目</th>
              <th>割る山</th>
              <th>幢を数える数</th>
            </tr>
          </thead>
          <tbody>
            {DICE_TOTALS.map((n) => (
              <tr key={n}>
                <td className={numCell}>{n}</td>
                <td>
                  {SEAT_NAMES[countSeat(0, n)]}
                  {countSeat(0, n) === 0 ? '（親自身）' : ''}
                </td>
                <td className={numCell}>右から {n} 幢目</td>
              </tr>
            ))}
          </tbody>
        </Table>

        <h3 className={styles.sub}>見て確かめる</h3>
        <Stage />

        <p>
          取り始めたら、親から順に <strong>2幢（4枚）ずつ</strong>を3周取り、
          最後に1枚ずつ取って13枚になる（親だけ最後に2枚取って14枚）。
          取る向きは割れ目から左なので、山は 親 → 北家 → 西家 → 南家 の順に減っていく。
        </p>

        <Callout kind="warn" title="つまずきやすい所">
          <ul>
            <li>
              <strong>「右」は誰から見た右か。</strong>山を積んだ本人から見た右端から数える。
              親から見た右ではない。図で太枠になっている端が、それぞれの右端。
            </li>
            <li>
              <strong>数えるのは幢。</strong>2枚1組の柱を数える。枚数で数えると倍ずれる。
            </li>
            <li>
              <strong>出目は2回使う。</strong>人を数えるのと幢を数えるのに、同じ数を使う。
              片方だけで止まる人が多い。
            </li>
            <li>
              <strong><Num>5</Num> と <Num>9</Num> は親自身の山。</strong>
              一周して戻ってくる。
            </li>
            <li>
              <strong>出目が <Num>7</Num> 未満だと王牌が隣の山にまたがる。</strong>
              たとえば出目 2 なら、割った山には 2幢しかないので、残り 5幢は下家の山から借りる。
            </li>
          </ul>
        </Callout>

        <Callout kind="local">
          このサイトでは「数えた幢の左から取り始め、割れ目から右の 7幢が王牌」を標準とする。
          出目の数え方や王牌の作り方は流儀差がほとんどないが、
          最初の1局だけ別の決め方をする場もある。
        </Callout>
      </Card>

      <Card>
        <BreakDrill />
      </Card>
    </>
  )
}
