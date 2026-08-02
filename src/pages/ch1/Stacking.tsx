import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Tile } from '../../components/Tile'
import { Button, ButtonRow, Callout, Card, Choice, Choices, Heading, Lead, Num, Sunk } from '../../components/ui'
import { Drill, useDrill } from '../../components/Drill'
import {
  STACKS_PER_WALL,
  TILES_PER_STACK,
  TILES_PER_WALL,
  TOTAL_STACKS,
  TOTAL_TILES,
} from '../../core/wall'
import styles from './Stacking.module.css'

/** 積み上げの実演。`stacks` の数だけ左から幢が建っている状態を描く。 */
function WallFigure({ stacks }: { stacks: number }) {
  return (
    <div className={styles.figure}>
      <div className={styles.labels}>
        <span>上段</span>
        <span>下段</span>
      </div>
      <div className={styles.scroll}>
        <div className={styles.wall}>
          {Array.from({ length: STACKS_PER_WALL }, (_, i) => {
            const built = i < stacks
            return (
              <div key={i} className={styles.stack}>
                <span className={built ? styles.slot : `${styles.slot} ${styles.empty}`}>
                  {built && <Tile size={22} />}
                </span>
                <span className={built ? styles.slot : `${styles.slot} ${styles.empty}`}>
                  {built && <Tile size={22} />}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Stage() {
  const [stacks, setStacks] = useState(0)
  const [playing, setPlaying] = useState(false)
  const done = stacks >= STACKS_PER_WALL

  useEffect(() => {
    if (!playing) return
    if (done) {
      setPlaying(false)
      return
    }
    const id = setTimeout(() => setStacks((n) => n + 1), 260)
    return () => clearTimeout(id)
  }, [playing, done, stacks])

  return (
    <Sunk>
      <WallFigure stacks={stacks} />
      <p className={styles.counter}>
        <Num>{stacks}</Num> 幢 ／ <Num>{STACKS_PER_WALL}</Num> 幢　＝
        <Num>{stacks * TILES_PER_STACK}</Num> 枚 ／ <Num>{TILES_PER_WALL}</Num> 枚
      </p>
      <ButtonRow>
        <Button onClick={() => setStacks((n) => Math.min(STACKS_PER_WALL, n + 1))} disabled={done}>
          1幢（2枚）積む
        </Button>
        <Button variant="secondary" onClick={() => setPlaying((p) => !p)} disabled={done}>
          {playing ? '止める' : '最後まで積む'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setPlaying(false)
            setStacks(0)
          }}
          disabled={stacks === 0}
        >
          崩す
        </Button>
      </ButtonRow>
      {done && (
        <p className={styles.doneNote}>
          17幢が建った。これを卓の縁と平行に揃えて、自分の前へまっすぐ押し出す。
        </p>
      )}
    </Sunk>
  )
}

interface CountQuestion {
  text: string
  choices: number[]
  answer: number
  unit: string
  explain: ReactNode
}

const QUESTIONS: (() => CountQuestion)[] = [
  () => ({
    text: '4人で136枚を分けて積む。1人あたり何枚積む？',
    choices: [17, 34, 36, 68],
    answer: TILES_PER_WALL,
    unit: '枚',
    explain: (
      <>
        <Num>136</Num> ÷ <Num>4</Num> ＝ <Num>34</Num> 枚。
        これが 17幢×2段になる。配りきれずに余ったら、どこかで数え間違えている。
      </>
    ),
  }),
  () => ({
    text: '17幢は何枚？',
    choices: [17, 26, 34, 51],
    answer: STACKS_PER_WALL * TILES_PER_STACK,
    unit: '枚',
    explain: (
      <>
        1幢は上下2枚の組。<Num>17</Num> × <Num>2</Num> ＝ <Num>34</Num> 枚。
        「幢」は枚数ではなく2枚1組の柱の数を数える単位。
      </>
    ),
  }),
  () => ({
    text: '4人が積み終わったとき、卓の上の山は全部で何幢？',
    choices: [34, 68, 72, 136],
    answer: TOTAL_STACKS,
    unit: '幢',
    explain: (
      <>
        <Num>17</Num> × <Num>4</Num> ＝ <Num>68</Num> 幢。枚数にすると{' '}
        <Num>136</Num> 枚で、これが牌の全数。
      </>
    ),
  }),
  () => ({
    text: '積み終わってから数えたら、自分の山が16幢しかなかった。何枚足りない？',
    choices: [1, 2, 4, 17],
    answer: 2,
    unit: '枚',
    explain: (
      <>
        足りないのは1幢＝<Num>2</Num> 枚。自分の山が短いときは、たいてい他の誰かの山が18幢になっている。
        全員で幢の数を数え直すのが早い。
      </>
    ),
  }),
  () => ({
    text: '牌を伏せて混ぜたあと、自分の前に集める牌は何枚？',
    choices: [13, 17, 34, 68],
    answer: TILES_PER_WALL,
    unit: '枚',
    explain: (
      <>
        <Num>34</Num> 枚。<Num>136</Num> ÷ <Num>4</Num> の結果を自分の手元に確保してから積み始めると、
        積んだあとで足りない・余るという事故が起きにくい。
      </>
    ),
  }),
]

function makeQuestion(): CountQuestion {
  return QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]()
}

function StackingDrill() {
  const drill = useDrill<CountQuestion>(makeQuestion)
  const [picked, setPicked] = useState<number | null>(null)

  const check = useCallback(() => {
    if (picked === null) return
    drill.judge(picked === drill.question.answer, drill.question.explain)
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
      title="数を数える"
      instruction={drill.question.text}
      state={state}
      onCheck={check}
      canCheck={picked !== null}
    >
      <Choices>
        {drill.question.choices.map((choice) => {
          const isAnswer = choice === drill.question.answer
          const chosen = picked === choice
          return (
            <Choice
              key={choice}
              state={
                drill.result
                  ? isAnswer
                    ? 'correct'
                    : chosen
                      ? 'wrong'
                      : 'idle'
                  : chosen
                    ? 'picked'
                    : 'idle'
              }
              onClick={() => setPicked(choice)}
              disabled={drill.result !== null}
            >
              {choice} {drill.question.unit}
            </Choice>
          )
        })}
      </Choices>
    </Drill>
  )
}

export function Stacking() {
  return (
    <>
      <Card>
        <Heading no="1.0">山の積み方</Heading>
        <Lead>136枚を4人で分け、1人が17幢（34枚）を積む。</Lead>

        <p>
          全自動卓なら勝手に出てくる山を、手積みでは自分たちで作る。やることは単純で、
          <strong>牌を伏せて混ぜ、34枚を2段に積み、自分の前へ押し出す</strong>だけ。
          ここでつまずくのはほとんどが「枚数」と「揃え方」なので、その2点だけ気をつければよい。
        </p>

        <ol>
          <li>
            <strong>牌を全部伏せる。</strong>
            表が1枚でも見えていたら混ぜる意味がなくなる。裏返しは全員で手分けする。
          </li>
          <li>
            <strong>両手でかき混ぜる（洗牌）。</strong>
            音を立ててよく混ぜる。誰かが「もういい」と言うまで、全員の手で混ぜるのが作法。
          </li>
          <li>
            <strong>自分の前に34枚を寄せる。</strong>
            混ぜ終わったら牌を手元に引き寄せる。ここで数を意識しておくと後が楽。
          </li>
          <li>
            <strong>2枚重ねの幢を17本作る。</strong>
            慣れないうちは、まず17枚を横一列に並べ、その上にもう17枚を載せるとやりやすい。
            指を揃えて2枚を挟み、そのまま横に並べていく人が多い。
          </li>
          <li>
            <strong>まっすぐ揃えて前へ押し出す。</strong>
            両手で山の両端を挟み、卓の縁と平行にして中央へ。
            隣の山と角がぴったり合うと、四角い「城」になる。
          </li>
        </ol>

        <Stage />

        <Callout kind="warn" title="つまずきやすい所">
          <ul>
            <li>
              <strong>幢の数が合わない。</strong>17幢を目視で数えるのは意外と難しい。
              山がひとつだけ長い／短いと、後で取る牌が足りなくなる。積んだら一度数える。
            </li>
            <li>
              <strong>山が斜めになる、隙間が空く。</strong>
              1.2 で「右から何幢目」を数えるので、幢が離れていると数え間違いの元になる。
            </li>
            <li>
              <strong>上段と下段がずれる。</strong>ずれた山は取るときに崩れる。
              崩れた牌の表が見えたらチョンボ（2.0）の話になる。
            </li>
            <li>
              <strong>まだ混ぜている人がいるのに積み始める。</strong>
              混ぜ終わりの合図を待つ。
            </li>
          </ul>
        </Callout>

        <Callout kind="local">
          山を押し出す位置（卓の線に合わせるか、手前に少し残すか）や、洗牌の音の出し方は場によって違う。
          その卓のやり方に合わせれば問題ない。
        </Callout>
      </Card>

      <Card>
        <StackingDrill />
        <p className={styles.tail}>
          全部で <Num>{TOTAL_TILES}</Num> 枚。ここが合っていないと、以降の王牌14枚や
          ツモ70回といった数もすべてずれる。
        </p>
      </Card>
    </>
  )
}
