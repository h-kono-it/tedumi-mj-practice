import { useState, type ReactNode } from 'react'
import { Drill, useDrill } from '../../components/Drill'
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
import {
  DEAD_WALL_STACKS,
  DEAD_WALL_TILES,
  HAND_SIZE,
  MAX_KANS,
  TILES_PER_STACK,
  TOTAL_DRAWS,
  TOTAL_STACKS,
  TOTAL_TILES,
  WALL_COUNT,
  breakPoint,
  breakStack,
  drawsLeft,
  haiteiPos,
  rinshanPos,
  stackRole,
  stepRight,
  totalDraws,
  wallTilesLeft,
  type TilePos,
} from '../../core/wall'
import styles from './LastDraw.module.css'

/**
 * 1.2.1 最後の取り方。
 *
 * 「山が尽きるまでツモれる」と思っていると、王牌の手前で局が終わることに驚く。
 * さらにカンが入ると王牌へ1枚補充されて海底がずれる。
 * 文章だけでは伝わらないので、山を一直線に伸ばした図を動かして見せる。
 */

/** 図は山を一直線に伸ばしたものなので、開門位置はどこでも同じ。計算の基準として固定する。 */
const BP = breakPoint(7)
/** 配牌で配る枚数。13枚 × 4人 ＝ 52枚 */
const DEALT = HAND_SIZE * WALL_COUNT
/** 王牌以外の牌。136 − 14 ＝ 122枚 */
const LIVE_TILES = TOTAL_TILES - DEAD_WALL_TILES
/** 割れ目から右へ数えた幢番号。取り始めの幢（割れ目の左隣）は一周して 67幢目にあたる。 */
const FIRST_DRAW_OFFSET = TOTAL_STACKS - 1
/** 拡大図に出す生牌の幢数。カン4回ぶんの海底のずれが収まればよい */
const ZOOM_LIVE_STACKS = 5

type Level = 'top' | 'bottom'
const LEVELS: Level[] = ['top', 'bottom']

/** 割れ目から右へ `offset` 幢目・`level` 段の牌。 */
function posAt(offset: number, level: Level): TilePos {
  return { ...stepRight(breakStack(BP), offset), level }
}

function samePos(a: TilePos, b: TilePos): boolean {
  return a.seat === b.seat && a.fromRight === b.fromRight && a.level === b.level
}

/** その牌がツモ順で何枚目か（0起点）。配牌の52枚もこの順番で配られる。 */
function drawOrder(offset: number, level: Level): number {
  return (FIRST_DRAW_OFFSET - offset) * TILES_PER_STACK + (level === 'top' ? 0 : 1)
}

type CellKind =
  /** 配牌で配られて、もう山にない */
  | 'dealt'
  /** ツモで取られて、もう山にない */
  | 'drawn'
  /** まだ残っている生牌 */
  | 'live'
  /** 最後にツモれる1枚 */
  | 'haitei'
  /** 海底までツモり終えた（流局） */
  | 'haiteiGone'
  /** カンの補充で王牌へ移された */
  | 'moved'
  | 'rinshan'
  /** カンで取られた嶺上牌 */
  | 'rinshanGone'
  | 'indicator'
  | 'dead'

const KIND_LABEL: Record<CellKind, string> = {
  dealt: '配牌で取った牌',
  drawn: 'ツモで取った牌',
  live: 'まだ残っている生牌',
  haitei: '海底牌',
  haiteiGone: 'ツモり終えた海底牌',
  moved: 'カンの補充で王牌へ移った牌',
  rinshan: '嶺上牌',
  rinshanGone: '取られた嶺上牌',
  indicator: 'ドラ表示牌',
  dead: '王牌',
}

function classify(offset: number, level: Level, drawn: number, kans: number): CellKind {
  const pos = posAt(offset, level)

  // カンで動いた牌を先に見る。嶺上牌は減り、そのぶん山の最後の1枚が王牌へ移る
  for (let n = 0; n < kans; n++) {
    if (samePos(pos, rinshanPos(BP, n))) return 'rinshanGone'
    if (samePos(pos, haiteiPos(BP, n))) return 'moved'
  }

  if (offset < DEAD_WALL_STACKS) {
    const role = stackRole(pos, BP)
    if (role.kind === 'rinshan') return 'rinshan'
    if (role.kind === 'indicator' && role.kan === 0 && level === 'top') return 'indicator'
    return 'dead'
  }

  const taken = drawOrder(offset, level) < DEALT + drawn
  if (samePos(pos, haiteiPos(BP, kans))) return taken ? 'haiteiGone' : 'haitei'
  if (drawOrder(offset, level) < DEALT) return 'dealt'
  return taken ? 'drawn' : 'live'
}

/** 拡大図で幢の下に添える説明。`quiz` のときは答えになる「海底」を伏せる。 */
function tagOf(offset: number, kans: number, quiz: boolean): string {
  const pos = posAt(offset, 'top')
  if (offset < DEAD_WALL_STACKS) {
    const role = stackRole(pos, BP)
    if (role.kind === 'rinshan') return '嶺上'
    if (role.kind === 'indicator' && role.kan === 0) return 'ドラ'
    return ''
  }
  if (quiz) return ''
  const haitei = haiteiPos(BP, kans)
  return haitei.seat === pos.seat && haitei.fromRight === pos.fromRight ? '海底' : ''
}

interface StripProps {
  /** 左から順に並べる幢（割れ目から右へ何幢目か）。ツモの順に左→右へ進む */
  offsets: number[]
  drawn: number
  kans: number
  zoom?: boolean
  /** 出題中は海底牌の色分けを伏せる */
  quiz?: boolean
  /** 牌をクリックして答えるドリル用 */
  onPick?: (pos: TilePos) => void
  picked?: TilePos | null
  /** 採点後に正解の位置を示す */
  answer?: TilePos | null
}

function Strip({ offsets, drawn, kans, zoom = false, quiz = false, onPick, picked, answer }: StripProps) {
  return (
    <div className={styles.scroll}>
      <div className={[styles.strip, zoom ? styles.zoom : styles.mini].join(' ')}>
        {offsets.map((offset) => {
          const tag = zoom ? tagOf(offset, kans, quiz) : ''
          // 生牌と王牌の境目に隙間を空ける。ここを越えた牌はもうツモれない
          const boundary = offset === DEAD_WALL_STACKS
          return (
            <div
              key={offset}
              className={[styles.stack, boundary ? styles.boundary : null].filter(Boolean).join(' ')}
            >
              {LEVELS.map((level) => {
                const raw = classify(offset, level, drawn, kans)
                // 出題中は海底牌を普通の生牌として見せ、位置を自分で数えさせる
                const kind = quiz && raw === 'haitei' ? 'live' : quiz && raw === 'haiteiGone' ? 'drawn' : raw
                const pos = posAt(offset, level)
                const isPicked = picked != null && samePos(pos, picked)
                const isAnswer = answer != null && samePos(pos, answer)
                const cls = [styles.cell, styles[kind]]
                if (isAnswer) cls.push(styles.correct)
                else if (isPicked) cls.push(answer ? styles.wrong : styles.picked)

                const label = `${KIND_LABEL[kind]}（${level === 'top' ? '上段' : '下段'}）`
                if (!onPick) {
                  return <span key={level} className={cls.join(' ')} title={label} />
                }
                return (
                  <button
                    key={level}
                    type="button"
                    className={[...cls, styles.pickable].join(' ')}
                    title={label}
                    aria-label={label}
                    aria-pressed={isPicked}
                    disabled={answer != null || kind === 'dealt' || kind === 'drawn'}
                    onClick={() => onPick(pos)}
                  />
                )
              })}
              {zoom && <span className={styles.tag}>{tag}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const LEGEND: CellKind[] = ['live', 'haitei', 'dead', 'moved', 'rinshanGone', 'dealt', 'drawn']

function Legend() {
  return (
    <ul className={styles.legend}>
      {LEGEND.map((kind) => (
        <li key={kind}>
          <span className={[styles.chip, styles[kind]].join(' ')} />
          {KIND_LABEL[kind]}
        </li>
      ))}
    </ul>
  )
}

const FULL_OFFSETS = Array.from({ length: TOTAL_STACKS }, (_, i) => FIRST_DRAW_OFFSET - i)
const ZOOM_OFFSETS = Array.from(
  { length: DEAD_WALL_STACKS + ZOOM_LIVE_STACKS },
  (_, i) => DEAD_WALL_STACKS + ZOOM_LIVE_STACKS - 1 - i,
)

function Stage() {
  const [drawn, setDrawn] = useState(0)
  const [kans, setKans] = useState(0)
  const left = drawsLeft(drawn, kans)

  const draw = (n: number) => setDrawn((d) => Math.min(d + n, totalDraws(kans)))
  const kan = () => {
    if (kans < MAX_KANS && left > 0) setKans((k) => k + 1)
  }
  const reset = () => {
    setDrawn(0)
    setKans(0)
  }

  return (
    <Sunk>
      <p className={styles.figCaption}>山ぜんぶ（68幢）を一直線に伸ばした図。左から右へ取っていく</p>
      <Strip offsets={FULL_OFFSETS} drawn={drawn} kans={kans} />

      <p className={styles.figCaption}>終わりのあたりを拡大した図</p>
      <Strip offsets={ZOOM_OFFSETS} drawn={drawn} kans={kans} zoom />

      <div className={styles.stats}>
        <span className={styles.stat}>
          <span className={styles.statLabel}>残りツモ回数</span>
          <b className={styles.statBig}>
            <Num>{left}</Num>
          </b>
        </span>
        <span className={styles.stat}>
          <span className={styles.statLabel}>ツモった回数</span>
          <b>
            <Num>{drawn}</Num>
          </b>
        </span>
        <span className={styles.stat}>
          <span className={styles.statLabel}>カン</span>
          <b>
            <Num>{kans}</Num>
          </b>
        </span>
        <span className={styles.stat}>
          <span className={styles.statLabel}>卓に残る牌（王牌込み）</span>
          <b>
            <Num>{wallTilesLeft(drawn, kans)}</Num>
          </b>
        </span>
      </div>

      <ButtonRow>
        <Button onClick={() => draw(1)} disabled={left === 0}>
          1回ツモる
        </Button>
        <Button onClick={() => draw(10)} disabled={left === 0}>
          10回ツモる
        </Button>
        <Button variant="secondary" onClick={kan} disabled={kans >= MAX_KANS || left === 0}>
          カンする
        </Button>
        <Button variant="secondary" onClick={reset} disabled={drawn === 0 && kans === 0}>
          最初から
        </Button>
      </ButtonRow>

      <p className={styles.readout}>
        {left === 0 ? (
          <>
            海底牌までツモり終えた。誰も和了っていなければ<strong>流局</strong>。
            王牌は最後まで <Num>{DEAD_WALL_TILES}</Num> 枚残る。
          </>
        ) : (
          <>
            この局のツモは全部で <Num>{totalDraws(kans)}</Num> 回（<Num>{TOTAL_DRAWS}</Num> −
            カン <Num>{kans}</Num>）。残り <Num>{left}</Num> 回。
            {kans > 0 && (
              <>
                　カンを <Num>{kans}</Num> 回したので、山の最後から <Num>{kans}</Num>{' '}
                枚が王牌へ移り、海底がそのぶん手前へずれている。
              </>
            )}
          </>
        )}
      </p>

      <Legend />
    </Sunk>
  )
}

type QuestionKind = 'count' | 'haitei'

interface Question {
  kind: QuestionKind
  drawn: number
  kans: number
  /** 「あと何回ツモれる？」の選択肢 */
  choices: number[]
}

function makeQuestion(): Question {
  const kans = Math.floor(Math.random() * (MAX_KANS + 1))

  if (Math.random() < 0.5) {
    // 海底の位置を当てる問題。終盤の局面にすると、ツモが海底へ近づく様子も一緒に見える
    return { kind: 'haitei', drawn: 55 + Math.floor(Math.random() * 10), kans, choices: [] }
  }

  // 海底までツモり切っていない局面にする
  const drawn = Math.floor(Math.random() * (TOTAL_DRAWS - kans))
  const correct = drawsLeft(drawn, kans)
  // 引っかけはどれも実際に起きる数え間違い
  const distractors = [
    TOTAL_DRAWS - drawn, // カンを数え忘れた
    TOTAL_DRAWS - drawn - kans * TILES_PER_STACK, // カン1回で2枚減ると思った
    wallTilesLeft(drawn, kans), // 王牌14枚を引き忘れた
    correct - 1,
    correct + 1,
  ]
  const choices = new Set<number>([correct])
  for (const d of distractors) if (d > 0 && d !== correct) choices.add(d)

  return {
    kind: 'count',
    drawn,
    kans,
    choices: [...choices].slice(0, 4).sort((a, b) => a - b),
  }
}

function countExplain(q: Question): ReactNode {
  const correct = drawsLeft(q.drawn, q.kans)
  return (
    <>
      <p>
        <strong>まず 70 という数を作る。</strong>牌は全部で <Num>{TOTAL_TILES}</Num> 枚。
        そのうち <Num>{DEAD_WALL_TILES}</Num> 枚は王牌として最後まで残すので、触れるのは{' '}
        <Num>{LIVE_TILES}</Num> 枚。配牌で <Num>{HAND_SIZE}</Num> 枚 × <Num>{WALL_COUNT}</Num> 人 ＝{' '}
        <Num>{DEALT}</Num> 枚を配るから、ツモに使えるのは <Num>{TOTAL_DRAWS}</Num> 枚
        ＝ ツモ <Num>{TOTAL_DRAWS}</Num> 回。
      </p>
      <p>
        <strong>そこからツモった回数を引く。</strong>
        <Num>{TOTAL_DRAWS}</Num> − <Num>{q.drawn}</Num> ＝ <Num>{TOTAL_DRAWS - q.drawn}</Num>。
      </p>
      <p>
        <strong>カンの回数もそのまま引く。</strong>
        {q.kans === 0 ? (
          <>この局はカンが入っていないので、そのまま {correct} 回。</>
        ) : (
          <>
            カンをした人は嶺上牌を1枚取る。すると王牌が <Num>{DEAD_WALL_TILES - 1}</Num>{' '}
            枚に減ってしまうので、<strong>山の最後の1枚（そのときの海底牌）を王牌の端へ移して</strong>
            <Num>{DEAD_WALL_TILES}</Num> 枚に戻す。移された1枚はもう誰もツモれない。
            だから<strong>カン1回につきツモが1回減る</strong>。
            <Num>{TOTAL_DRAWS - q.drawn}</Num> − <Num>{q.kans}</Num> ＝ <Num>{correct}</Num> 回。
          </>
        )}
      </p>
      <p className={styles.note}>
        紛らわしい数：<Num>{wallTilesLeft(q.drawn, q.kans)}</Num> は卓に残って見えている
        <strong>枚数</strong>で、王牌 <Num>{DEAD_WALL_TILES}</Num> 枚を含む。ツモれる回数はここから
        14 を引いた数。カンで2枚減ると思うのもよくある間違いで、減るのは
        <strong>1枚</strong>（嶺上牌を取ったぶんを補充するだけ）。
      </p>
    </>
  )
}

function haiteiExplain(q: Question, picked: TilePos | null): ReactNode {
  const answer = haiteiPos(BP, q.kans)
  const stackShift = Math.floor(q.kans / TILES_PER_STACK)
  return (
    <>
      <p>
        <strong>海底牌は王牌のすぐ隣、生牌のいちばん端の1枚。</strong>
        取っていく向きに山を一周すると、最後に残るのは王牌の反対側の端になる。
        幢（2枚1組）は<strong>上段から先に取る</strong>ので、いちばん最後まで残るのは
        <strong>下段</strong>。カンが1回もなければ、王牌の隣の幢の下段が海底牌。
      </p>
      <p>
        <strong>カンが入ると1枚ずつ手前へ戻る。</strong>
        カンのたびに山の最後の1枚が王牌へ移るので、海底は
        「王牌の隣の幢の下段 → その上段 → ひとつ手前の幢の下段 → その上段 …」と
        <strong>1枚ずつ逆向きに</strong>ずれていく。
      </p>
      <p>
        今回はカンが <Num>{q.kans}</Num> 回。
        {q.kans === 0 ? (
          <>王牌の隣の幢の<strong>下段</strong>がそのまま海底牌。</>
        ) : (
          <>
            王牌の隣から数えて <Num>{q.kans}</Num> 枚ぶん手前、つまり
            <strong>
              {stackShift === 0 ? '王牌の隣の幢' : `王牌の隣から ${stackShift} 幢手前`}の
              {q.kans % TILES_PER_STACK === 0 ? '下段' : '上段'}
            </strong>
            が海底牌。緑の枠がその位置。
          </>
        )}
      </p>
      {picked != null && !samePos(picked, answer) && (
        <p className={styles.note}>
          間違えやすいのは、
          <strong>王牌の中を指してしまう</strong>ことと、
          <strong>カンで王牌へ移った牌をまだ生牌だと思う</strong>こと。
          王牌は常に <Num>{DEAD_WALL_TILES}</Num> 枚で、カンをしても枚数は変わらない。
          変わるのは<strong>どこまでが王牌か</strong>という境目のほう。
        </p>
      )}
      <p>
        この海底牌をツモった人が和了れば<strong>海底摸月</strong>（1翻）。
        和了れずに切った牌で誰かがロンすれば<strong>河底撈魚</strong>（1翻）。
        どちらも出なければ流局になる。
      </p>
    </>
  )
}

function LastDrawDrill() {
  const drill = useDrill(makeQuestion)
  const { question, result } = drill
  const judged = result !== null

  const [count, setCount] = useState<number | null>(null)
  const [pos, setPos] = useState<TilePos | null>(null)
  // 問題が変わったら回答を捨てる
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setCount(null)
    setPos(null)
  }

  const check = () => {
    if (question.kind === 'count') {
      drill.judge(count === drawsLeft(question.drawn, question.kans), countExplain(question))
      return
    }
    const answer = haiteiPos(BP, question.kans)
    drill.judge(pos !== null && samePos(pos, answer), haiteiExplain(question, pos))
  }

  const instruction =
    question.kind === 'count' ? (
      <>
        すでに <Num>{question.drawn}</Num> 回ツモっていて、カンが <Num>{question.kans}</Num>{' '}
        回入っている。<strong>あと何回ツモれる？</strong>
      </>
    ) : (
      <>
        カンが <Num>{question.kans}</Num> 回入っている局面。
        <strong>海底牌（最後にツモれる1枚）はどれ？</strong>図の牌をクリックして答える。
      </>
    )

  return (
    <Drill
      title="残りツモ回数と海底"
      instruction={instruction}
      state={drill}
      onCheck={check}
      canCheck={question.kind === 'count' ? count !== null : pos !== null}
    >
      <p className={styles.figCaption}>山の終わりのあたり（左から右へ取っていく）</p>
      <Strip
        offsets={ZOOM_OFFSETS}
        drawn={question.drawn}
        kans={question.kans}
        zoom
        quiz={question.kind === 'haitei' && !judged}
        onPick={question.kind === 'haitei' && !judged ? setPos : undefined}
        picked={pos}
        answer={judged && question.kind === 'haitei' ? haiteiPos(BP, question.kans) : null}
      />

      {question.kind === 'count' ? (
        <Choices>
          {question.choices.map((n) => (
            <Choice
              key={n}
              state={
                judged
                  ? n === drawsLeft(question.drawn, question.kans)
                    ? 'correct'
                    : count === n
                      ? 'wrong'
                      : 'idle'
                  : count === n
                    ? 'picked'
                    : 'idle'
              }
              onClick={() => setCount(n)}
              disabled={judged}
            >
              {n} 回
            </Choice>
          ))}
        </Choices>
      ) : (
        <p className={styles.pickHint}>
          選んだ位置：
          <strong>
            {pos === null ? '未選択' : pos.level === 'top' ? '上段の牌' : '下段の牌'}
          </strong>
        </p>
      )}
    </Drill>
  )
}

export function LastDraw() {
  return (
    <>
      <Card>
        <Heading no="1.2.1">最後の取り方</Heading>
        <Lead>王牌14枚は最後まで残す。だから山が尽きるまでツモれるわけではない。</Lead>

        <p>
          ネット麻雀では画面の隅に「残り○枚」と出ているので、いつ終わるかを自分で数えることがない。
          手積みでは目の前の山を見て判断する。押さえるのは
          <strong>王牌は常に14枚</strong>という一点で、あとはそこから引き算するだけ。
        </p>

        <h3 className={styles.sub}>ツモれるのは70回</h3>
        <p>
          牌は <Num>{TOTAL_TILES}</Num> 枚。そのうち <Num>{DEAD_WALL_TILES}</Num> 枚
          （<Num>{DEAD_WALL_STACKS}</Num> 幢）は王牌として最後まで場に残る。
          残る <Num>{LIVE_TILES}</Num> 枚から配牌の <Num>{DEALT}</Num> 枚
          （<Num>{HAND_SIZE}</Num> 枚 × <Num>{WALL_COUNT}</Num> 人）を配るので、
          この局でツモれるのは <Num>{TOTAL_DRAWS}</Num> 回。
        </p>
        <p>
          鳴きが入らなければ、<Num>{TOTAL_DRAWS}</Num> 回を4人で分けて
          <strong>東家18回・南家18回・西家17回・北家17回</strong>。
          「17巡でだいたい終わる」という感覚は、この数から来ている。
        </p>

        <h3 className={styles.sub}>海底牌はどれか</h3>
        <p>
          <Num>{TOTAL_DRAWS}</Num> 回目にツモられる最後の1枚が<strong>海底牌</strong>。
          取っていく向きに山を一周すると、最後に残るのは<strong>王牌のすぐ隣</strong>になる。
          幢は上段から取るので、いちばん最後まで残るのは<strong>下段の牌</strong>。
        </p>
        <ul>
          <li>
            海底牌をツモった人が和了れば<strong>海底摸月</strong>（1翻）
          </li>
          <li>
            海底牌をツモった人が和了れず、その捨て牌で誰かがロンすれば<strong>河底撈魚</strong>（1翻）
          </li>
          <li>
            最後の捨て牌は<strong>ロンだけができる</strong>。ポン・チー・カンはできない
          </li>
          <li>誰も和了らなければ流局。王牌14枚はそのまま残る</li>
        </ul>

        <h3 className={styles.sub}>カンをすると海底がずれる</h3>
        <p>
          ここが手積みでいちばん混乱する所。カンをした人は<strong>嶺上牌</strong>を1枚取る。
          すると王牌が <Num>{DEAD_WALL_TILES - 1}</Num> 枚に減ってしまうので、
          <strong>山の最後の1枚（そのときの海底牌）を王牌の端へ移して</strong>
          <Num>{DEAD_WALL_TILES}</Num> 枚に戻す。この移動が起きる結果、
        </p>
        <ul>
          <li>
            移された1枚はもう誰もツモれないので、<strong>ツモが1回減る</strong>
          </li>
          <li>
            <strong>海底の位置が1枚ぶん手前へずれる</strong>
          </li>
          <li>王牌の枚数は14枚のまま。動くのは「どこまでが王牌か」という境目</li>
        </ul>
        <p>
          嶺上牌は <Num>4</Num> 枚しかないので、カンは1局に <Num>{MAX_KANS}</Num> 回まで。
          カンをするのは自分でなくてもよく、<strong>誰かがカンをすれば全員のツモが減る</strong>。
          リーチ後の一発や、あと1回のツモに賭けている人にとっては、他家のカンが直接効いてくる。
        </p>

        <Table>
          <thead>
            <tr>
              <th className={numCell}>カンの回数</th>
              <th className={numCell}>この局のツモ総数</th>
              <th>海底牌の位置</th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3, 4].map((k) => (
              <tr key={k}>
                <td className={numCell}>{k}</td>
                <td className={numCell}>{totalDraws(k)}</td>
                <td>
                  {k === 0 && '王牌の隣の幢の下段'}
                  {k === 1 && '王牌の隣の幢の上段'}
                  {k === 2 && 'ひとつ手前の幢の下段'}
                  {k === 3 && 'ひとつ手前の幢の上段'}
                  {k === 4 && 'ふたつ手前の幢の下段'}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>

        <h3 className={styles.sub}>動かして確かめる</h3>
        <Stage />

        <Callout kind="warn" title="つまずきやすい所">
          <ul>
            <li>
              <strong>補充を忘れる。</strong>カンで嶺上牌を取ったら、
              山の最後の1枚を王牌の端へ送る。忘れると王牌が13枚になり、
              1回多くツモれてしまう
            </li>
            <li>
              <strong>補充する側を間違える。</strong>持ってくるのは<strong>山の最後（海底側）</strong>
              の1枚。嶺上牌を取ったのと同じ側から詰めるのではない
            </li>
            <li>
              <strong>海底牌ではカンできない。</strong>最後の1枚をツモってからカンをしても、
              補充する牌がない。海底牌でのカンは認められない
            </li>
            <li>
              <strong>牌の数を段で数える。</strong>山は2段なので、幢（柱）の数を数えると
              枚数はその2倍。残り枚数を目分量で読むときは幢で数えて2倍する
            </li>
            <li>
              <strong>「残り枚数」と「残りツモ回数」を混同する。</strong>
              卓に見えている枚数には王牌14枚が含まれる。ツモれる回数はそこから14を引いた数
            </li>
          </ul>
        </Callout>

        <Callout kind="local">
          このサイトでは「嶺上牌は王牌の開門位置側から取り、補充は山の最後から1枚」を標準とする。
          嶺上牌を王牌の反対の端から取る流儀や、牌を動かさずに海底の位置だけずらして数える流儀もある。
          どの流儀でも<strong>王牌14枚・カン1回でツモ1回減</strong>という結果は同じ。
        </Callout>
      </Card>

      <Card>
        <LastDrawDrill />
      </Card>
    </>
  )
}
