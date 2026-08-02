import { useState } from 'react'
import { Tile, type TileMark } from '../../components/Tile'
import { Drill, useDrill } from '../../components/Drill'
import { Callout, Card, Choice, Choices, Heading, Lead, Sunk, TileRow } from '../../components/ui'
import { judgeNineTerminals, NINE_TERMINALS_REQUIRED, type NineTerminalsResult } from '../../core/meld'
import {
  ALL_TILES,
  isSimple,
  isYaochu,
  sortTiles,
  type NormalTile,
  type Tile as TileType,
} from '../../core/tile'
import styles from './NineTerminals.module.css'

/**
 * 2.1 九種九牌のカウント方法。
 *
 * ネット麻雀では「九種九牌」ボタンが出るかどうかで判定が終わってしまうので、
 * 自分で数える練習をしていない。数えるのは枚数ではなく種類、という一点に絞って練習する。
 */

/** 么九牌の全 13 種。九種九牌はこの中から 9 種類を集める。 */
const YAOCHU_KINDS: NormalTile[] = ALL_TILES.filter((t) => isYaochu(t))
const SIMPLE_KINDS: NormalTile[] = ALL_TILES.filter((t) => isSimple(t))
/** 2 と 8。么九牌と間違えやすいので、引っかけの配牌に混ぜる */
const EDGE_SIMPLES: NormalTile[] = ['2m', '8m', '2p', '8p', '2s', '8s']

const HAND_SIZE = 14

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function shuffled<T>(list: readonly T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

interface Profile {
  /** 么九牌の種類数 */
  kinds: number
  /** 么九牌の枚数。kinds より多いと「枚数で数えると間違える」形になる */
  tileCount: number
  /** 残りを 2・8 で埋めて、么九牌と見間違えさせる */
  edgeBias?: boolean
  point: string
}

/**
 * 間違えやすい形を意図的に集めた出題。
 * ランダムな配牌では 9 種類前後の微妙な形がほとんど出ないので、こちらから寄せる。
 */
const PROFILES: Profile[] = [
  { kinds: 8, tileCount: 8, point: 'あと1種類で成立する、いちばん惜しい形。' },
  { kinds: 8, tileCount: 11, point: '么九牌の枚数は9枚を超えるのに、種類は8しかない形。枚数で数えると必ず間違える。' },
  { kinds: 8, tileCount: 12, point: '么九牌だらけに見えるが、同じ牌の重なりが多いだけ。' },
  { kinds: 7, tileCount: 10, point: '枚数は10枚。それでも種類は7しかない。' },
  { kinds: 9, tileCount: 9, point: 'ちょうど9種類。1枚ずつきれいに並ぶので数えやすい形。' },
  { kinds: 9, tileCount: 11, point: '重複があっても、種類が9あれば成立する。' },
  { kinds: 9, tileCount: 9, edgeBias: true, point: '2や8を么九牌に数えると、多すぎる答えになる。1と9だけが対象。' },
  { kinds: 8, tileCount: 9, edgeBias: true, point: '2や8を1枚でも数えると9種類に見えてしまう形。' },
  { kinds: 10, tileCount: 12, point: '余裕をもって成立する形。宣言するかどうかは自分で選べる。' },
  { kinds: 6, tileCount: 7, point: '数える前に見た目で分かる、成立しない形。' },
]

interface Question {
  /** 配牌13枚（ソート済み） */
  hand: TileType[]
  /** 第一ツモ。九種九牌はこれを含めた14枚で数える */
  draw: TileType
  /** 表示順に並べた14枚。選択のインデックスはこの並び */
  all: TileType[]
  result: NineTerminalsResult
  point: string
}

function makeQuestion(): Question {
  const profile = pick(PROFILES)
  const chosen = shuffled(YAOCHU_KINDS).slice(0, profile.kinds)
  const counts = new Map<NormalTile, number>(chosen.map((t) => [t, 1]))
  const tiles: TileType[] = [...chosen]

  // 同じ么九牌を重ねて「枚数は多いが種類は少ない」形を作る
  while (tiles.length < profile.tileCount) {
    const t = pick(chosen)
    const c = counts.get(t) ?? 0
    if (c >= 4) continue
    counts.set(t, c + 1)
    tiles.push(t)
  }

  const pool = profile.edgeBias ? EDGE_SIMPLES : SIMPLE_KINDS
  const fill = new Map<NormalTile, number>()
  while (tiles.length < HAND_SIZE) {
    const t = pick(pool)
    const c = fill.get(t) ?? 0
    if (c >= 4) continue
    fill.set(t, c + 1)
    tiles.push(t)
  }

  // どれを第一ツモにするかは無作為。么九牌がツモ牌になることもある
  const shuffledTiles = shuffled(tiles)
  const draw = shuffledTiles[0]
  const hand = sortTiles(shuffledTiles.slice(1))
  const all = [...hand, draw]

  return { hand, draw, all, result: judgeNineTerminals(all), point: profile.point }
}

function markOf(tile: TileType, selected: boolean, judged: boolean): TileMark {
  if (!judged) return selected ? 'selected' : 'none'
  if (isYaochu(tile)) return selected ? 'correct' : 'wrong'
  return selected ? 'wrong' : 'none'
}

export function NineTerminals() {
  const drill = useDrill(makeQuestion)
  const { question, result } = drill

  const [picked, setPicked] = useState<number[]>([])
  const [declare, setDeclare] = useState<boolean | null>(null)
  // 問題が変わったら回答を捨てる（レンダー中に前回の問題と比べる形にして、切り替えのちらつきを避ける）
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked([])
    setDeclare(null)
  }

  const judged = result !== null
  const toggle = (i: number) => {
    if (judged) return
    setPicked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
  }

  const check = () => {
    const answer = question.result
    const correctIndexes = question.all.flatMap((t, i) => (isYaochu(t) ? [i] : []))
    const missed = correctIndexes.filter((i) => !picked.includes(i))
    const extra = picked.filter((i) => !isYaochu(question.all[i]))
    const selectionOk = missed.length === 0 && extra.length === 0
    const declareOk = declare === answer.ok

    const mistakes: string[] = []
    if (missed.length > 0) mistakes.push(`么九牌の見落としが${missed.length}枚`)
    if (extra.length > 0) mistakes.push(`么九牌でない牌を${extra.length}枚選んでいる`)

    drill.judge(
      selectionOk && declareOk,
      <>
        <p>
          {selectionOk
            ? '么九牌の選び方は合っている。'
            : `${mistakes.join('、')}。赤い枠が取り違えた牌。`}
        </p>
        <div className={styles.breakdown}>
          <span className={styles.breakdownLabel}>内訳</span>
          <div className={styles.breakdownTiles}>
            <TileRow>
              {answer.entries.map((e) => (
                <Tile
                  key={e.tile}
                  tile={e.tile}
                  size={30}
                  caption={e.count > 1 ? `${e.count}枚` : undefined}
                />
              ))}
            </TileRow>
          </div>
        </div>
        <p className={styles.formula}>
          么九牌 <b>{answer.tileCount}枚</b> ＝ <b>{answer.kinds}種類</b> →{' '}
          <b className={answer.ok ? styles.ok : styles.ng}>
            {answer.ok ? '九種九牌を宣言できる' : '宣言できない'}
          </b>
        </p>
        <p>{answer.reason}</p>
        <p className={styles.point}>この形のポイント：{question.point}</p>
      </>,
    )
  }

  return (
    <>
      <Card>
        <Heading no="2.1">九種九牌のカウント方法</Heading>
        <Lead>数えるのは枚数ではなく種類。ここを取り違えると、必ず1〜2種類ずれる。</Lead>

        <p>
          配られた手が么九牌ばかりでどうにもならないとき、
          <strong>最初のツモを終えた時点に限り</strong>手牌を倒して、その局を流すことができる。これが九種九牌。
          ネット麻雀ではボタンが出るかどうかで分かってしまうが、手積みでは自分で数えて自分で決める。
        </p>

        <h3 className={styles.h3}>么九牌は13種類</h3>
        <p>対象になるのは、数牌の1と9、そして字牌の全部。合わせて13種類しかない。</p>
        <Sunk>
          <div className={styles.kindRow}>
            <TileRow>
              {YAOCHU_KINDS.map((t) => (
                <Tile key={t} tile={t} size={34} />
              ))}
            </TileRow>
          </div>
          <p className={styles.kindNote}>
            この13種類のうち{NINE_TERMINALS_REQUIRED}種類以上が手にあれば成立する。
            2や8は入らない。赤五も普通の五と同じで関係ない。
          </p>
        </Sunk>

        <h3 className={styles.h3}>枚数ではなく種類</h3>
        <p>
          名前が「九種九牌」なので九枚と結びつけてしまいがちだが、
          <strong>成立を決めるのは種類の数だけ</strong>。
          同じ <Tile tile="1z" size={22} /> が3枚あっても、それは1種類と数える。
        </p>
        <div className={styles.compare}>
          <div className={styles.compareCase}>
            <div className={styles.compareTiles}>
              <TileRow>
                {(['1m', '9m', '1p', '9p', '1s', '9s', '1z', '1z', '1z', '2z'] as const).map((t, i) => (
                  <Tile key={i} tile={t} size={28} />
                ))}
              </TileRow>
            </div>
            <p className={styles.compareText}>
              么九牌は<b>10枚</b>。ところが <Tile tile="1z" size={20} /> の3枚は1種類なので
              <b className={styles.ng}>8種類</b>で不成立。
            </p>
          </div>
          <div className={styles.compareCase}>
            <div className={styles.compareTiles}>
              <TileRow>
                {(['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z'] as const).map((t, i) => (
                  <Tile key={i} tile={t} size={28} />
                ))}
              </TileRow>
            </div>
            <p className={styles.compareText}>
              么九牌は<b>9枚</b>で重なりなし。そのまま<b className={styles.ok}>9種類</b>で成立する。
            </p>
          </div>
        </div>

        <h3 className={styles.h3}>数え間違いのもと</h3>
        <ul>
          <li>
            <strong>2や8を入れてしまう</strong>。 <Tile tile="2m" size={20} /> <Tile tile="8s" size={20} />{' '}
            は么九牌ではない。端に見えるだけ
          </li>
          <li>
            <strong>同じ牌を2回数える</strong>。重なっている牌ほど目立つので、種類数を多く見積もりやすい
          </li>
          <li>
            <strong>字牌を自風・場風だけに限る</strong>。使い道のない字牌も、全部1種類として数える
          </li>
          <li>
            <strong>第一ツモを忘れる</strong>。子は配牌13枚＋ツモ1枚の<strong>14枚</strong>で数える（親は配牌14枚のまま）
          </li>
        </ul>
        <p>
          数えるときは<strong>牌を種類ごとに寄せてから、左から指で追う</strong>のが確実。
          手牌を並べ替えるのは自由なので、迷ったらまず么九牌を左端に集めてしまう。
        </p>

        <h3 className={styles.h3}>宣言できる場面</h3>
        <ul>
          <li>自分の<strong>最初のツモを終えた時点</strong>だけ。2巡目以降はもうできない</li>
          <li>
            それまでに<strong>誰も鳴いていない</strong>こと。ポン・チー・カンが1つでも入ったら権利は消える
          </li>
          <li>9種類あっても<strong>宣言しなくてよい</strong>。国士無双を狙って続ける選択も普通にある</li>
        </ul>

        <Callout kind="local">
          流したあとの親が続くか流れるか、そもそも九種九牌を採用するかは場所によって違う。
          親の連荘とする所が多いが、卓に着いたときに確認しておくと安心。
        </Callout>
      </Card>

      <Card>
        <Drill
          title="九種九牌を数える"
          instruction={
            <>
              配牌13枚と第一ツモ1枚。<strong>么九牌だと思う牌をすべて選んで</strong>、
              九種九牌を宣言できるかを答える。
            </>
          }
          state={drill}
          onCheck={check}
          canCheck={declare !== null}
        >
          <div className={styles.handWrap}>
            <TileRow>
              {question.hand.map((t, i) => (
                <Tile
                  key={i}
                  tile={t}
                  size={36}
                  mark={markOf(t, picked.includes(i), judged)}
                  onClick={() => toggle(i)}
                  disabled={judged}
                />
              ))}
              <span className={styles.drawGap} />
              <Tile
                tile={question.draw}
                size={36}
                caption="ツモ"
                mark={markOf(question.draw, picked.includes(HAND_SIZE - 1), judged)}
                onClick={() => toggle(HAND_SIZE - 1)}
                disabled={judged}
              />
            </TileRow>
          </div>

          <p className={styles.countLine}>
            選んだ牌 <b>{picked.length}枚</b>
            <span className={styles.countHint}>（成立を決めるのは枚数ではなく種類）</span>
          </p>

          <p className={styles.askLine}>この手で九種九牌を宣言できる？</p>
          <Choices>
            {[true, false].map((v) => (
              <Choice
                key={String(v)}
                state={
                  judged
                    ? v === question.result.ok
                      ? 'correct'
                      : declare === v
                        ? 'wrong'
                        : 'idle'
                    : declare === v
                      ? 'picked'
                      : 'idle'
                }
                onClick={() => !judged && setDeclare(v)}
                disabled={judged}
              >
                {v ? '宣言できる' : '宣言できない'}
              </Choice>
            ))}
          </Choices>
        </Drill>
      </Card>
    </>
  )
}
