import { useState, type ReactNode } from 'react'
import { Drill, useDrill } from '../../components/Drill'
import {
  Callout,
  Card,
  Choice,
  Choices,
  Heading,
  Lead,
  Sunk,
  Table,
  numCell,
} from '../../components/ui'
import {
  SEATS,
  calcPayments,
  isDealerSeat,
  seatName,
  type PaymentResult,
  type Seat,
} from '../../core/score'
import styles from './Payment.module.css'

/**
 * 3.4 誰にいくら？
 *
 * 点数が出せても、点棒が動くまでは終わらない。手積みで一番詰まるのがここ。
 * 正解はすべて calcPayments() の戻り値から作る（数値を手打ちしない）。
 */

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 卓の図での位置。東家を手前に置き、東→南→西→北が反時計回りになるように並べる */
const POSITION: Record<Seat, string> = {
  1: styles.posE,
  2: styles.posS,
  3: styles.posW,
  4: styles.posN,
}

/** ツモの言い方。子は「子の分・親の分」、親は「◯◯オール」 */
function tsumoCall(r: PaymentResult, dealerWin: boolean): string {
  return dealerWin ? `${r.fromNonDealer}オール` : `${r.fromNonDealer}・${r.fromDealer}`
}

// --- 読み物で使う小さな表 ------------------------------------------------

function shareRow(fu: number, han: number, dealerWin: boolean) {
  const r = calcPayments({ fu, han, winner: dealerWin ? 1 : 2, tsumo: true })
  return r
}

// --- ドリル1：誰がいくら払うか ------------------------------------------

interface ScorePreset {
  fu: number
  han: number
  yakuman?: number
}

const SCORE_PRESETS: ScorePreset[] = [
  { fu: 30, han: 1 },
  { fu: 30, han: 2 },
  { fu: 30, han: 3 },
  { fu: 30, han: 4 },
  { fu: 40, han: 1 },
  { fu: 40, han: 2 },
  { fu: 40, han: 3 },
  { fu: 40, han: 4 },
  { fu: 20, han: 2 }, // 平和ツモ。ロンでは出ない符なのでツモ固定にする
  { fu: 25, han: 2 },
  { fu: 50, han: 3 },
  { fu: 60, han: 2 },
  { fu: 70, han: 2 },
  { fu: 30, han: 5 },
  { fu: 30, han: 6 },
  { fu: 30, han: 8 },
  { fu: 30, han: 11 },
  { fu: 30, han: 0, yakuman: 1 },
]

interface PayQuestion {
  winner: Seat
  loser: Seat | null
  tsumo: boolean
  fu: number
  han: number
  yakuman: number
  /** 出題文に出す手の大きさ。満貫以上は符を伏せる */
  label: string
  honba: number
  riichiSticks: number
  result: PaymentResult
}

function makePayQuestion(): PayQuestion {
  const preset = pick(SCORE_PRESETS)
  const yakuman = preset.yakuman ?? 0
  const winner = pick(SEATS)
  // 20符はロンでは出ない符なので、出題もツモに限る
  const tsumo = preset.fu === 20 ? true : Math.random() < 0.5
  const others = SEATS.filter((s) => s !== winner)
  const loser = tsumo ? null : pick(others)
  const honba = pick([0, 0, 1, 1, 2, 3])
  const riichiSticks = pick([0, 0, 0, 1, 1, 2])

  const result = calcPayments({
    fu: preset.fu,
    han: preset.han,
    yakuman,
    winner,
    tsumo,
    loser: loser ?? undefined,
    honba,
    riichiSticks,
  })

  const label =
    yakuman > 0
      ? result.limitLabel
      : preset.han >= 5
        ? `${result.limitLabel}（${preset.han}飜）`
        : `${preset.fu}符${preset.han}飜${result.limitLabel ? `（${result.limitLabel}）` : ''}`

  return {
    winner,
    loser,
    tsumo,
    fu: preset.fu,
    han: preset.han,
    yakuman,
    label,
    honba,
    riichiSticks,
    result,
  }
}

/** 座席ごとの積み棒の負担。ロンは放銃者だけ300点×本場、ツモは全員100点×本場 */
function honbaPartOf(q: PayQuestion, seat: Seat): number {
  if (seat === q.winner) return 0
  if (q.tsumo) return q.honba * 100
  return seat === q.loser ? q.honba * 300 : 0
}

function PayBoard({
  q,
  paid,
  income,
  onPaid,
  onIncome,
  judged,
}: {
  q: PayQuestion
  paid: Record<Seat, string>
  income: string
  onPaid: (seat: Seat, value: string) => void
  onIncome: (value: string) => void
  judged: boolean
}) {
  return (
    <div className={styles.board}>
      {SEATS.map((seat) => {
        const isWinner = seat === q.winner
        const isLoser = seat === q.loser
        const value = isWinner ? income : paid[seat]
        const expected = isWinner ? q.result.income : q.result.payments[seat]
        const ok = value.trim() !== '' && Number(value) === expected
        return (
          <div
            key={seat}
            className={[styles.cell, POSITION[seat]].filter(Boolean).join(' ')}
          >
            <div
              className={[
                styles.seat,
                isWinner && styles.seatWinner,
                isLoser && styles.seatLoser,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className={styles.seatHead}>
                <span className={styles.seatName}>{seatName(seat)}</span>
                <span className={styles.seatKind}>{isDealerSeat(seat) ? '親' : '子'}</span>
              </div>
              <span className={styles.roleTag}>
                {isWinner ? '和了' : isLoser ? '放銃' : '　'}
              </span>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{isWinner ? '受け取り' : '支払い'}</span>
                <input
                  className={styles.input}
                  type="number"
                  inputMode="numeric"
                  aria-label={`${seatName(seat)}の${isWinner ? '受け取り' : '支払い'}`}
                  step={100}
                  min={0}
                  value={value}
                  disabled={judged}
                  onChange={(e) =>
                    isWinner ? onIncome(e.target.value) : onPaid(seat, e.target.value)
                  }
                />
              </label>
              {judged && (
                <span className={ok ? styles.markOk : styles.markNg}>
                  {ok ? '正解' : `正しくは ${expected}`}
                </span>
              )}
            </div>
          </div>
        )
      })}

      <div className={[styles.cell, styles.center].join(' ')}>
        <div className={styles.centerBox}>
          <span className={styles.centerMain}>{q.tsumo ? 'ツモ' : 'ロン'}</span>
          <span className={styles.centerSub}>{q.honba}本場</span>
          <span className={styles.centerSub}>供託 {q.riichiSticks}本</span>
        </div>
      </div>
    </div>
  )
}

function PayExplain({ q }: { q: PayQuestion }) {
  const r = q.result
  const dealerWin = isDealerSeat(q.winner)
  const payers = SEATS.filter((s) => s !== q.winner)
  const sum = payers.reduce((acc, s) => acc + r.payments[s], 0)

  let core: ReactNode
  if (!q.tsumo) {
    core = (
      <p>
        ロンなので、素点の{r.points}点は<b>放銃した{seatName(q.loser as Seat)}がひとりで全額</b>払います。
        残りの2人は0点。ここを「みんなで割る」と間違えるのが一番多い型です。
        （{dealerWin ? '親' : '子'}の和了なので基本点{r.base}×{dealerWin ? 6 : 4} = {r.points}）
      </p>
    )
  } else if (dealerWin) {
    core = (
      <p>
        親のツモなので、<b>子3人が同じ額</b>。基本点{r.base}×2 = {r.fromNonDealer}点ずつで、
        発声は「{r.fromNonDealer}オール」。素点の合計は {r.fromNonDealer} × 3 = {r.points}点です。
        親には自分より上の立場がいないので、分け方も均等になります。
      </p>
    )
  } else {
    core = (
      <p>
        子のツモなので、<b>親だけ2倍</b>。親が基本点{r.base}×2 = {r.fromDealer}点、
        子2人が基本点×1 = {r.fromNonDealer}点ずつ。発声は「{r.fromNonDealer}・{r.fromDealer}」
        （少ないほうの子の分を先に言う）。素点の合計は {r.fromDealer} + {r.fromNonDealer} × 2 ={' '}
        {r.points}点です。
      </p>
    )
  }

  return (
    <div className={styles.explainBody}>
      <p className={styles.answerLine}>
        答え：
        {payers.map((s, i) => (
          <span key={s}>
            {i > 0 && ' ／ '}
            {seatName(s)} <b>{r.payments[s]}</b>
          </span>
        ))}
        <br />
        {seatName(q.winner)}の受け取りは <b>{r.income}</b>
      </p>

      {core}

      <p>
        {q.honba === 0 ? (
          <>積み棒は0本なので加算はありません。</>
        ) : q.tsumo ? (
          <>
            {q.honba}本場なので、素点とは別に<b>各家が100点×{q.honba} = {q.honba * 100}点</b>ずつ。
            和了者から見れば {q.honba} × 300 = {r.honbaPoints}点の追加です。
          </>
        ) : (
          <>
            {q.honba}本場なので、素点とは別に<b>放銃者が300点×{q.honba} = {r.honbaPoints}点</b>。
            ツモのときと違って、積み棒も放銃者ひとりの負担です。
          </>
        )}
      </p>

      <p>
        {q.riichiSticks === 0 ? (
          <>場に供託はありません。</>
        ) : (
          <>
            場のリーチ棒{q.riichiSticks}本＝<b>{r.riichiPoints}点</b>は和了者がそのまま拾います。
            これは<b>誰かの支払いではない</b>ので、各家の支払額には入りません。
          </>
        )}
      </p>

      <Table>
        <thead>
          <tr>
            <th>誰が</th>
            <th className={numCell}>素点</th>
            <th className={numCell}>積み棒</th>
            <th className={numCell}>支払い</th>
          </tr>
        </thead>
        <tbody>
          {payers.map((s) => {
            const honbaPart = honbaPartOf(q, s)
            return (
              <tr key={s}>
                <th>
                  {seatName(s)}
                  {isDealerSeat(s) && '（親）'}
                </th>
                <td className={numCell}>{r.payments[s] - honbaPart}</td>
                <td className={numCell}>{honbaPart}</td>
                <td className={numCell}>{r.payments[s]}</td>
              </tr>
            )
          })}
          <tr>
            <th>供託</th>
            <td className={numCell}>—</td>
            <td className={numCell}>—</td>
            <td className={numCell}>{r.riichiPoints}</td>
          </tr>
        </tbody>
      </Table>

      <p className={styles.sub}>
        合計の確認：{payers.map((s) => r.payments[s]).join(' + ')} = {sum}点が3人から出て、
        場の供託{r.riichiPoints}点を足すと {sum} + {r.riichiPoints} = <b>{r.income}点</b>。
        これが{seatName(q.winner)}の受け取りです。払った合計と受け取りが必ず一致します。
      </p>
    </div>
  )
}

function PayDrill() {
  const drill = useDrill(makePayQuestion)
  const { question, result } = drill
  const judged = result !== null

  const empty: Record<Seat, string> = { 1: '', 2: '', 3: '', 4: '' }
  const [paid, setPaid] = useState<Record<Seat, string>>(empty)
  const [income, setIncome] = useState('')
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPaid(empty)
    setIncome('')
  }

  const payers = SEATS.filter((s) => s !== question.winner)
  const filled = payers.every((s) => paid[s].trim() !== '') && income.trim() !== ''

  const check = () => {
    const r = question.result
    const correct =
      payers.every((s) => Number(paid[s]) === r.payments[s]) && Number(income) === r.income
    drill.judge(correct, <PayExplain q={question} />)
  }

  return (
    <Card>
      <Drill
        title="誰がいくら払う？"
        instruction={
          <>
            各家の支払額と、和了者の受け取りを入れます。
            <strong>払わない家には0</strong>を入れてください。積み棒と供託も忘れずに。
          </>
        }
        state={drill}
        onCheck={check}
        canCheck={filled}
      >
        <Sunk>
          <dl className={styles.qList}>
            <div className={styles.qItem}>
              <dt>和了</dt>
              <dd>
                {seatName(question.winner)}（{isDealerSeat(question.winner) ? '親' : '子'}）
              </dd>
            </div>
            <div className={styles.qItem}>
              <dt>和了り方</dt>
              <dd>
                {question.tsumo
                  ? 'ツモ'
                  : `ロン（放銃は${seatName(question.loser as Seat)}）`}
              </dd>
            </div>
            <div className={styles.qItem}>
              <dt>手の大きさ</dt>
              <dd>{question.label}</dd>
            </div>
            <div className={styles.qItem}>
              <dt>積み棒</dt>
              <dd>{question.honba}本場</dd>
            </div>
            <div className={styles.qItem}>
              <dt>供託</dt>
              <dd>{question.riichiSticks}本</dd>
            </div>
          </dl>
        </Sunk>

        <PayBoard
          q={question}
          paid={paid}
          income={income}
          onPaid={(seat, value) => setPaid((prev) => ({ ...prev, [seat]: value }))}
          onIncome={setIncome}
          judged={judged}
        />
        <p className={styles.boardNote}>
          東家（親）が手前。順番は東→南→西→北で、図の上では反時計回りに座っています。
        </p>
      </Drill>
    </Card>
  )
}

// --- ドリル2：ツモの言い方 ----------------------------------------------

interface CallQuestion {
  dealer: boolean
  fu: number
  han: number
  answer: string
  choices: string[]
}

const CALL_FU = [30, 40, 50, 60]

function callOf(fu: number, han: number, dealer: boolean): string {
  const r = calcPayments({ fu, han, winner: dealer ? 1 : 2, tsumo: true })
  return tsumoCall(r, dealer)
}

function makeCallQuestion(): CallQuestion {
  const dealer = Math.random() < 0.5
  const fu = pick(CALL_FU)
  const han = pick([1, 2, 3, 4])
  const answer = callOf(fu, han, dealer)

  const r = calcPayments({ fu, han, winner: dealer ? 1 : 2, tsumo: true })
  const pool = [
    callOf(fu, han, !dealer),
    // 子のツモで「親の分・子の分」と逆に言ってしまう型
    dealer ? `${r.fromNonDealer}・${r.fromNonDealer}` : `${r.fromDealer}・${r.fromNonDealer}`,
    callOf(fu, han < 4 ? han + 1 : han - 1, dealer),
    callOf(fu, han > 1 ? han - 1 : han + 1, dealer),
    callOf(fu === 30 ? 40 : 30, han, dealer),
  ]
  const others = shuffle([...new Set(pool)].filter((v) => v !== answer)).slice(0, 3)
  return { dealer, fu, han, answer, choices: shuffle([answer, ...others]) }
}

function CallDrill() {
  const drill = useDrill(makeCallQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked(null)
  }

  const answer = (value: string) => {
    if (judged) return
    setPicked(value)
    const r = calcPayments({
      fu: question.fu,
      han: question.han,
      winner: question.dealer ? 1 : 2,
      tsumo: true,
    })
    drill.judge(
      value === question.answer,
      <>
        <p className={styles.answerLine}>
          答え：<b>{question.answer}</b>
        </p>
        {question.dealer ? (
          <p>
            親のツモは子3人が同額なので、金額をひとつ言って「オール」を付けます。
            基本点{r.base}×2 = {r.fromNonDealer}なので「{r.fromNonDealer}オール」。
            受け取りの合計は {r.fromNonDealer} × 3 = {r.points}点。
          </p>
        ) : (
          <p>
            子のツモは<b>子の分・親の分の順</b>で言います。数の小さいほうが先。
            基本点{r.base}なので、子は×1で{r.fromNonDealer}、親は×2で{r.fromDealer}。
            よって「{r.fromNonDealer}・{r.fromDealer}」。受け取りの合計は {r.fromNonDealer} × 2 +{' '}
            {r.fromDealer} = {r.points}点。
          </p>
        )}
        <p className={styles.sub}>
          順番を逆に言うと、親と子が反対の額を出してしまいます。
          言い方そのものが「誰がいくら出すか」の指示になっているので、順番は決まりごとです。
        </p>
      </>,
    )
  }

  return (
    <Card>
      <Drill
        title="ツモは何と言う？"
        instruction={<>ツモ和了の申告の仕方を選びます。言い方がそのまま支払いの指示になります。</>}
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>{question.dealer ? '親' : '子'}</b>の
            <b>
              {question.fu}符{question.han}飜
            </b>
            のツモ。何と言って点棒をもらう？
          </p>
        </Sunk>

        <Choices>
          {question.choices.map((c) => (
            <Choice
              key={c}
              state={
                judged
                  ? c === question.answer
                    ? 'correct'
                    : c === picked
                      ? 'wrong'
                      : 'idle'
                  : 'idle'
              }
              onClick={() => answer(c)}
              disabled={judged}
            >
              {c}
            </Choice>
          ))}
        </Choices>
      </Drill>
    </Card>
  )
}

// --- ページ本体 ---------------------------------------------------------

export function Payment() {
  const childTsumo = shareRow(30, 3, false)
  const dealerTsumo = shareRow(30, 3, true)
  const childRon = calcPayments({ fu: 30, han: 3, winner: 2, tsumo: false, loser: 1 })

  return (
    <>
      <Card>
        <Heading no="3.4">誰にいくら？</Heading>
        <Lead>
          点数が出ても、点棒が動くまでは終わりません。手積みで一番止まるのがここです。
          支払いは「素点」「積み棒」「供託」の3つに分けて考えると、迷いがなくなります。
        </Lead>

        <p>
          ネット麻雀では和了ボタンを押した瞬間に点棒が動くので、
          <strong>「3900点」と言われて誰が何点出すのか</strong>を考えた経験がありません。
          ここだけは覚えるしかないのですが、覚えることは多くありません。
        </p>

        <h3 className={styles.h3}>まずロンかツモか</h3>
        <Table>
          <thead>
            <tr>
              <th>和了り方</th>
              <th>払う人</th>
              <th>払わない人</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>ロン</th>
              <td>
                <b>放銃した1人が全額</b>
              </td>
              <td>他の2人は0点</td>
            </tr>
            <tr>
              <th>ツモ</th>
              <td>
                <b>和了者以外の3人</b>が分けて払う
              </td>
              <td>—</td>
            </tr>
          </tbody>
        </Table>
        <p>
          ロンの支払いを3人で割ってしまう間違いがよくあります。
          <strong>ロンは放銃者ひとりの責任</strong>で、他の2人の点棒は1点も動きません。
        </p>

        <h3 className={styles.h3}>ツモの分け方</h3>
        <p>
          3.3 で見たとおり、和了者が受け取る合計は<strong>子なら基本点×4、親なら基本点×6</strong>。
          ツモはこの合計を3人で分けるだけです。分け方は2種類しかありません。
        </p>

        <div className={styles.shareGrid}>
          <div className={styles.shareBox}>
            <div className={styles.shareTitle}>子のツモ</div>
            <p className={styles.shareBody}>
              <strong>親から2倍、子2人から1倍ずつ</strong>。1 + 1 + 2 = 4 で、合計が基本点×4になります。
              親は取り分が多いぶん、支払いも多い、と覚えると忘れません。
            </p>
            <div className={styles.shareValue}>
              30符3飜なら {childTsumo.fromNonDealer}・{childTsumo.fromDealer}
            </div>
            <div className={styles.shareNote}>
              子{childTsumo.fromNonDealer} × 2人 ＋ 親{childTsumo.fromDealer} ＝{' '}
              {childTsumo.points}点
            </div>
          </div>
          <div className={styles.shareBox}>
            <div className={styles.shareTitle}>親のツモ</div>
            <p className={styles.shareBody}>
              <strong>子3人が同額</strong>。2 + 2 + 2 = 6 で、合計が基本点×6になります。
              親には親がいないので、分け方は均等です。
            </p>
            <div className={styles.shareValue}>
              30符3飜なら {dealerTsumo.fromNonDealer}オール
            </div>
            <div className={styles.shareNote}>
              {dealerTsumo.fromNonDealer} × 3人 ＝ {dealerTsumo.points}点
            </div>
          </div>
        </div>

        <p>
          言い方も決まっています。<strong>子のツモは「子の分・親の分」の順</strong>で
          「{childTsumo.fromNonDealer}・{childTsumo.fromDealer}」、
          <strong>親のツモは「◯◯オール」</strong>で「{dealerTsumo.fromNonDealer}オール」。
          この発声がそのまま支払いの指示になるので、順番を逆にすると点棒が逆に動きます。
        </p>

        <Callout>
          <p>
            切り上げは<b>ひとりが払う額ごと</b>に行うので、同じ手でもツモの合計はロンより少し多くなることがあります。
            子の30符3飜なら、ロンは{childRon.ronPayment}点、ツモは
            {childTsumo.fromNonDealer}・{childTsumo.fromDealer}で合計{childTsumo.points}点。
            どちらも正しい額です。
          </p>
        </Callout>

        <h3 className={styles.h3}>積み棒（本場）</h3>
        <p>
          親が続いたり流局したりすると、親が卓の右手前に100点棒を置きます。これが本場の数です。
          <strong>1本場につき300点</strong>が、素点とは別に和了者へ移ります。出どころだけが和了り方で変わります。
        </p>
        <Table>
          <thead>
            <tr>
              <th>和了り方</th>
              <th>1本場あたり誰がいくら</th>
              <th className={numCell}>和了者の増分</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>ロン</th>
              <td>放銃者だけが +300点</td>
              <td className={numCell}>+300</td>
            </tr>
            <tr>
              <th>ツモ</th>
              <td>3人がそれぞれ +100点</td>
              <td className={numCell}>+300</td>
            </tr>
          </tbody>
        </Table>
        <p>
          <strong>和了者の受け取りはどちらも1本場300点</strong>で同じ。違うのは負担の分け方だけです。
          ツモの100点ずつは端数に見えますが、100点棒が卓上にあるので、そのまま払えます。
        </p>

        <h3 className={styles.h3}>供託（リーチ棒）</h3>
        <p>
          リーチのときに出した1000点棒は、卓の中央に置かれたままになります。これが供託です。
          <strong>和了した人が場に出ている供託を全部もらいます</strong>。
        </p>
        <ul>
          <li>
            供託は<strong>誰かの支払いではない</strong>。すでに場に出ている棒を拾うだけなので、
            各家の支払額には足さない
          </li>
          <li>自分がリーチしていて自分が和了ったなら、自分の出した1000点も自分に戻る</li>
          <li>流局したら供託は場に残り、次の局の和了者が持っていく</li>
        </ul>

        <h3 className={styles.h3}>「2000点は誰から？」で固まらないために</h3>
        <p>
          点数を言われてから点棒が動くまで、順番はいつも同じです。
          この3つを口の中で唱えるだけで、卓上で止まらなくなります。
        </p>
        <ol className={styles.steps}>
          <li>
            <b>素点を配る</b>：ロンなら放銃者に全額。ツモなら「子の分・親の分」か「オール」で3人へ
          </li>
          <li>
            <b>積み棒を足す</b>：ロンなら放銃者に +300×本場。ツモなら各家に +100×本場
          </li>
          <li>
            <b>供託を拾う</b>：場の1000点棒を全部自分の前へ。ここは誰の支払いでもない
          </li>
        </ol>
        <p>
          「2000点」と言われて迷うのは、それがロンの総額なのかツモの分け前なのかが決まっていないからです。
          <strong>金額を聞く前に、まずロンかツモかを確認する</strong>。
          ロンなら1人から2000点、親のツモなら「2000オール」で3人から2000点ずつ、
          子のツモなら「◯◯・2000」の親の分、と意味がまったく変わります。
        </p>

        <Callout kind="warn">
          <p>
            点棒を出すのは<strong>払う人が自分で</strong>。和了者が他人の点箱から取ることはしません。
            お釣りが出ない組み合わせで出すのが礼儀ですが、崩せない場合は先に両替してもらいます。
          </p>
        </Callout>

        <Callout kind="local">
          <p>
            2人が同時にロンできる場合（ダブロン）を認めるかどうかは場所によって違います。
            このサイトでは<strong>頭ハネ</strong>（放銃者から見て順番の近いほうだけが和了る）を前提にしており、
            積み棒も供託もその1人が受け取ります。ダブロンを認める場合は、積み棒と供託を誰が取るかを
            打ち始める前に決めておいてください。
          </p>
        </Callout>
      </Card>

      <PayDrill />
      <CallDrill />
    </>
  )
}
