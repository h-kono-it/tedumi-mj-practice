import { useState } from 'react'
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
import { basePoints, calcPayments, type PaymentResult, type Seat } from '../../core/score'
import styles from './Points.module.css'

/**
 * 3.3 点数計算
 *
 * 符と飜が出たあと、点数の数字にするところ。
 * 表示する数値はすべて core/score の calcPayments() から作る（手打ちしない）。
 */

const FU_LIST = [20, 25, 30, 40, 50, 60, 70]
const HAN_LIST = [1, 2, 3, 4]

/** 満貫以上の区切り。代表の飜数と、その帯に入る飜の範囲 */
const LIMIT_TIERS = [
  { han: 5, name: '満貫', range: '5飜' },
  { han: 6, name: '跳満', range: '6〜7飜' },
  { han: 8, name: '倍満', range: '8〜10飜' },
  { han: 11, name: '三倍満', range: '11〜12飜' },
  { han: 13, name: '数え役満', range: '13飜以上' },
]

function winnerSeat(dealer: boolean): Seat {
  return dealer ? 1 : 2
}

function loserSeat(dealer: boolean): Seat {
  return dealer ? 2 : 1
}

function ronOf(fu: number, han: number, dealer: boolean): number {
  return calcPayments({
    fu,
    han,
    winner: winnerSeat(dealer),
    tsumo: false,
    loser: loserSeat(dealer),
  }).ronPayment
}

function tsumoOf(fu: number, han: number, dealer: boolean): PaymentResult {
  return calcPayments({ fu, han, winner: winnerSeat(dealer), tsumo: true })
}

/** ツモの言い方。子は「子の分・親の分」、親は「◯◯オール」 */
function tsumoLabel(fu: number, han: number, dealer: boolean): string {
  const p = tsumoOf(fu, han, dealer)
  return dealer ? `${p.fromNonDealer}オール` : `${p.fromNonDealer}・${p.fromDealer}`
}

function limitLabelOf(fu: number, han: number): string {
  return calcPayments({ fu, han, winner: 2, tsumo: false, loser: 1 }).limitLabel
}

/**
 * その符×飜が実際に起きうるか。
 * 20符は平和ツモだけ（門前ロンなら+10符で30符になる）ので、ロンの欄が埋まらない。
 * 20符・25符の1飜も、平和ツモ2飜／七対子2飜が下限なので存在しない。
 */
function cellKinds(fu: number, han: number): { ron: boolean; tsumo: boolean } {
  if ((fu === 20 || fu === 25) && han === 1) return { ron: false, tsumo: false }
  if (fu === 20) return { ron: false, tsumo: true }
  return { ron: true, tsumo: true }
}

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

/** 表と満貫以上に実際に出てくる点数の全部。候補が足りないときの埋め合わせに使う */
const ALL_RON_VALUES: number[] = [
  ...new Set(
    [false, true].flatMap((dealer) => [
      ...FU_LIST.flatMap((fu) =>
        HAN_LIST.filter((han) => cellKinds(fu, han).ron).map((han) => ronOf(fu, han, dealer)),
      ),
      ...LIMIT_TIERS.map((t) => ronOf(30, t.han, dealer)),
    ]),
  ),
]

/**
 * 正解＋紛らわしい3つ。並びは昇順にして、位置から答えが割れないようにする。
 * 用意した候補が3つに満たないときは、実在する点数の中から額の近いものを借りる。
 */
function buildChoices(answer: number, pool: number[]): number[] {
  const others = shuffle([...new Set(pool)].filter((v) => v !== answer))
  if (others.length < 3) {
    const near = ALL_RON_VALUES.filter((v) => v !== answer && !others.includes(v)).sort(
      (a, b) => Math.abs(a - answer) - Math.abs(b - answer),
    )
    others.push(...near.slice(0, 3 - others.length))
  }
  return [answer, ...others.slice(0, 3)].sort((a, b) => a - b)
}

// --- 早見表 -------------------------------------------------------------

function ScoreTable({
  dealer,
  highlight,
}: {
  dealer: boolean
  highlight?: { fu: number; han: number } | null
}) {
  return (
    <Table>
      <thead>
        <tr>
          <th>{dealer ? '親の和了' : '子の和了'}</th>
          {HAN_LIST.map((han) => (
            <th key={han} className={numCell}>
              {han}飜
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {FU_LIST.map((fu) => (
          <tr key={fu}>
            <th>{fu}符</th>
            {HAN_LIST.map((han) => {
              const kinds = cellKinds(fu, han)
              const hit = highlight != null && highlight.fu === fu && highlight.han === han
              return (
                <td
                  key={han}
                  className={[numCell, styles.cell, hit && styles.hit].filter(Boolean).join(' ')}
                >
                  {kinds.ron || kinds.tsumo ? (
                    <>
                      <span className={styles.ron}>
                        {kinds.ron ? ronOf(fu, han, dealer) : '—'}
                      </span>
                      <span className={styles.tsumo}>
                        {kinds.tsumo ? tsumoLabel(fu, han, dealer) : '—'}
                      </span>
                    </>
                  ) : (
                    <span className={styles.none}>—</span>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

function TableLegend() {
  return (
    <p className={styles.legend}>
      上段が<strong>ロン</strong>（放銃者ひとりが払う額）、下段が<strong>ツモ</strong>。
      子のツモは「子の分・親の分」、親のツモは「◯◯オール」で書いています。
    </p>
  )
}

// --- ドリル1・2：点数を答える -------------------------------------------

interface PointQuestion {
  dealer: boolean
  fu: number
  /** 満貫以上のときは代表の飜数が入る */
  han: number
  isLimit: boolean
  answer: number
  choices: number[]
}

const GRID_FU = [25, 30, 40, 50, 60, 70]

/** 符×飜の表から1問。紛らわしい候補は「親子の取り違え」「隣の符」「隣の飜」から作る */
function makeGridQuestion(dealer: boolean): PointQuestion {
  const fu = pick(GRID_FU)
  const han = pick(fu === 25 ? [2, 3, 4] : HAN_LIST)
  const answer = ronOf(fu, han, dealer)

  const pool: number[] = [ronOf(fu, han, !dealer), dealer ? 12000 : 8000]
  for (const h of [han - 1, han + 1]) {
    if (h >= 1 && h <= 4 && cellKinds(fu, h).ron) pool.push(ronOf(fu, h, dealer))
  }
  const i = GRID_FU.indexOf(fu)
  for (const f of [GRID_FU[i - 1], GRID_FU[i + 1]]) {
    if (f !== undefined && cellKinds(f, han).ron) pool.push(ronOf(f, han, dealer))
  }
  // 候補が足りないときの保険。よくある点数から借りる
  pool.push(ronOf(40, han, dealer), ronOf(30, han, dealer))

  return { dealer, fu, han, isLimit: limitLabelOf(fu, han) !== '', answer, choices: buildChoices(answer, pool) }
}

/** 満貫以上から1問。符は関係ないので、あえて符も添えて出す */
function makeLimitQuestion(dealer: boolean): PointQuestion {
  const t = Math.floor(Math.random() * LIMIT_TIERS.length)
  const fu = pick([30, 40, 50])
  const han = LIMIT_TIERS[t].han
  const answer = ronOf(fu, han, dealer)

  const pool: number[] = [ronOf(fu, han, !dealer)]
  for (const k of [t - 1, t + 1]) {
    if (LIMIT_TIERS[k]) pool.push(ronOf(fu, LIMIT_TIERS[k].han, dealer))
  }
  pool.push(ronOf(30, 4, dealer), ronOf(40, 4, dealer))

  return { dealer, fu, han, isLimit: true, answer, choices: buildChoices(answer, pool) }
}

function makeLookupQuestion(): PointQuestion {
  return makeGridQuestion(Math.random() < 0.5)
}

function makeMentalQuestion(): PointQuestion {
  const dealer = Math.random() < 0.5
  return Math.random() < 0.55 ? makeGridQuestion(dealer) : makeLimitQuestion(dealer)
}

function PointExplain({ q }: { q: PointQuestion }) {
  const label = limitLabelOf(q.fu, q.han)
  const base = basePoints(q.fu, q.han)
  const mult = q.dealer ? 6 : 4
  const who = q.dealer ? '親' : '子'
  const other = ronOf(q.fu, q.han, !q.dealer)

  return (
    <>
      <p className={styles.answerLine}>
        答え：<b>{q.answer}点</b>
        {label && <>（{label}）</>}
      </p>
      {q.han >= 5 ? (
        <p>
          {q.han}飜は{label}なので、符は見なくてよい。基本点は{base}で固定。
          {who}のロンは基本点×{mult}なので {base} × {mult} = <b>{q.answer}</b>。
        </p>
      ) : (
        <p>
          基本点は {q.fu} × 2<sup>{q.han}+2</sup> = {q.fu * 2 ** (q.han + 2)}
          {base !== q.fu * 2 ** (q.han + 2) && <>（2000で頭打ちなので{base}）</>}。
          {who}のロンは基本点×{mult}なので {base} × {mult} = {base * mult}
          {base * mult !== q.answer && <>、100点未満を切り上げて {q.answer}</>}。
          {label && <>この符と飜では基本点が2000に達するので{label}になる。</>}
        </p>
      )}
      <p className={styles.sub}>
        同じ手を{q.dealer ? '子' : '親'}が和了っていたら {other}点。
        {q.dealer ? '親は子の1.5倍' : '子は親の3分の2'}なので、まず親か子かを確かめる。
      </p>
    </>
  )
}

// --- ドリル3：満貫以上の判定 --------------------------------------------

const LIMIT_CHOICES = ['満貫未満', '満貫', '跳満', '倍満', '三倍満', '数え役満']

interface LimitQuestion {
  fu: number
  han: number
  answer: string
}

function makeLimitNameQuestion(): LimitQuestion {
  const fu = pick([30, 40, 50, 60, 70])
  const han = pick([3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
  const answer = limitLabelOf(fu, han) || '満貫未満'
  return { fu, han, answer }
}

// --- ページ本体 ---------------------------------------------------------

export function Points() {
  return (
    <>
      <Card>
        <Heading no="3.3">点数計算</Heading>
        <Lead>
          符と飜が出たら、あとは決まった倍率をかけるだけ。実戦では表を覚えてしまうほうが速いので、
          表そのものを引けるようにします。
        </Lead>

        <p>
          3.0 で見たとおり、点数はいったん<strong>基本点</strong>を通します。
          基本点は <span className={styles.inline}>符 × 2の（飜+2）乗</span>。
          そこにかける倍率が、親か子か・ロンかツモかで決まります。
        </p>

        <h3 className={styles.h3}>基本点にかける倍率</h3>
        <Table>
          <thead>
            <tr>
              <th>和了者</th>
              <th>ロン</th>
              <th>ツモ</th>
              <th>受け取る合計</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>子</th>
              <td>放銃者から 基本点×4</td>
              <td>親から×2、子2人から×1ずつ</td>
              <td>基本点×4</td>
            </tr>
            <tr>
              <th>親</th>
              <td>放銃者から 基本点×6</td>
              <td>子3人から×2ずつ</td>
              <td>基本点×6</td>
            </tr>
          </tbody>
        </Table>
        <p>
          大事なのは<strong>右端の列がロンでもツモでも同じ</strong>ということ。
          子は基本点の4倍、親は6倍を受け取る。ツモはその4倍・6倍を人数で割っているだけです。
          「親は子の1.5倍」もここから来ています（6 ÷ 4 = 1.5）。
        </p>

        <Callout>
          <p>
            切り上げは<strong>ひとりが払う額ごと</strong>に100点単位で行います。
            そのため、ツモの合計がロンよりわずかに多くなることがあります。
            子の30符4飜なら、ロンは{ronOf(30, 4, false)}点、ツモは{tsumoLabel(30, 4, false)}で合計
            {tsumoOf(30, 4, false).points}点。どちらも間違いではありません。
          </p>
        </Callout>

        <h3 className={styles.h3}>満貫より上は符を数えない</h3>
        <p>
          基本点は2000で頭打ちになり、そこから先は飜数だけで決まります。
          <strong>5飜以上と分かった時点で符の計算はやめてよい</strong>ので、まず飜を数えるのが早道です。
        </p>
        <Table>
          <thead>
            <tr>
              <th>呼び名</th>
              <th>飜</th>
              <th className={numCell}>基本点</th>
              <th className={numCell}>子ロン</th>
              <th className={numCell}>子ツモ</th>
              <th className={numCell}>親ロン</th>
              <th className={numCell}>親ツモ</th>
            </tr>
          </thead>
          <tbody>
            {LIMIT_TIERS.map((t) => (
              <tr key={t.name}>
                <th>{t.name}</th>
                <td>{t.range}</td>
                <td className={numCell}>{basePoints(30, t.han)}</td>
                <td className={numCell}>{ronOf(30, t.han, false)}</td>
                <td className={numCell}>{tsumoLabel(30, t.han, false)}</td>
                <td className={numCell}>{ronOf(30, t.han, true)}</td>
                <td className={numCell}>{tsumoLabel(30, t.han, true)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p>
          役満（大三元などの役が成立した和了）は、数え役満と同じ
          {ronOf(30, 13, false)}点／{ronOf(30, 13, true)}点です。飜数ではなく役の成立で決まる点だけが違います。
        </p>

        <p>
          4飜以下でも、符が大きければ基本点が2000に届いて満貫になります。
          <strong>4飜は40符以上、3飜は70符以上で満貫</strong>。この2つだけ覚えておけば、
          下の表の右下は迷いません。
        </p>

        <Callout kind="local">
          <p>
            切り上げ満貫（30符4飜・60符3飜を満貫として8000点にする）を採る場所があります。
            このサイトでは<strong>採用しません</strong>。30符4飜の子ロンは{ronOf(30, 4, false)}点、
            親ロンは{ronOf(30, 4, true)}点として扱います。
          </p>
        </Callout>
      </Card>

      <Card>
        <Heading>点数早見表</Heading>
        <Lead>覚えるべきものというより、まず読めるようにするもの。読めれば覚えるのは後からで足ります。</Lead>
        <TableLegend />

        <h3 className={styles.h3}>子の和了</h3>
        <ScoreTable dealer={false} />

        <h3 className={styles.h3}>親の和了</h3>
        <ScoreTable dealer />

        <p className={styles.note}>
          「—」は、その符と飜の組み合わせが実際には起きないところです。
          20符は平和ツモだけに出る符で、門前ロンなら+10符されて30符になるのでロンの欄がありません。
          20符1飜（平和ツモは平和＋門前清自摸和で最低2飜）と25符1飜（七対子は2飜）も同じ理由で存在しません。
        </p>

        <Callout>
          <p>
            実戦で出る符は30符と40符にかたよるので、まずは
            <strong>子の「1000・2000・3900・7700」と「1300・2600・5200・8000」</strong>
            の2列だけ覚えると、卓上で止まらなくなります。
          </p>
        </Callout>
      </Card>

      <LookupDrill />
      <MentalDrill />
      <LimitNameDrill />
    </>
  )
}

// --- ドリルの実装 -------------------------------------------------------

function LookupDrill() {
  const drill = useDrill(makeLookupQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [picked, setPicked] = useState<number | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked(null)
  }

  const answer = (value: number) => {
    if (judged) return
    setPicked(value)
    drill.judge(value === question.answer, <PointExplain q={question} />)
  }

  return (
    <Card>
      <Drill
        title="早見表を引く"
        instruction={
          <>
            表の中から答えを探します。<strong>行が符、列が飜</strong>。
            上段のロンの数字を読んでください。
          </>
        }
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>{question.dealer ? '親' : '子'}</b>の和了。
            <b>
              {question.fu}符{question.han}飜
            </b>
            を<b>ロン</b>。放銃者はいくら払う？
          </p>
        </Sunk>

        <div className={styles.drillTable}>
          <ScoreTable
            dealer={question.dealer}
            highlight={judged ? { fu: question.fu, han: question.han } : null}
          />
        </div>

        <Choices>
          {question.choices.map((v) => (
            <Choice
              key={v}
              state={
                judged
                  ? v === question.answer
                    ? 'correct'
                    : v === picked
                      ? 'wrong'
                      : 'idle'
                  : 'idle'
              }
              onClick={() => answer(v)}
              disabled={judged}
            >
              {v}点
            </Choice>
          ))}
        </Choices>
      </Drill>
    </Card>
  )
}

function MentalDrill() {
  const drill = useDrill(makeMentalQuestion)
  const { question, result } = drill
  const judged = result !== null
  const [picked, setPicked] = useState<number | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked(null)
  }

  const answer = (value: number) => {
    if (judged) return
    setPicked(value)
    drill.judge(value === question.answer, <PointExplain q={question} />)
  }

  return (
    <Card>
      <Drill
        title="表を見ずに答える"
        instruction={
          <>
            今度は表がありません。基本点から計算しても、覚えている数字を出しても構いません。
            満貫以上も混ざります。
          </>
        }
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>{question.dealer ? '親' : '子'}</b>の和了。
            <b>
              {question.fu}符{question.han}飜
            </b>
            を<b>ロン</b>。放銃者はいくら払う？
          </p>
        </Sunk>

        <Choices>
          {question.choices.map((v) => (
            <Choice
              key={v}
              state={
                judged
                  ? v === question.answer
                    ? 'correct'
                    : v === picked
                      ? 'wrong'
                      : 'idle'
                  : 'idle'
              }
              onClick={() => answer(v)}
              disabled={judged}
            >
              {v}点
            </Choice>
          ))}
        </Choices>
      </Drill>
    </Card>
  )
}

function LimitNameDrill() {
  const drill = useDrill(makeLimitNameQuestion)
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
    const raw = question.fu * 2 ** (question.han + 2)
    drill.judge(
      value === question.answer,
      <>
        <p className={styles.answerLine}>
          答え：<b>{question.answer}</b>
        </p>
        {question.han >= 5 ? (
          <p>
            5飜以上は飜数だけで決まります。満貫＝5飜、跳満＝6〜7飜、倍満＝8〜10飜、三倍満＝11〜12飜、
            数え役満＝13飜以上。{question.han}飜なので{question.answer}。
            <strong>符は見なくてよい</strong>ので、{question.fu}符という情報は捨てて構いません。
          </p>
        ) : (
          <p>
            4飜以下は基本点が2000に届くかどうかで決まります。基本点は {question.fu} × 2
            <sup>{question.han}+2</sup> = {raw} なので
            {raw >= 2000 ? (
              <>、2000以上。頭打ちされて満貫になります。</>
            ) : (
              <>、2000に届きません。満貫にはならず、そのまま{basePoints(question.fu, question.han)}が基本点です。</>
            )}
          </p>
        )}
        <p className={styles.sub}>
          この手の点数は 子ロン{ronOf(question.fu, question.han, false)}点 ／ 親ロン
          {ronOf(question.fu, question.han, true)}点。
        </p>
      </>,
    )
  }

  return (
    <Card>
      <Drill
        title="満貫以上かどうか"
        instruction={
          <>
            この符と飜は満貫以上になるか、なるならどれか。
            <strong>符を数えるのをどこでやめられるか</strong>の練習です。
          </>
        }
        state={drill}
      >
        <Sunk>
          <p className={styles.qLine}>
            <b>
              {question.fu}符{question.han}飜
            </b>
            。呼び名は？
          </p>
        </Sunk>

        <Choices>
          {LIMIT_CHOICES.map((label) => (
            <Choice
              key={label}
              state={
                judged
                  ? label === question.answer
                    ? 'correct'
                    : label === picked
                      ? 'wrong'
                      : 'idle'
                  : 'idle'
              }
              onClick={() => answer(label)}
              disabled={judged}
            >
              {label}
            </Choice>
          ))}
        </Choices>
      </Drill>
    </Card>
  )
}
