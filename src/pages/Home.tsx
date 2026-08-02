import { Tile } from '../components/Tile'
import { CHAPTERS } from '../site/sections'
import styles from './Home.module.css'

/** サイコロの目の配置。3×3のグリッド上の位置で表す。 */
const PIPS: Record<number, [number, number][]> = {
  1: [[2, 2]],
  2: [
    [1, 1],
    [3, 3],
  ],
  3: [
    [1, 1],
    [2, 2],
    [3, 3],
  ],
  4: [
    [1, 1],
    [1, 3],
    [3, 1],
    [3, 3],
  ],
  5: [
    [1, 1],
    [1, 3],
    [2, 2],
    [3, 1],
    [3, 3],
  ],
  6: [
    [1, 1],
    [1, 3],
    [2, 1],
    [2, 3],
    [3, 1],
    [3, 3],
  ],
}

export function Die({ value, size = 34 }: { value: number; size?: number }) {
  return (
    <div className={styles.die} style={{ width: size, height: size }} role="img" aria-label={`サイコロ ${value}`}>
      {(PIPS[value] ?? []).map(([row, col], i) => (
        <span key={i} className={styles.pip} style={{ gridRow: row, gridColumn: col }} />
      ))}
    </div>
  )
}

function Wall() {
  return (
    <div className={styles.wall} aria-hidden="true">
      {Array.from({ length: 17 }, (_, i) => (
        <span key={i} className={styles.stack}>
          <span className={styles.stackTop}>
            <Tile size={30} />
          </span>
          <span className={styles.stackBottom}>
            <Tile size={30} />
          </span>
        </span>
      ))}
    </div>
  )
}

export function Home() {
  return (
    <>
      <div className={styles.hero}>
        <h1 className={styles.heroTitle}>
          牌を積むところから、
          <br />
          <em>点棒を渡すところまで</em>
        </h1>
        <p className={styles.heroLead}>
          全自動卓とネット麻雀が代わりにやってくれていた手順を、自分の手でやるための練習場です。
          読んで終わりにせず、各節に手を動かす練習を置いています。
        </p>
        <div className={styles.dice}>
          <Die value={4} />
          <Die value={3} />
        </div>
        <Wall />
      </div>

      <div className={styles.chapters}>
        {CHAPTERS.map((chapter) => (
          <section key={chapter.no} className={styles.chapter}>
            <div className={styles.chapterHead}>
              <span className={styles.chapterNo}>{chapter.no}</span>
              <h2 className={styles.chapterTitle}>{chapter.title}</h2>
            </div>
            <p className={styles.chapterSub}>{chapter.subtitle}</p>
            <div className={styles.sections}>
              {chapter.sections.map((section) => (
                <a key={section.slug} href={`#/${section.slug}`} className={styles.section}>
                  <Tile tile={section.tile} size={24} />
                  <span>
                    <span className={styles.sectionNo}>{section.no}</span> {section.title}
                  </span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
