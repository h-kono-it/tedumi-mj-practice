import type { ComponentType } from 'react'
import type { Tile } from '../core/tile'

import { Stacking } from '../pages/ch1/Stacking'
import { Dealer } from '../pages/ch1/Dealer'
import { BreakPoint } from '../pages/ch1/BreakPoint'
import { LastDraw } from '../pages/ch1/LastDraw'
import { Dora } from '../pages/ch1/Dora'

import { Chombo } from '../pages/ch2/Chombo'
import { NineTerminals } from '../pages/ch2/NineTerminals'
import { Calling } from '../pages/ch2/Calling'

import { Overview } from '../pages/ch3/Overview'
import { Fu } from '../pages/ch3/Fu'
import { Han } from '../pages/ch3/Han'
import { Points } from '../pages/ch3/Points'
import { Payment } from '../pages/ch3/Payment'
import { ScoreSheet } from '../pages/ch3/ScoreSheet'
import { ScoreDrill } from '../pages/ch3/ScoreDrill'

export interface SectionDef {
  /** URL のハッシュに使う。`#/1-2` の `1-2` */
  slug: string
  no: string
  title: string
  /** 目次に出す牌。章ごとに色を変え、数字が節の順番になる */
  tile: Tile
  /** 手を動かす練習があるか */
  drill: boolean
  Page: ComponentType
}

export interface ChapterDef {
  no: string
  title: string
  subtitle: string
  sections: SectionDef[]
}

export const CHAPTERS: ChapterDef[] = [
  {
    no: '一',
    title: 'スタートまで',
    subtitle: '卓に着いてから配牌が終わるまで',
    sections: [
      { slug: '1-0', no: '1.0', title: '山の積み方', tile: '1m', drill: true, Page: Stacking },
      { slug: '1-1', no: '1.1', title: '親番の決め方', tile: '2m', drill: true, Page: Dealer },
      { slug: '1-2', no: '1.2', title: 'どこから山をとるか', tile: '3m', drill: true, Page: BreakPoint },
      { slug: '1-2-1', no: '1.2.1', title: '最後の取り方', tile: '4m', drill: true, Page: LastDraw },
      { slug: '1-3', no: '1.3', title: 'ドラの決定', tile: '5m', drill: true, Page: Dora },
    ],
  },
  {
    no: '二',
    title: 'ネットだと気にしないポイント',
    subtitle: '自動で処理されていたものを自分でやる',
    sections: [
      { slug: '2-0', no: '2.0', title: 'よくあるチョンボ一覧', tile: '1p', drill: false, Page: Chombo },
      { slug: '2-1', no: '2.1', title: '九種九牌のカウント方法', tile: '2p', drill: true, Page: NineTerminals },
      { slug: '2-2', no: '2.2', title: '鳴ける？鳴けない？', tile: '3p', drill: true, Page: Calling },
    ],
  },
  {
    no: '三',
    title: '点数計算',
    subtitle: '符を数え、飜を数え、誰がいくら払うかまで',
    sections: [
      { slug: '3-0', no: '3.0', title: '大まかな計算方法', tile: '1s', drill: false, Page: Overview },
      // 実戦では先に飜を数え、満貫に届かないときだけ符を数える。その順に並べる
      { slug: '3-1', no: '3.1', title: '飜数計算', tile: '2s', drill: true, Page: Han },
      { slug: '3-2', no: '3.2', title: '符計算', tile: '3s', drill: true, Page: Fu },
      { slug: '3-3', no: '3.3', title: '点数計算', tile: '4s', drill: true, Page: Points },
      { slug: '3-4', no: '3.4', title: '誰にいくら？', tile: '5s', drill: true, Page: Payment },
      // 3.5 は卓の脇で引くための表、3.6 はそれを閉じて手を動かすための総合ドリル
      { slug: '3-5', no: '3.5', title: '点数表', tile: '6s', drill: false, Page: ScoreSheet },
      { slug: '3-6', no: '3.6', title: '点数計算ドリル', tile: '7s', drill: true, Page: ScoreDrill },
    ],
  },
]

export const ALL_SECTIONS: SectionDef[] = CHAPTERS.flatMap((c) => c.sections)

export function findSection(slug: string): SectionDef | undefined {
  return ALL_SECTIONS.find((s) => s.slug === slug)
}

export function neighbours(slug: string): { prev?: SectionDef; next?: SectionDef } {
  const i = ALL_SECTIONS.findIndex((s) => s.slug === slug)
  if (i < 0) return {}
  return { prev: ALL_SECTIONS[i - 1], next: ALL_SECTIONS[i + 1] }
}
