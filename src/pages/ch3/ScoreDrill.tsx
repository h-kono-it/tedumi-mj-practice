import { useState } from 'react'
import { Tile } from '../../components/Tile'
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
  TileRow,
  numCell,
} from '../../components/ui'
import { HandView } from './HandView'
import { isMenzen } from '../../core/hand'
import type { WinContext } from '../../core/hand'
import type { PaymentResult, Seat } from '../../core/score'
import {
  callOf,
  makeCallQuestion,
  makeReverseQuestion,
  makeTotalQuestion,
  makeTsumoQuestion,
  payOf,
} from './scoreDrillQuestions'
import type {
  CallQuestion,
  ReverseQuestion,
  TotalQuestion,
  TsumoQuestion,
} from './scoreDrillQuestions'
import { basePoints, limitLabelOf, ronOf, tsumoOf } from './scoreTable'
import styles from './ScoreDrill.module.css'

/**
 * 3.6 点数計算ドリル
 *
 * 3.1〜3.4 で分けて練習したものを、実戦と同じ形でまとめて出す。
 * 正解はすべて core/score に計算させ、このファイルには手打ちの数値を置かない。
 */

const WIND_NAMES = ['', '東', '南', '西', '北']

const SEAT_NAMES = ['', '東家', '南家', '西家', '北家']

/** 基本点の出し方の説明。満貫以上は符を見ないことをそのまま書く */
function BaseLine({ fu, han }: { fu: number; han: number }) {
  const base = basePoints(fu, han)
  const raw = fu * 2 ** (han + 2)
  const label = limitLabelOf(fu, han)
  if (han >= 5) {
    return (
      <p>
        {han}飜は{label}なので符は見ません。基本点は<b>{base}</b>で固定です。
      </p>
    )
  }
  return (
    <p>
      基本点は {fu} × 2<sup>{han}+2</sup> = {raw}
      {base !== raw && <>（2000で頭打ちなので {base}。つまり{label}）</>}。
    </p>
  )
}

// --- ドリル1：ツモの言い方 ----------------------------------------------

function TsumoExplain({ q }: { q: TsumoQuestion }) {
  const p = tsumoOf(q.fu, q.han, q.dealer)
  const base = p.base
  return (
    <>
      <p className={styles.answerLine}>
        答え：<b>{q.answer}</b>
      </p>
      <BaseLine fu={q.fu} han={q.han} />
      {q.dealer ? (
        <p>
          親のツモは<b>子3人から基本点×2ずつ</b>。{base} × 2 = {base * 2}
          {base * 2 !== p.fromNonDealer && <>、100点未満を切り上げて {p.fromNonDealer}</>}
          。3人から同じ額なので「{p.fromNonDealer}オール」。合計 {p.points}点。
        </p>
      ) : (
        <p>
          子のツモは<b>親から基本点×2、子2人から基本点×1ずつ</b>。 親は {base} × 2 = {base * 2}
          {base * 2 !== p.fromDealer && <>→{p.fromDealer}</>}、子は {base}
          {base !== p.fromNonDealer && <>→{p.fromNonDealer}</>}。 言うときは
          <b>子の額を先、親の額を後</b>にして「{q.answer}」。合計 {p.points}点。
        </p>
      )}
      <p className={styles.sub}>
        切り上げは<b>ひとりが払う額ごと</b>。同じ手をロンしていたら{' '}
        {q.fu === 20 ? '（20符はロンでは出ない符）' : `${ronOf(q.fu, q.han, q.dealer)}点`}
        で、ツモの合計とは少しずれることがあります。
      </p>
    </>
  )
}

// --- ドリル2：実戦形式 --------------------------------------------------

function CallExplain({ q }: { q: CallQuestion }) {
  const p = payOf(q.fu, q.han, q.dealer, q.tsumo)
  const mult = q.dealer ? 6 : 4
  return (
    <>
      <p className={styles.answerLine}>
        答え：<b>{q.answer}</b>
      </p>
      <BaseLine fu={q.fu} han={q.han} />
      {q.tsumo ? (
        <p>
          {q.dealer
            ? `親のツモなので子3人から基本点×2ずつ。${p.base} × 2 を切り上げて ${p.fromNonDealer}、「${q.answer}」。`
            : `子のツモなので親から基本点×2、子から×1ずつ。${p.fromNonDealer}・${p.fromDealer} の順に言います。`}
          合計 {p.points}点。
        </p>
      ) : (
        <p>
          {q.dealer ? '親' : '子'}のロンは基本点×{mult}。{p.base} × {mult} = {p.base * mult}
          {p.base * mult !== p.ronPayment && <>、100点未満を切り上げて {p.ronPayment}</>}。
        </p>
      )}
      <p className={styles.sub}>
        同じ符・飜を{q.dealer ? '子' : '親'}が和了っていたら{' '}
        {callOf(q.fu, q.han, !q.dealer, q.tsumo)}。
        {q.tsumo ? 'ロンなら ' + callOf(q.fu, q.han, q.dealer, false) : 'ツモなら ' + callOf(q.fu, q.han, q.dealer, true)}
        です。
      </p>
    </>
  )
}

// --- ドリル3：点数から符と飜を逆に引く ----------------------------------

function ReverseExplain({ q }: { q: ReverseQuestion }) {
  const { fu, han, value } = q.entry
  const base = basePoints(fu, han)
  const mult = q.dealer ? 6 : 4
  return (
    <>
      <p className={styles.answerLine}>
        答え：<b>{q.answer}</b>
      </p>
      <p>
        {q.dealer ? '親' : '子'}のロンは基本点×{mult}なので、{value} ÷ {mult} でおよそ{' '}
        {Math.round(value / mult)}が基本点。{fu} × 2<sup>{han}+2</sup> = {fu * 2 ** (han + 2)}
        {base !== fu * 2 ** (han + 2) && <>（頭打ちで {base}）</>}
        がこれに当たります。
      </p>
      <p className={styles.sub}>
        隣とくらべると、{fu}符{han + 1}飜なら {ronOf(fu, han + 1, q.dealer)}点、
        {q.dealer ? '子' : '親'}が同じ手を和了れば {ronOf(fu, han, !q.dealer)}点。
        点数から符と飜を戻せると、他家の申告が合っているかも確かめられます。
      </p>
    </>
  )
}

// --- ドリル4：手牌から点数まで ------------------------------------------

function Situation({ ctx, loser }: { ctx: WinContext; loser: Seat }) {
  const chips = [
    `${WIND_NAMES[ctx.roundWind]}場`,
    `自風 ${WIND_NAMES[ctx.seatWind]}${ctx.seatWind === 1 ? '（親）' : '（子）'}`,
    ctx.tsumo ? 'ツモ' : `ロン（${SEAT_NAMES[loser]}から）`,
    isMenzen(ctx) ? '門前' : '鳴きあり',
  ]
  if (ctx.riichi) chips.push('立直')
  if (ctx.ippatsu) chips.push('一発')

  return (
    <div className={styles.situation}>
      <div className={styles.chips}>
        {chips.map((c) => (
          <span key={c} className={styles.chip}>
            {c}
          </span>
        ))}
      </div>
      <div className={styles.indicators}>
        <div className={styles.indicator}>
          <span className={styles.indicatorLabel}>ドラ表示牌</span>
          <TileRow>
            {(ctx.doraIndicators ?? []).map((t, i) => (
              <Tile key={i} tile={t} size={28} />
            ))}
          </TileRow>
        </div>
        {/* 裏ドラは立直して和了ったときだけめくる */}
        {ctx.uraIndicators && (
          <div className={styles.indicator}>
            <span className={styles.indicatorLabel}>裏ドラ表示牌</span>
            <TileRow>
              {ctx.uraIndicators.map((t, i) => (
                <Tile key={i} tile={t} size={28} />
              ))}
            </TileRow>
          </div>
        )}
      </div>
    </div>
  )
}

function TotalExplain({ q }: { q: TotalQuestion }) {
  const { result, ctx } = q
  const p = result.payment as PaymentResult
  const fu = result.fu
  const yakuman = result.yakumanMultiplier

  return (
    <>
      <p className={styles.answerLine}>
        答え：{q.asksHan && <b>{q.asksFu ? `${fu?.fu}符 ` : ''}{result.han}飜 </b>}
        <b>{q.answer}</b>
        {p.limitLabel && <>（{p.limitLabel}）</>}
      </p>

      <div className={styles.breakdown}>
        <div className={styles.breakdownCol}>
          <div className={styles.breakdownHead}>役</div>
          <ul className={styles.list}>
            {result.yaku.map((y) => (
              <li key={y.name}>
                {y.name}
                {y.yakuman === 0 && <span className={styles.listNum}>{y.han}飜</span>}
              </li>
            ))}
            {result.dora.dora > 0 && (
              <li>
                ドラ<span className={styles.listNum}>{result.dora.dora}飜</span>
              </li>
            )}
            {result.dora.red > 0 && (
              <li>
                赤ドラ<span className={styles.listNum}>{result.dora.red}飜</span>
              </li>
            )}
            {result.dora.ura > 0 && (
              <li>
                裏ドラ<span className={styles.listNum}>{result.dora.ura}飜</span>
              </li>
            )}
            {yakuman === 0 && (
              <li className={styles.listTotal}>
                合計<span className={styles.listNum}>{result.han}飜</span>
              </li>
            )}
          </ul>
        </div>

        {fu && yakuman === 0 && (
          <div className={styles.breakdownCol}>
            <div className={styles.breakdownHead}>符</div>
            <ul className={styles.list}>
              {fu.items.map((item, i) => (
                <li key={i}>
                  {item.label}
                  <span className={styles.listNum}>{item.fu}符</span>
                </li>
              ))}
              <li className={styles.listTotal}>
                {fu.raw === fu.fu ? '合計' : `${fu.raw} を切り上げて`}
                <span className={styles.listNum}>{fu.fu}符</span>
              </li>
            </ul>
          </div>
        )}
      </div>

      {yakuman > 0 ? (
        <p>
          役満は符も飜も見ません。基本点は8000で固定、{q.dealer ? '親' : '子'}のロンは×
          {q.dealer ? 6 : 4}で {p.ronPayment}点です。
        </p>
      ) : (
        <>
          <BaseLine fu={fu?.fu ?? 0} han={result.han} />
          <p>
            {q.dealer ? '親' : '子'}の{ctx.tsumo ? 'ツモ' : 'ロン'}なので{' '}
            {ctx.tsumo
              ? q.dealer
                ? `子3人から基本点×2ずつで「${q.answer}」`
                : `親から×2・子から×1ずつで「${q.answer}」`
              : `基本点×${q.dealer ? 6 : 4}で ${p.ronPayment}点`}
            。素点の合計は {p.points}点。
          </p>
        </>
      )}

      <p className={styles.point}>{q.scenario.point}</p>
    </>
  )
}

// --- ページ本体 ---------------------------------------------------------

export function ScoreDrill() {
  return (
    <>
      <Card>
        <Heading no="3.6">点数計算ドリル</Heading>
        <Lead>
          3.1 から 3.4 までを、実戦と同じ順番でまとめて練習します。
          分からなくなったら <a href="#/3-5">3.5 点数表</a> を別のタブで開いておいてください。
        </Lead>

        <p>
          手積みで点数計算に詰まるのは、計算ができないからではなく
          <strong>どの順に何を決めればいいかが曖昧だから</strong>です。
          卓上でやることは毎回この4つだけです。
        </p>

        <Table>
          <thead>
            <tr>
              <th className={numCell}>順</th>
              <th>やること</th>
              <th>言えるようになる形</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={numCell}>1</td>
              <td>役を数えて飜を出す</td>
              <td>「立直・ツモ・平和・ドラ1で4飜」</td>
            </tr>
            <tr>
              <td className={numCell}>2</td>
              <td>5飜以上なら符は飛ばす</td>
              <td>「満貫」</td>
            </tr>
            <tr>
              <td className={numCell}>3</td>
              <td>4飜以下なら符を数える</td>
              <td>「30符」</td>
            </tr>
            <tr>
              <td className={numCell}>4</td>
              <td>親子とツモロンで額にする</td>
              <td>「2000・3900」「7700点」</td>
            </tr>
          </tbody>
        </Table>

        <Callout>
          <p>
            言うときの決まりだけ先に押さえます。ロンは<strong>合計の1つの数字</strong>、
            子のツモは<strong>子の額・親の額</strong>の2つ、親のツモは
            <strong>「◯◯オール」</strong>。 この形で言えれば、卓の全員が同じ理解になります。
          </p>
        </Callout>
      </Card>

      <TsumoDrill />
      <CallDrill />
      <ReverseDrill />
      <TotalDrill />
    </>
  )
}

// --- ドリルの実装 -------------------------------------------------------

/** 選択肢を1つ選んだ瞬間に採点する、文字列回答のドリル共通部分 */
function PickOne({
  choices,
  answer,
  picked,
  judged,
  onPick,
}: {
  choices: string[]
  answer: string
  picked: string | null
  judged: boolean
  onPick: (value: string) => void
}) {
  return (
    <Choices>
      {choices.map((v) => (
        <Choice
          key={v}
          state={
            judged
              ? v === answer
                ? 'correct'
                : v === picked
                  ? 'wrong'
                  : 'idle'
              : v === picked
                ? 'picked'
                : 'idle'
          }
          onClick={() => onPick(v)}
          disabled={judged}
        >
          {v}
        </Choice>
      ))}
    </Choices>
  )
}

function usePicked<Q>(question: Q) {
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked(null)
  }
  return [picked, setPicked] as const
}

function TsumoDrill() {
  const drill = useDrill(makeTsumoQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [picked, setPicked] = usePicked(question)

  const answer = (value: string) => {
    if (judged) return
    setPicked(value)
    drill.judge(value === question.answer, <TsumoExplain q={question} />)
  }

  return (
    <Card>
      <Drill
        title="ツモの言い方"
        instruction={
          <>
            ツモは払う人が3人いるので、額を分けて言います。
            <strong>子は「子の額・親の額」、親は「◯◯オール」</strong>。
          </>
        }
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>{question.dealer ? '親' : '子'}</b>が{' '}
            <b>
              {question.fu}符{question.han}飜
            </b>{' '}
            を<b>ツモ</b>。何と言う？
          </p>
        </Sunk>
        <PickOne
          choices={question.choices}
          answer={question.answer}
          picked={picked}
          judged={judged}
          onPick={answer}
        />
      </Drill>
    </Card>
  )
}

function CallDrill() {
  const drill = useDrill(makeCallQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [picked, setPicked] = usePicked(question)

  const answer = (value: string) => {
    if (judged) return
    setPicked(value)
    drill.judge(value === question.answer, <CallExplain q={question} />)
  }

  const label = limitLabelOf(question.fu, question.han)

  return (
    <Card>
      <Drill
        title="親子とツモロンの総当たり"
        instruction={
          <>
            席・ツモロン・符・飜がすべてランダムに変わります。表は見られません。
            80符以上や満貫以上も混ざります。
          </>
        }
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>
              {SEAT_NAMES[question.seat]}（{question.dealer ? '親' : '子'}）
            </b>
            の和了。
            <b>
              {question.fu}符{question.han}飜
            </b>
            {label && <>（{label}）</>}を<b>{question.tsumo ? 'ツモ' : 'ロン'}</b>。何と言う？
          </p>
        </Sunk>
        <PickOne
          choices={question.choices}
          answer={question.answer}
          picked={picked}
          judged={judged}
          onPick={answer}
        />
      </Drill>
    </Card>
  )
}

function ReverseDrill() {
  const drill = useDrill(makeReverseQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [picked, setPicked] = usePicked(question)

  const answer = (value: string) => {
    if (judged) return
    setPicked(value)
    drill.judge(value === question.answer, <ReverseExplain q={question} />)
  }

  return (
    <Card>
      <Drill
        title="点数から符と飜を戻す"
        instruction={
          <>
            申告された点数だけが分かっている状態です。
            <strong>何符何飜だったのか</strong>を逆に当てます。他家の申告を検算する練習です。
          </>
        }
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>{question.dealer ? '親' : '子'}</b>が<b>ロン</b>で{' '}
            <b>{question.entry.value}点</b>。符と飜は？
          </p>
        </Sunk>
        <PickOne
          choices={question.choices}
          answer={question.answer}
          picked={picked}
          judged={judged}
          onPick={answer}
        />
      </Drill>
    </Card>
  )
}

function TotalDrill() {
  const drill = useDrill(makeTotalQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [fuInput, setFuInput] = useState('')
  const [hanInput, setHanInput] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setFuInput('')
    setHanInput('')
    setPicked(null)
  }

  const expectedFu = question.result.fu?.fu ?? 0
  const expectedHan = question.result.han
  const fuOk = !question.asksFu || Number(fuInput) === expectedFu
  const hanOk = !question.asksHan || Number(hanInput) === expectedHan
  const pointOk = picked === question.answer

  const check = () => {
    if (judged) return
    drill.judge(
      fuOk && hanOk && pointOk,
      <>
        {question.asksHan && (
          <div className={styles.marks}>
            <span>
              飜の回答：
              <b className={hanOk ? styles.ok : styles.ng}>{hanInput || '—'}飜</b>
              {!hanOk && <span className={styles.ng}>（正しくは {expectedHan}飜）</span>}
            </span>
            {question.asksFu && (
              <span>
                符の回答：
                <b className={fuOk ? styles.ok : styles.ng}>{fuInput || '—'}符</b>
                {!fuOk && <span className={styles.ng}>（正しくは {expectedFu}符）</span>}
              </span>
            )}
          </div>
        )}
        <TotalExplain q={question} />
      </>,
    )
  }

  const decomp = question.result.decomposition

  return (
    <Card>
      <Drill
        title="手牌から点数まで"
        instruction={
          <>
            和了した手をそのまま出します。<strong>飜・符・点数</strong>を順に答えてください。
            満貫以上なら符は聞きません。符が点数に効かないからで、
            <strong>聞かれないこと自体がやめてよい合図</strong>です。
          </>
        }
        state={drill}
        onCheck={check}
        canCheck={
          picked !== null &&
          (!question.asksFu || fuInput.trim() !== '') &&
          (!question.asksHan || hanInput.trim() !== '')
        }
      >
        <Sunk>
          {decomp && <HandView ctx={question.ctx} decomp={decomp} />}
          <Situation ctx={question.ctx} loser={question.loser} />
        </Sunk>

        {question.asksHan && (
          <div className={styles.inputs}>
            {/* 数える順は飜が先。飜の欄は常に出るので、符が消えても位置が動かない */}
            <label className={styles.inputRow}>
              <span className={styles.inputLabel}>飜</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={26}
                className={[styles.input, judged && (hanOk ? styles.inputOk : styles.inputNg)]
                  .filter(Boolean)
                  .join(' ')}
                value={hanInput}
                onChange={(e) => setHanInput(e.target.value)}
                disabled={judged}
              />
            </label>
            {question.asksFu && (
              <label className={styles.inputRow}>
                <span className={styles.inputLabel}>符</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={20}
                  max={200}
                  step={5}
                  className={[styles.input, judged && (fuOk ? styles.inputOk : styles.inputNg)]
                    .filter(Boolean)
                    .join(' ')}
                  value={fuInput}
                  onChange={(e) => setFuInput(e.target.value)}
                  disabled={judged}
                />
              </label>
            )}
          </div>
        )}

        <p className={styles.pickLabel}>点数は？</p>
        <PickOne
          choices={question.choices}
          answer={question.answer}
          picked={picked}
          judged={judged}
          onPick={(v) => {
            if (!judged) setPicked(v)
          }}
        />
      </Drill>
    </Card>
  )
}
