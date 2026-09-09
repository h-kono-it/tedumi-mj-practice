import { describe, expect, it } from 'vitest'
import {
  callOf,
  makeCallQuestion,
  makeReverseQuestion,
  makeTotalQuestion,
  makeTsumoQuestion,
} from './scoreDrillQuestions'

/**
 * 出題としての最低条件を、乱数を何度も回して確かめる。
 * 「選択肢が3つしか出ない」「ロンとツモの書き方が混ざって形だけで正解が割れる」といった
 * 壊れ方は型では防げないので、ここで見る。
 */

const TRIES = 400

/** ロンは「◯点」、ツモは「◯・◯」か「◯オール」。混ぜると答えが見た目で割れる */
function isTsumoForm(s: string): boolean {
  return s.includes('・') || s.endsWith('オール')
}

function checkChoices(choices: string[], answer: string) {
  expect(choices).toHaveLength(4)
  expect(new Set(choices).size).toBe(4)
  expect(choices).toContain(answer)
  const forms = new Set(choices.map(isTsumoForm))
  expect(forms.size).toBe(1)
}

describe('ツモの言い方', () => {
  it('選択肢が4つあり、すべてツモの書き方になっている', () => {
    for (let i = 0; i < TRIES; i++) {
      const q = makeTsumoQuestion()
      checkChoices(q.choices, q.answer)
      expect(isTsumoForm(q.answer)).toBe(true)
    }
  })
})

describe('親子とツモロンの総当たり', () => {
  it('選択肢が4つあり、ツモとロンの書き方が混ざらない', () => {
    for (let i = 0; i < TRIES; i++) {
      const q = makeCallQuestion()
      checkChoices(q.choices, q.answer)
      expect(isTsumoForm(q.answer)).toBe(q.tsumo)
      expect(q.answer).toBe(callOf(q.fu, q.han, q.dealer, q.tsumo))
    }
  })

  it('20符はロンでは出ないので、出題されない', () => {
    for (let i = 0; i < TRIES; i++) {
      const q = makeCallQuestion()
      if (q.fu === 20) expect(q.tsumo).toBe(true)
    }
  })
})

describe('点数から符と飜を戻す', () => {
  it('正解が1つに決まる。同じ点数になる選択肢を混ぜない', () => {
    for (let i = 0; i < TRIES; i++) {
      const q = makeReverseQuestion()
      checkChoices(q.choices, q.answer)
      // 選択肢のうち、出題された点数になるものは正解ひとつだけ
      const matching = q.choices.filter((label) => {
        const m = /^(\d+)符(\d+)飜$/.exec(label)
        if (!m) return false
        return callOf(Number(m[1]), Number(m[2]), q.dealer, false) === `${q.entry.value}点`
      })
      expect(matching).toEqual([q.answer])
    }
  })
})

describe('手牌から点数まで', () => {
  it('必ず点数の出る手が出題され、選択肢の書き方も揃っている', () => {
    for (let i = 0; i < TRIES; i++) {
      const q = makeTotalQuestion()
      expect(q.result.ok).toBe(true)
      expect(q.result.payment).not.toBeNull()
      checkChoices(q.choices, q.answer)
      expect(isTsumoForm(q.answer)).toBe(q.ctx.tsumo)
      // 役満は飜を数えない。満貫以上は符が点数に効かないので聞かない
      expect(q.asksHan).toBe(q.result.yakumanMultiplier === 0)
      expect(q.asksFu).toBe(q.result.yakumanMultiplier === 0 && q.result.han < 5)
      expect(q.loser).not.toBe(q.ctx.seatWind)
    }
  })
})
