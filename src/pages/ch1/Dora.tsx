import { useState, type ReactNode } from 'react'
import { Tile } from '../../components/Tile'
import { Drill, useDrill } from '../../components/Drill'
import {
  Button,
  ButtonRow,
  Callout,
  Card,
  Heading,
  Lead,
  Num,
  Sunk,
  Table,
  TileRow,
} from '../../components/ui'
import {
  ALL_TILES,
  HAKU,
  NORTH,
  RED_TILES,
  buildFullSet,
  isHonor,
  isRed,
  nextTile,
  normalize,
  rankOf,
  suitOf,
  tileName,
  type NormalTile,
  type Suit,
  type Tile as TileType,
} from '../../core/tile'
import {
  DEAD_WALL_STACKS,
  DEAD_WALL_TILES,
  MAX_KANS,
  RINSHAN_TILES,
  TILES_PER_STACK,
  breakPoint,
  deadWallStacks,
  stackRole,
} from '../../core/wall'
import styles from './Dora.module.css'

/**
 * 1.3 ドラの決定。
 *
 * ネット麻雀ではドラが勝手に表示されるので、「めくった牌そのものがドラ」と覚えている人が多い。
 * ここでは ①王牌のどこをめくるか ②表示牌の次がドラ、の2つに絞って練習する。
 */

/** 王牌の図は開門位置からの並びだけが問題なので、開門位置は固定してよい。 */
const BP = breakPoint(7)
/** 王牌 7幢を開門位置側から順に並べたもの。 */
const DEAD_STACKS = deadWallStacks(BP)
/**
 * 図に並べる順番。1.2.1 の山の図と揃えて、開門位置を右・海底の側を左に置く。
 * カンのたびにめくる幢が左へ進み、そのまま海底の側へ近づいていくのが見える。
 */
const FIGURE_ORDER = DEAD_STACKS.map((_, i) => i).reverse()

type Level = 0 | 1
const LEVELS: Level[] = [0, 1]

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

/** 王牌14枚を無作為に作る。添字は 幢番号×2 ＋ 段（0＝上段, 1＝下段）。 */
function randomDeadWall(): TileType[] {
  return shuffled(buildFullSet({ reds: true })).slice(0, DEAD_WALL_TILES)
}

// --- ドラの一周を見せる図 ---------------------------------------------------

const CYCLE_WIND: NormalTile[] = ['1z', '2z', '3z', '4z']
const CYCLE_DRAGON: NormalTile[] = ['5z', '6z', '7z']

/** その牌が属する「一周の輪」。数牌は同じ種類の 1〜9、字牌は風と三元で別の輪。 */
function cycleOf(tile: TileType): NormalTile[] {
  const t = normalize(tile)
  if (!isHonor(t)) {
    const suit = suitOf(t)
    return ALL_TILES.filter((x) => suitOf(x) === suit)
  }
  return rankOf(t) <= NORTH ? CYCLE_WIND : CYCLE_DRAGON
}

/** 一周の並びを出して、表示牌とドラの位置に印を付ける。 */
function Cycle({ indicator, size = 26 }: { indicator: TileType; size?: number }) {
  const base = normalize(indicator)
  const dora = nextTile(base)
  return (
    <div className={styles.scroll}>
      {/* 表示牌とドラの注釈が隣とぶつからないよう、牌の間隔を広めにとる */}
      <div className={styles.cycleRow}>
        {cycleOf(base).map((t) => (
          <Tile
            key={t}
            tile={t}
            size={size}
            mark={t === dora ? 'correct' : t === base ? 'selected' : 'none'}
            caption={t === dora ? 'ドラ' : t === base ? '表示牌' : undefined}
          />
        ))}
      </div>
    </div>
  )
}

// --- 王牌の図 ---------------------------------------------------------------

function DeadWallFigure({
  tiles,
  kans,
  ura,
}: {
  tiles: TileType[]
  /** 何回カンをしたか。0 なら表ドラ表示牌1枚だけがめくれている */
  kans: number
  /** リーチして和了り、裏ドラをめくったか */
  ura: boolean
}) {
  return (
    <div className={styles.scroll}>
      <div className={styles.deadWall}>
        {FIGURE_ORDER.map((i) => {
          const role = stackRole(DEAD_STACKS[i], BP)
          const label =
            role.kind === 'rinshan'
              ? '嶺上'
              : role.kind === 'indicator'
                ? role.kan === 0
                  ? 'ドラ'
                  : `カン${role.kan}`
                : ''
          const open = role.kind === 'indicator' && role.kan <= kans

          return (
            <div key={i} className={styles.slot}>
              {LEVELS.map((level) => {
                const tile = tiles[i * TILES_PER_STACK + level]
                // 嶺上牌は上段→下段の順に取るので、カンの回数だけ消える
                const taken =
                  role.kind === 'rinshan' && role.order * TILES_PER_STACK + level < kans
                const faceUp = open && (level === 0 || ura)
                return (
                  <Tile
                    key={level}
                    tile={faceUp ? tile : undefined}
                    size={34}
                    dim={taken}
                    title={
                      taken
                        ? '取られた嶺上牌'
                        : faceUp
                          ? `${level === 0 ? 'ドラ表示牌' : '裏ドラ表示牌'} ${tileName(tile)}`
                          : '伏せたままの牌'
                    }
                  />
                )
              })}
              <span className={styles.slotLabel}>{label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function IndicatorRow({
  label,
  indicator,
  kind,
}: {
  label: string
  indicator: TileType
  kind: '表' | '裏'
}) {
  return (
    <div className={styles.pair}>
      <span className={styles.pairLabel}>{label}</span>
      <Tile tile={indicator} size={30} caption="表示牌" />
      <span className={styles.arrow}>→</span>
      <Tile tile={nextTile(indicator)} size={30} caption={kind === '表' ? 'ドラ' : '裏ドラ'} />
      <span className={styles.pairText}>
        {tileName(indicator)}の次だから{tileName(nextTile(indicator))}
      </span>
    </div>
  )
}

function Stage() {
  const [tiles, setTiles] = useState(randomDeadWall)
  const [kans, setKans] = useState(0)
  const [ura, setUra] = useState(false)

  const indicators = Array.from({ length: kans + 1 }, (_, k) => tiles[(2 + k) * TILES_PER_STACK])

  return (
    <Sunk>
      <div className={styles.axis}>
        <span>← 海底（生牌）の側</span>
        <span>開門位置＝割れ目の側 →</span>
      </div>
      <DeadWallFigure tiles={tiles} kans={kans} ura={ura} />

      <ButtonRow>
        <Button onClick={() => setKans((k) => Math.min(k + 1, MAX_KANS))} disabled={kans >= MAX_KANS}>
          カンする
        </Button>
        <Button variant="secondary" onClick={() => setUra((u) => !u)}>
          {ura ? '裏ドラを伏せる' : 'リーチして和了る（裏ドラをめくる）'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setTiles(randomDeadWall())
            setKans(0)
            setUra(false)
          }}
        >
          配り直す
        </Button>
      </ButtonRow>

      <div className={styles.pairs}>
        {indicators.map((indicator, k) => (
          <IndicatorRow
            key={`omote-${k}`}
            label={k === 0 ? 'ドラ' : `カン${k}`}
            indicator={indicator}
            kind="表"
          />
        ))}
        {ura &&
          indicators.map((_, k) => (
            <IndicatorRow
              key={`ura-${k}`}
              label={k === 0 ? '裏ドラ' : `カン裏${k}`}
              indicator={tiles[(2 + k) * TILES_PER_STACK + 1]}
              kind="裏"
            />
          ))}
      </div>

      <p className={styles.readout}>
        ドラは全部で <Num>{(kans + 1) * (ura ? 2 : 1)}</Num> 種類。
        {kans === 0
          ? 'カンが入っていないので、めくれているのは開門位置から3幢目の上段だけ。'
          : `カンを ${kans} 回したので、そのぶん海底の側へ ${kans} 幢ぶん表示牌が増えている。`}
        {ura && '　裏ドラは表示牌の真下。リーチして和了ったときだけ見る。'}
      </p>
    </Sunk>
  )
}

// --- ドリル -----------------------------------------------------------------

/** ドラ表示牌を逆向きに1つ戻した牌。「次」と反対に数える誤答を作るために使う。 */
function prevTile(tile: NormalTile): NormalTile {
  const suit = suitOf(tile)
  const rank = rankOf(tile)
  if (suit !== 'z') return `${rank === 1 ? 9 : rank - 1}${suit}` as NormalTile
  if (rank <= NORTH) return `${rank === 1 ? NORTH : rank - 1}z` as NormalTile
  return `${rank === HAKU ? 7 : rank - 1}z` as NormalTile
}

/** 一周する表示牌。ここを間違える人がいちばん多いので、出題を寄せる。 */
const WRAP_INDICATORS: TileType[] = ['9m', '9p', '9s', '4z', '7z']
const OTHER_HONORS: TileType[] = ['1z', '2z', '3z', '5z', '6z']
const PLAIN_NUMBERS: TileType[] = ALL_TILES.filter((t) => !isHonor(t) && rankOf(t) !== 9)

function pickIndicator(): TileType {
  const r = Math.random()
  if (r < 0.45) return pick(WRAP_INDICATORS)
  if (r < 0.7) return pick(OTHER_HONORS)
  if (r < 0.95) return pick(PLAIN_NUMBERS)
  // 赤五が表示牌になることもある。普通の五と同じ扱い
  return pick(RED_TILES)
}

function makeChoices(indicator: TileType): NormalTile[] {
  const base = normalize(indicator)
  const correct = nextTile(base)
  // 引っかけはどれも実際に起きる取り違え
  const wrong: NormalTile[] = [base, prevTile(base)]
  if (isHonor(base)) {
    // 風牌と三元牌をまたいで数えてしまう誤答（北→白 / 中→東）
    wrong.push(rankOf(base) <= NORTH ? '5z' : '1z')
    wrong.push(rankOf(base) <= NORTH ? '7z' : '4z')
  } else {
    // 種類（萬子・筒子・索子）を移してしまう誤答
    const suits: Suit[] = ['m', 'p', 's']
    for (const s of suits) {
      if (s !== suitOf(base)) wrong.push(`${rankOf(correct)}${s}` as NormalTile)
    }
  }
  const set = new Set<NormalTile>([correct])
  for (const w of wrong) set.add(w)
  return shuffled([...set].slice(0, 5))
}

interface Question {
  indicator: TileType
  choices: NormalTile[]
}

function makeQuestion(): Question {
  const indicator = pickIndicator()
  return { indicator, choices: makeChoices(indicator) }
}

function ruleOf(indicator: TileType): ReactNode {
  const base = normalize(indicator)
  if (!isHonor(base)) {
    if (rankOf(base) === 9) {
      return (
        <>
          <strong>数牌は 9 の次が 1 に戻る。</strong>
          「10」は無いので一周する。種類（萬子・筒子・索子）はまたがない。
        </>
      )
    }
    return (
      <>
        <strong>数牌は数字をひとつ上げるだけ。</strong>
        種類（萬子・筒子・索子）は変わらない。
      </>
    )
  }
  if (rankOf(base) <= NORTH) {
    return (
      <>
        <strong>風牌は 東 → 南 → 西 → 北 → 東 の順に一周する。</strong>
        北の次は東で、白には行かない。字牌は<strong>風牌と三元牌で輪が別</strong>。
      </>
    )
  }
  return (
    <>
      <strong>三元牌は 白 → 發 → 中 → 白 の順に一周する。</strong>
      中の次は白で、東には行かない。字牌は<strong>風牌と三元牌で輪が別</strong>。
    </>
  )
}

function DoraDrill() {
  const drill = useDrill(makeQuestion)
  const { question, result } = drill
  const judged = result !== null

  const [picked, setPicked] = useState<NormalTile | null>(null)
  const [shown, setShown] = useState(question)
  if (shown !== question) {
    setShown(question)
    setPicked(null)
  }

  const answer = nextTile(question.indicator)

  const check = () => {
    const base = normalize(question.indicator)
    drill.judge(
      picked === answer,
      <>
        <p>
          ドラ表示牌は「めくった牌がドラ」ではなく、<strong>次の牌を指す矢印</strong>。
          表示牌が{tileName(question.indicator)}なので、ドラは
          <strong>{tileName(answer)}</strong>。
        </p>
        <p>{ruleOf(question.indicator)}</p>
        <Cycle indicator={question.indicator} />
        {isRed(question.indicator) && (
          <p className={styles.note}>
            表示牌が赤五でも、普通の五と同じに扱う。赤五は表示牌と関係なく、
            それ自体が常に1翻ぶん乗る牌。
          </p>
        )}
        {picked === base && (
          <p className={styles.note}>
            選んだのは表示牌そのもの。めくれている牌はドラではない。
            この牌を手に持っていても点数は増えない。
          </p>
        )}
        {picked === prevTile(base) && (
          <p className={styles.note}>数える向きが逆。表示牌から見て「次」の牌がドラ。</p>
        )}
      </>,
    )
  }

  return (
    <Drill
      title="ドラ当て"
      instruction={
        <>
          めくれたドラ表示牌はこれ。<strong>ドラはどの牌？</strong>牌をクリックして答える。
        </>
      }
      state={drill}
      onCheck={check}
      canCheck={picked !== null}
    >
      <div className={styles.question}>
        <Tile tile={question.indicator} size={52} caption="ドラ表示牌" />
      </div>

      <div className={styles.scroll}>
        <TileRow>
          {question.choices.map((t) => (
            <Tile
              key={t}
              tile={t}
              size={44}
              mark={
                judged
                  ? t === answer
                    ? 'correct'
                    : picked === t
                      ? 'wrong'
                      : 'none'
                  : picked === t
                    ? 'selected'
                    : 'none'
              }
              onClick={() => setPicked(t)}
              disabled={judged}
            />
          ))}
        </TileRow>
      </div>
    </Drill>
  )
}

export function Dora() {
  return (
    <>
      <Card>
        <Heading no="1.3">ドラの決定</Heading>
        <Lead>めくるのは王牌の上段、開門位置から3幢目。ドラは「めくった牌の次の牌」。</Lead>

        <p>
          ネット麻雀では画面にドラが並んでいるので、
          <strong>めくった牌そのものがドラ</strong>だと覚えてしまっている人が多い。
          手積みでは自分でめくって自分で読み替えるので、ここを取り違えると点数が丸ごと変わる。
          覚えることは2つだけ。<strong>どこをめくるか</strong>と、
          <strong>めくった牌の次がドラ</strong>。
        </p>

        <h3 className={styles.sub}>どこをめくるか</h3>
        <p>
          王牌は <Num>{DEAD_WALL_STACKS}</Num> 幢＝<Num>{DEAD_WALL_TILES}</Num> 枚。
          開門位置（割れ目）側から数えて、
        </p>
        <ul>
          <li>
            <strong>1幢目・2幢目</strong>（<Num>{RINSHAN_TILES}</Num> 枚）＝ 嶺上牌。カンをしたときに取る
          </li>
          <li>
            <strong>3幢目の上段</strong> ＝ ドラ表示牌。ここを1枚だけ表にする
          </li>
          <li>
            <strong>3幢目の下段</strong> ＝ 裏ドラ表示牌。伏せたまま置いておく
          </li>
          <li>
            <strong>4幢目より先</strong> ＝ カンが入ったときにめくる表示牌の置き場
          </li>
        </ul>
        <p>
          めくるのは<strong>上段の1枚だけ</strong>。表にした牌は元の位置に置いたままにして、
          局が終わるまで動かさない。ずらして置くと、次にカンが入ったときにどこをめくるか分からなくなる。
        </p>

        <h3 className={styles.sub}>ドラは表示牌の「次」</h3>
        <p>
          めくれた牌はドラそのものではなく、<strong>ドラを指す矢印</strong>。
          <Tile tile="3p" size={26} /> がめくれたら、ドラは <Tile tile="4p" size={26} /> になる。
          端まで来たら一周して戻るのがポイント。
        </p>

        <Table>
          <thead>
            <tr>
              <th>表示牌</th>
              <th>ドラ</th>
              <th>覚え方</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>数牌の 1〜8</td>
              <td>ひとつ上の数字</td>
              <td>種類（萬・筒・索）は変わらない</td>
            </tr>
            <tr>
              <td>数牌の 9</td>
              <td>同じ種類の 1</td>
              <td>10 は無いので一周する</td>
            </tr>
            <tr>
              <td>東 南 西 北</td>
              <td>次の風</td>
              <td>北の次は東。白へは行かない</td>
            </tr>
            <tr>
              <td>白 發 中</td>
              <td>次の三元牌</td>
              <td>中の次は白。東へは行かない</td>
            </tr>
            <tr>
              <td>赤五</td>
              <td>同じ種類の 6</td>
              <td>赤は普通の五として扱う</td>
            </tr>
          </tbody>
        </Table>

        <div className={styles.cycles}>
          <p className={styles.cycleLabel}>数牌は 9 の次が 1（筒子の例）</p>
          <Cycle indicator="9p" />
          <p className={styles.cycleLabel}>風牌は 北 の次が 東</p>
          <Cycle indicator="4z" size={30} />
          <p className={styles.cycleLabel}>三元牌は 中 の次が 白</p>
          <Cycle indicator="7z" size={30} />
        </div>

        <h3 className={styles.sub}>カンをするたびに1枚増える</h3>
        <p>
          誰かがカンをしたら、<strong>次の幢の上段</strong>をめくる。
          これがカンドラ。カンは1局に <Num>{MAX_KANS}</Num> 回までなので、
          表示牌は最大で <Num>{MAX_KANS + 1}</Num> 枚並ぶ。
          めくる向きは嶺上牌とは反対、つまり<strong>海底の側へ1幢ずつ</strong>進む。
        </p>
        <p>
          カンドラは<strong>全員のドラ</strong>。カンをした人だけのものではない。
          自分がカンをした結果、他家の手にドラが3枚乗ることも普通に起きる。
        </p>

        <h3 className={styles.sub}>裏ドラは表示牌の真下</h3>
        <p>
          <strong>リーチをかけて和了ったときだけ</strong>、表示牌の真下（同じ幢の下段）を表にする。
          これが裏ドラ表示牌で、読み方は表と同じく「次の牌」。
          カンドラの下も同時にめくる（カン裏）。
          リーチしていなければ最後まで見ない。和了っていない人も見ない。
        </p>

        <h3 className={styles.sub}>めくって確かめる</h3>
        <Stage />

        <h3 className={styles.sub}>赤ドラ</h3>
        <p>
          このサイトの標準では、五萬・五筒・五索が1枚ずつ赤い牌になっている。
          赤五は持っているだけで1翻ぶん増える。表示牌とは無関係なので、
          ドラ表示牌をめくる前から効いている。
        </p>

        <Callout kind="warn" title="つまずきやすい所">
          <ul>
            <li>
              <strong>表示牌をドラだと思う。</strong>いちばん多い間違い。
              めくれている牌は矢印で、ドラはその次
            </li>
            <li>
              <strong>ドラは役ではない。</strong>ドラだけでは和了れない。
              リーチや役牌など、何か役がひとつ要る。ドラは翻を足すだけ
            </li>
            <li>
              <strong>字牌の輪をまたぐ。</strong>北の次は東、中の次は白。
              風牌と三元牌はつながっていない
            </li>
            <li>
              <strong>下段を先にめくる。</strong>裏ドラはリーチして和了ったときだけ。
              めくってしまうと局がやり直しになることもある
            </li>
            <li>
              <strong>カンドラのめくり忘れ。</strong>カンをしたら誰かがめくる。
              点数申告のときに気づくと、もう手が倒れていてもめ事になりやすい
            </li>
          </ul>
        </Callout>

        <Callout kind="local">
          このサイトでは<strong>カンドラは即めくり</strong>（カンの直後にめくる）を標準とする。
          明槓は打牌のあとにめくる流儀、暗槓だけ即めくる流儀もある。
          裏ドラ・カン裏を採用しない場もあるので、卓に着いたら
          「カンドラは即めくりか」「カン裏はありか」だけ確認しておくとよい。
        </Callout>
      </Card>

      <Card>
        <DoraDrill />
      </Card>
    </>
  )
}
