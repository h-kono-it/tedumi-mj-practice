import type { ReactNode } from 'react'
import { CHAPTERS, neighbours } from '../site/sections'
import { Tile } from './Tile'
import styles from './Layout.module.css'

function Nav({ current }: { current: string }) {
  return (
    <nav className={styles.nav} aria-label="目次">
      <a href="#/" className={styles.brand}>
        <div className={styles.brandTitle}>手積み麻雀の練習</div>
        <div className={styles.brandSub}>卓に着いてから精算まで</div>
      </a>

      {CHAPTERS.map((chapter) => (
        <div key={chapter.no} className={styles.chapter}>
          <div className={styles.chapterHead}>
            <span className={styles.chapterNo}>{chapter.no}</span>
            <span className={styles.chapterTitle}>{chapter.title}</span>
          </div>
          <ul className={styles.list}>
            {chapter.sections.map((section) => (
              <li key={section.slug}>
                <a
                  href={`#/${section.slug}`}
                  className={styles.link}
                  aria-current={section.slug === current ? 'page' : undefined}
                >
                  <Tile tile={section.tile} size={22} className={styles.navTile} title={section.no} />
                  <span className={styles.navText}>{section.title}</span>
                  {section.drill && <span className={styles.drillBadge}>練習</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function Pager({ current }: { current: string }) {
  const { prev, next } = neighbours(current)
  if (!prev && !next) return null
  return (
    <div className={styles.footer}>
      {prev && (
        <a href={`#/${prev.slug}`} className={styles.pager}>
          <span className={styles.pagerLabel}>前へ　{prev.no}</span>
          <span className={styles.pagerTitle}>{prev.title}</span>
        </a>
      )}
      {next && (
        <a href={`#/${next.slug}`} className={[styles.pager, styles.pagerNext].join(' ')}>
          <span className={styles.pagerLabel}>次へ　{next.no}</span>
          <span className={styles.pagerTitle}>{next.title}</span>
        </a>
      )}
    </div>
  )
}

export function Layout({ current, children }: { current: string; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <Nav current={current} />
      <main className={styles.main}>
        {children}
        <Pager current={current} />
      </main>
    </div>
  )
}
