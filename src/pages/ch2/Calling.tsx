import { useState, type ReactNode } from 'react'
import { Tile } from '../../components/Tile'
import { Drill, useDrill } from '../../components/Drill'
import { Callout, Card, Choice, Choices, Heading, Lead, Table, TileRow } from '../../components/ui'
import {
  judgeCalls,
  kuikaeTiles,
  seatLabel,
  type CallReport,
  type RelativeSeat,
} from '../../core/meld'
import {
  ALL_TILES,
  normalize,
  rankOf,
  sortTiles,
  suitOf,
  type NormalTile,
  type Tile as TileType,
} from '../../core/tile'
import styles from './Calling.module.css'

/**
 * 2.2 鳴ける？鳴けない？
 *
 * ネット麻雀は鳴ける瞬間だけボタンが光る。手積みでは、捨て牌が置かれた一瞬で
 * 自分の手牌を見て判断し、声に出すところまでを自分でやる。
 */

type Answer = 'pon' | 'chi' | 'kan' | 'none'

const ANSWER_LABEL: Record<Answer, string> = {
  pon: 'ポン',
  chi: 'チー',
  kan: 'カン',
  none: 'どれも鳴けない',
}

const ANSWER_ORDER: Answer[] = ['pon', 'chi', 'kan', 'none']

const SEATS: RelativeSeat[] = ['kamicha', 'toimen', 'shimocha']
const SUITS = ['m', 'p', 's'] as const

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function randomSuited(): NormalTile {
  return `${1 + Math.floor(Math.random() * 9)}${pick(SUITS)}` as NormalTile
}

/** 捨て牌と順子になる手牌 2 枚を、作れる形の中から 1 つ選ぶ。 */
function chiPair(discard: NormalTile): NormalTile[] {
  const suit = suitOf(discard)
  const r = rankOf(discard)
  const shapes = [
    [r - 2, r - 1],
    [r - 1, r + 1],
    [r + 1, r + 2],
  ].filter(([a, b]) => a >= 1 && b <= 9)
  const [a, b] = pick(shapes)
  return [`${a}${suit}` as NormalTile, `${b}${suit}` as NormalTile]
}

/**
 * 手牌を 13 枚まで埋める。
 * 捨て牌と同じ牌は混ぜない（ポン・カンの可否は手牌にある枚数だけで決まるので、
 * 意図した出題がずれてしまう）。
 */
function fillHand(base: NormalTile[], discard: NormalTile, blocked: (t: NormalTile) => boolean): TileType[] {
  const used = new Map<NormalTile, number>()
  for (const t of [...base, discard]) used.set(t, (used.get(t) ?? 0) + 1)

  const tiles: NormalTile[] = [...base]
  while (tiles.length < 13) {
    const t = pick(ALL_TILES)
    if (t === discard || blocked(t)) continue
    const c = used.get(t) ?? 0
    if (c >= 4) continue
    used.set(t, c + 1)
    tiles.push(t)
  }
  return sortTiles(tiles)
}

interface Scenario {
  point: string
  build: () => { hand: TileType[]; discard: TileType; seat: RelativeSeat }
  accept: (report: CallReport) => boolean
}

/** 追加の除外なし */
const noBlock = () => false

/** 捨て牌の周辺（同じ色の ±2）を避ける。何も鳴けない出題に使う */
function nearBlocker(discard: NormalTile): (t: NormalTile) => boolean {
  const suit = suitOf(discard)
  if (suit === 'z') return noBlock
  const r = rankOf(discard)
  return (t) => suitOf(t) === suit && Math.abs(rankOf(t) - r) <= 2
}

function has(report: CallReport, kinds: Answer[]): boolean {
  const got = report.possible.filter((k) => k !== 'ron')
  return got.length === kinds.length && kinds.every((k) => got.includes(k as 'pon' | 'chi' | 'kan'))
}

const SCENARIOS: Scenario[] = [
  {
    point: 'チーには「順子が作れる2枚が手牌にある」と「上家の捨て牌である」の両方が要る。',
    build: () => {
      const discard = randomSuited()
      return { hand: fillHand(chiPair(discard), discard, noBlock), discard, seat: 'kamicha' }
    },
    accept: (r) => has(r, ['chi']),
  },
  {
    point: '順子になる形があっても、上家以外の捨て牌ではチーできない。ここが一番間違えやすい。',
    build: () => {
      const discard = randomSuited()
      return {
        hand: fillHand(chiPair(discard), discard, noBlock),
        discard,
        seat: pick(['toimen', 'shimocha'] as const),
      }
    },
    accept: (r) => has(r, []) && r.chi.options.length > 0,
  },
  {
    point: 'ポンは位置に関係ない。手牌に同じ牌が2枚あれば、誰の捨て牌でも鳴ける。',
    build: () => {
      const discard = pick(ALL_TILES)
      return { hand: fillHand([discard, discard], discard, noBlock), discard, seat: pick(SEATS) }
    },
    accept: (r) => has(r, ['pon']),
  },
  {
    point: 'ポンとチーが両方できる形。どちらで鳴くかは、その後の手の進み方で決める。',
    build: () => {
      const discard = randomSuited()
      return {
        hand: fillHand([discard, discard, ...chiPair(discard)], discard, noBlock),
        discard,
        seat: 'kamicha',
      }
    },
    accept: (r) => has(r, ['pon', 'chi']),
  },
  {
    point: '対子も順子の形も持っているが、上家ではないのでチーは消える。残るのはポンだけ。',
    build: () => {
      const discard = randomSuited()
      return {
        hand: fillHand([discard, discard, ...chiPair(discard)], discard, noBlock),
        discard,
        seat: pick(['toimen', 'shimocha'] as const),
      }
    },
    accept: (r) => has(r, ['pon']) && r.chi.options.length > 0,
  },
  {
    point: '手牌に3枚あるときは、カンだけでなくポンもできる。「全部選ぶ」のを忘れやすい。',
    build: () => {
      const discard = pick(ALL_TILES)
      return {
        hand: fillHand([discard, discard, discard], discard, noBlock),
        discard,
        seat: pick(SEATS),
      }
    },
    accept: (r) => has(r, ['pon', 'kan']),
  },
  {
    point: '鳴けるものがないときは、何もせず自分のツモ番を待つ。',
    build: () => {
      const discard = pick(ALL_TILES)
      return { hand: fillHand([], discard, nearBlocker(discard)), discard, seat: pick(SEATS) }
    },
    accept: (r) => has(r, []),
  },
]

interface Question {
  hand: TileType[]
  discard: TileType
  seat: RelativeSeat
  report: CallReport
  expected: Answer[]
  point: string
}

function makeQuestion(): Question {
  let s = pick(SCENARIOS)
  for (let i = 0; i < 200; i++) {
    // 同じ出題で作り直しても駄目なら、別の出題に切り替える
    if (i > 0 && i % 20 === 0) s = pick(SCENARIOS)
    const { hand, discard, seat } = s.build()
    const report = judgeCalls(hand, discard, seat)
    // ロンできる形はこのドリルに選択肢がないので出題しない
    if (report.ron.possible || !s.accept(report)) continue
    const calls = report.possible.filter((k): k is 'pon' | 'chi' | 'kan' => k !== 'ron')
    const expected: Answer[] = calls.length > 0 ? calls : ['none']
    return { hand, discard, seat, report, expected: sortAnswers(expected), point: s.point }
  }
  // ここに来ることはまずないが、型のために最後の手段を用意する
  const discard = pick(ALL_TILES)
  const hand = fillHand([discard, discard], discard, noBlock)
  const seat: RelativeSeat = 'toimen'
  return {
    hand,
    discard,
    seat,
    report: judgeCalls(hand, discard, seat),
    expected: ['pon'],
    point: SCENARIOS[2].point,
  }
}

function sortAnswers(list: Answer[]): Answer[] {
  return [...list].sort((a, b) => ANSWER_ORDER.indexOf(a) - ANSWER_ORDER.indexOf(b))
}

/**
 * 晒した面子。鳴いた牌を横向きにし、その位置で誰から鳴いたかを示す
 * （上家＝左端、対面＝真ん中、下家＝右端）。
 */
function Meld({
  use,
  taken,
  seat,
  size = 32,
  dim = false,
}: {
  use: readonly TileType[]
  taken: TileType
  seat: RelativeSeat
  size?: number
  dim?: boolean
}) {
  const tiles = sortTiles(use)
  const at = seat === 'kamicha' ? 0 : seat === 'toimen' ? 1 : tiles.length
  const items = [...tiles]
  items.splice(at, 0, taken)
  return (
    <TileRow>
      {items.map((t, i) => (
        <Tile key={i} tile={t} size={size} rotated={i === at} dim={dim} />
      ))}
    </TileRow>
  )
}

function Verdict({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <div className={styles.verdictRow}>
      <span className={[styles.badge, ok ? styles.badgeOk : styles.badgeNg].join(' ')}>
        {ok ? 'できる' : 'できない'}
      </span>
      <div className={styles.verdictBody}>{children}</div>
    </div>
  )
}

/** 手牌のうち、鳴きに使える牌だけ枠で示す */
function handMarks(hand: readonly TileType[], report: CallReport, discard: TileType): boolean[] {
  const useful = new Set<NormalTile>()
  if (report.pon.possible || report.kan.possible) useful.add(normalize(discard))
  if (report.chi.options.length > 0) {
    for (const o of report.chi.options) for (const t of o.use) useful.add(normalize(t))
  }
  return hand.map((t) => useful.has(normalize(t)))
}

export function Calling() {
  const drill = useDrill(makeQuestion)
  const { question, result } = drill
  const judged = result !== null

  const [picked, setPicked] = useState<Answer[]>([])
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked([])
  }

  const toggle = (a: Answer) => {
    if (judged) return
    setPicked((prev) => {
      if (prev.includes(a)) return prev.filter((x) => x !== a)
      // 「どれも鳴けない」は他の宣言と両立しない
      if (a === 'none') return ['none']
      return sortAnswers([...prev.filter((x) => x !== 'none'), a])
    })
  }

  const check = () => {
    const { report, expected, seat, discard, hand } = question
    const correct =
      picked.length === expected.length && expected.every((a) => picked.includes(a))
    const marks = handMarks(hand, report, discard)
    const usedTiles = hand.filter((_, i) => marks[i])

    drill.judge(
      correct,
      <>
        <p className={styles.answerLine}>
          答え：<b>{expected.map((a) => ANSWER_LABEL[a]).join('と')}</b>
        </p>

        <Verdict ok={report.pon.possible}>
          <b>ポン</b>：{report.pon.reason}
          {report.pon.possible && (
            <div className={styles.meldWrap}>
              <Meld use={[discard, discard]} taken={discard} seat={seat} />
            </div>
          )}
        </Verdict>

        <Verdict ok={report.chi.possible}>
          <b>チー</b>：{report.chi.reason}
          {report.chi.options.length > 0 && (
            <div className={styles.meldWrap}>
              {report.chi.options.map((o, i) => (
                <Meld
                  key={i}
                  use={o.use}
                  taken={discard}
                  seat={seat}
                  dim={!report.chi.possible}
                />
              ))}
              {!report.chi.possible && (
                <p className={styles.meldNote}>
                  この形は作れるが、{seatLabel(seat)}の捨て牌なので鳴けない。
                </p>
              )}
            </div>
          )}
        </Verdict>

        <Verdict ok={report.kan.possible}>
          <b>カン</b>：{report.kan.reason}
          {report.kan.possible && (
            <div className={styles.meldWrap}>
              <Meld use={[discard, discard, discard]} taken={discard} seat={seat} size={28} />
            </div>
          )}
        </Verdict>

        {usedTiles.length > 0 && (
          <p className={styles.point}>
            見るべきだったのは手牌の{' '}
            {sortTiles(usedTiles).map((t, i) => (
              <Tile key={i} tile={t} size={20} />
            ))}{' '}
            の部分。{question.point}
          </p>
        )}
        {usedTiles.length === 0 && <p className={styles.point}>{question.point}</p>}

        {report.chi.possible && (
          <p className={styles.point}>
            たとえば{' '}
            {report.chi.options[0].use.map((t, i) => (
              <Tile key={i} tile={t} size={20} />
            ))}{' '}
            を使ってチーしたなら、その直後に{' '}
            {kuikaeTiles(discard, report.chi.options[0].use).map((t) => (
              <Tile key={t} tile={t} size={20} />
            ))}{' '}
            は切れない（食い替え）。鳴く前に、何を切るかまで決めておく。
          </p>
        )}
      </>,
    )
  }

  return (
    <>
      <Card>
        <Heading no="2.2">鳴ける？鳴けない？</Heading>
        <Lead>チーは上家からだけ。ポンとカンは誰からでも。まずこの一行を体に入れる。</Lead>

        <p>
          ネット麻雀では鳴ける瞬間にだけボタンが光るので、
          <strong>鳴けるかどうかを自分で判断した経験がない</strong>まま手積みの卓に着くことになる。
          手積みでは、牌が河に置かれてから次の人が牌を取るまでの一瞬で、自分の手牌を見て声を出す必要がある。
        </p>

        <h3 className={styles.h3}>どこから鳴けるか</h3>
        <Table>
          <thead>
            <tr>
              <th>宣言</th>
              <th>鳴ける相手</th>
              <th>必要な手牌</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>チー</td>
              <td>
                <b>上家（左隣）だけ</b>
              </td>
              <td>その牌と順子になる2枚</td>
            </tr>
            <tr>
              <td>ポン</td>
              <td>誰からでも</td>
              <td>同じ牌が2枚</td>
            </tr>
            <tr>
              <td>カン（大明槓）</td>
              <td>誰からでも</td>
              <td>同じ牌が3枚</td>
            </tr>
            <tr>
              <td>ロン</td>
              <td>誰からでも</td>
              <td>アガリの形になること（役も必要）</td>
            </tr>
          </tbody>
        </Table>
        <p>
          チーが上家に限られるのは、<strong>順番を飛ばさないため</strong>。
          上家の次はもともと自分の番なので、チーしても他の人の手番は飛ばない。
          対面や下家からチーできてしまうと、間の人の手番が消えてしまう。
        </p>

        <h3 className={styles.h3}>発声のタイミングと順番</h3>
        <ul>
          <li>
            牌が河に置かれてから、<strong>次の人が山から牌を取るまで</strong>。取られたらもう遅い
          </li>
          <li>
            <strong>先に声を出し、それから牌を晒す</strong>。手牌を確認してからで間に合う
          </li>
          <li>
            重なったときの優先順位は <strong>ロン ＞ ポン・カン ＞ チー</strong>。
            チーの声が先でも、ポンが出たらポンが通る
          </li>
          <li>
            鳴いたら<strong>ツモらずにそのまま打牌</strong>する。手牌は晒した分だけ減る
          </li>
        </ul>

        <h3 className={styles.h3}>晒し方で「誰から鳴いたか」を示す</h3>
        <p>
          鳴いた牌は横向きにして、自分の右側に置く。
          <strong>横向きの牌の位置が、その牌をくれた人の方向</strong>を表す。
        </p>
        <div className={styles.seatMelds}>
          {SEATS.map((seat) => (
            <div key={seat} className={styles.seatMeld}>
              <span className={styles.seatMeldLabel}>{seatLabel(seat)}から</span>
              <Meld use={['3m', '4m']} taken="2m" seat={seat} size={30} />
            </div>
          ))}
        </div>

        <h3 className={styles.h3}>鳴いた直後に切れない牌がある</h3>
        <p>
          鳴いた牌そのものと、両面で鳴いたときの反対側の牌は切れない（食い替え）。
          <Tile tile="3m" size={22} /> <Tile tile="4m" size={22} /> を持っていて{' '}
          <Tile tile="2m" size={22} /> をチーしたなら、<Tile tile="2m" size={22} /> と{' '}
          <Tile tile="5m" size={22} /> は切れない。ネット麻雀では自動で押せなくなる部分なので、
          <strong>鳴く前に「鳴いたら何を切るか」まで決めてから</strong>声を出す。
        </p>

        <Callout kind="local">
          発声がどこまで遅れて有効か、食い替えを「同じ牌だけ禁止」とするか「筋も禁止」とするか、
          大明槓した牌で他家がアガったときの責任払いの有無は、場所によって違う。
          このサイトでは筋の食い替えも禁止、という広く使われている形で書いている。
        </Callout>
      </Card>

      <Card>
        <Drill
          title="鳴ける宣言をすべて選ぶ"
          instruction={
            <>
              下の捨て牌に対して<strong>できる宣言をすべて</strong>選ぶ。
              2つ以上できることもある。1つもできないときは「どれも鳴けない」。
            </>
          }
          state={drill}
          onCheck={check}
          canCheck={picked.length > 0}
        >
          <div className={styles.seats}>
            <div className={[styles.seatCell, styles.toimen].join(' ')}>
              <SeatBox seat="toimen" question={question} />
            </div>
            <div className={[styles.seatCell, styles.kamicha].join(' ')}>
              <SeatBox seat="kamicha" question={question} />
            </div>
            <div className={[styles.seatCell, styles.shimocha].join(' ')}>
              <SeatBox seat="shimocha" question={question} />
            </div>
            <div className={[styles.seatCell, styles.me].join(' ')}>
              <div className={[styles.seatBox, styles.meBox].join(' ')}>
                <span className={styles.seatLabel}>自分</span>
              </div>
            </div>
          </div>

          <div className={styles.handWrap}>
            <TileRow>
              {question.hand.map((t, i) => (
                <Tile key={i} tile={t} size={34} />
              ))}
            </TileRow>
          </div>

          <Choices>
            {ANSWER_ORDER.map((a) => (
              <Choice
                key={a}
                state={
                  judged
                    ? question.expected.includes(a)
                      ? 'correct'
                      : picked.includes(a)
                        ? 'wrong'
                        : 'idle'
                    : picked.includes(a)
                      ? 'picked'
                      : 'idle'
                }
                onClick={() => toggle(a)}
                disabled={judged}
              >
                {ANSWER_LABEL[a]}
              </Choice>
            ))}
          </Choices>
        </Drill>
      </Card>
    </>
  )
}

function SeatBox({ seat, question }: { seat: RelativeSeat; question: Question }) {
  const active = question.seat === seat
  return (
    <div className={[styles.seatBox, active && styles.seatActive].filter(Boolean).join(' ')}>
      <span className={styles.seatLabel}>{seatLabel(seat)}</span>
      {active && (
        <>
          <Tile tile={question.discard} size={40} />
          <span className={styles.seatDiscard}>が捨てた</span>
        </>
      )}
    </div>
  )
}
