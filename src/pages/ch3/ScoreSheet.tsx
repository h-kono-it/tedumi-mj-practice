import { useState } from 'react'
import { Callout, Card, Heading, Lead, Sunk, Table, numCell } from '../../components/ui'
import { ScoreGrid, ScoreGridLegend } from './ScoreGrid'
import {
  FU_LIST_FULL,
  LIMIT_TIERS,
  basePoints,
  cellKinds,
  limitLabelOf,
  ronOf,
  tsumoLabel,
  tsumoOf,
} from './scoreTable'
import styles from './ScoreSheet.module.css'

/**
 * 3.5 点数表
 *
 * 覚えるための章ではなく、卓の脇で引くための章。
 * 数値はすべて core/score から作るので、この章と実際の採点がずれることはない。
 */

const HAN_BUTTONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]

const HONBA_LIST = [1, 2, 3, 4, 5]

function Lookup() {
  const [fu, setFu] = useState(30)
  const [han, setHan] = useState(3)

  const kinds = cellKinds(fu, han)
  const label = limitLabelOf(fu, han)
  const base = basePoints(fu, han)
  const exists = kinds.ron || kinds.tsumo

  return (
    <div className={styles.lookup}>
      <div className={styles.pickerRow}>
        <span className={styles.pickerLabel}>符</span>
        <div className={styles.picker}>
          {FU_LIST_FULL.map((v) => (
            <button
              key={v}
              type="button"
              className={[styles.chip, v === fu && styles.chipOn].filter(Boolean).join(' ')}
              onClick={() => setFu(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.pickerRow}>
        <span className={styles.pickerLabel}>飜</span>
        <div className={styles.picker}>
          {HAN_BUTTONS.map((v) => (
            <button
              key={v}
              type="button"
              className={[styles.chip, v === han && styles.chipOn].filter(Boolean).join(' ')}
              onClick={() => setHan(v)}
            >
              {v === 13 ? '13+' : v}
            </button>
          ))}
        </div>
      </div>

      <Sunk className={styles.panel}>
        <div className={styles.panelHead}>
          <span className={styles.panelTitle}>
            {fu}符 {han >= 13 ? '13飜以上' : `${han}飜`}
          </span>
          {label && <span className={styles.limitTag}>{label}</span>}
          {exists && <span className={styles.baseTag}>基本点 {base}</span>}
        </div>

        {exists ? (
          <div className={styles.grid}>
            <div className={styles.gridCell}>
              <span className={styles.gridLabel}>子のロン</span>
              <span className={styles.gridValue}>{kinds.ron ? ronOf(fu, han, false) : '—'}</span>
            </div>
            <div className={styles.gridCell}>
              <span className={styles.gridLabel}>子のツモ</span>
              <span className={styles.gridValue}>{tsumoLabel(fu, han, false)}</span>
              <span className={styles.gridSub}>合計 {tsumoOf(fu, han, false).points}</span>
            </div>
            <div className={styles.gridCell}>
              <span className={styles.gridLabel}>親のロン</span>
              <span className={styles.gridValue}>{kinds.ron ? ronOf(fu, han, true) : '—'}</span>
            </div>
            <div className={styles.gridCell}>
              <span className={styles.gridLabel}>親のツモ</span>
              <span className={styles.gridValue}>{tsumoLabel(fu, han, true)}</span>
              <span className={styles.gridSub}>合計 {tsumoOf(fu, han, true).points}</span>
            </div>
          </div>
        ) : (
          <p className={styles.panelNote}>
            この組み合わせは実際には出ません。20符は平和ツモだけの符（門前ロンなら+10符で30符）、
            25符は七対子だけの符で、どちらも最低2飜あります。
          </p>
        )}

        {exists && (
          <p className={styles.panelNote}>
            {han >= 5
              ? `${han >= 13 ? '13飜以上' : `${han}飜`}は${label}。符は点数に効かないので、符を数える必要はありません。`
              : kinds.ron
                ? `基本点は ${fu} × 2の${han}+2乗 = ${fu * 2 ** (han + 2)}${
                    base !== fu * 2 ** (han + 2) ? `（2000で頭打ちなので ${base}）` : ''
                  }。子はこれの4倍、親は6倍を受け取ります。`
                : `20符はツモにしか出ない符なので、ロンの欄は空です。`}
          </p>
        )}
      </Sunk>
    </div>
  )
}

export function ScoreSheet() {
  return (
    <>
      <Card>
        <Heading no="3.5">点数表</Heading>
        <Lead>
          符と飜が出たあとに引く表です。覚えるのは後まわしでよく、まず正しく引けることが大事。
          ここだけ開いておけば卓上で足ります。
        </Lead>

        <h3 className={styles.h3}>符と飜から引く</h3>
        <p>符と飜を選ぶと、親子とツモロンの4通りをまとめて出します。</p>
        <Lookup />
      </Card>

      <Card>
        <Heading>符×飜の全表</Heading>
        <ScoreGridLegend />

        <h3 className={styles.h3}>子の和了</h3>
        <ScoreGrid dealer={false} fuList={FU_LIST_FULL} />

        <h3 className={styles.h3}>親の和了</h3>
        <ScoreGrid dealer fuList={FU_LIST_FULL} />

        <p className={styles.note}>
          80符から上は槓が絡んだときにしか出ません。実戦で出会う符は30符と40符にかたよります。
          「—」はその組み合わせが実際には起きないところです。
        </p>

        <Callout>
          <p>
            表の中の関係を覚えると、暗記する数が減ります。
            <strong>飜が1つ増えると点数は2倍</strong>（{ronOf(30, 1, false)} →{' '}
            {ronOf(30, 2, false)} → {ronOf(30, 3, false)}）、
            <strong>親は子の1.5倍</strong>（子{ronOf(30, 3, false)} → 親{ronOf(30, 3, true)}）。
            この2つで、覚えるのは子の1飜の列だけで済みます。
          </p>
        </Callout>
      </Card>

      <Card>
        <Heading>満貫より上</Heading>
        <p>5飜を超えると符は点数に関係しなくなり、飜数だけで決まります。</p>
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
        <p className={styles.note}>
          役満（大三元などの役が成立した和了）は数え役満と同じ額です。ダブル役満を採る場所ではこの倍になります。
        </p>

        <p>
          4飜以下でも符が大きければ基本点が2000に届いて満貫になります。
          <strong>4飜は40符以上、3飜は70符以上</strong>が満貫。表の右下がすべて
          {ronOf(40, 4, false)}／{ronOf(40, 4, true)}で埋まっているのはこのためです。
        </p>
      </Card>

      <Card>
        <Heading>積み棒と供託</Heading>
        <p>
          表から出るのは<strong>素点</strong>だけです。実際に動く点棒は、ここに積み棒と供託が乗ります。
        </p>
        <Table>
          <thead>
            <tr>
              <th>本場</th>
              <th className={numCell}>ロン（放銃者が上乗せ）</th>
              <th className={numCell}>ツモ（各家が上乗せ）</th>
              <th className={numCell}>和了者の受け取り増</th>
            </tr>
          </thead>
          <tbody>
            {HONBA_LIST.map((h) => (
              <tr key={h}>
                <th>{h}本場</th>
                <td className={numCell}>+{h * 300}</td>
                <td className={numCell}>+{h * 100} ずつ</td>
                <td className={numCell}>+{h * 300}</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className={styles.note}>
          供託（リーチ棒）は1本1000点。場に出ている分をすべて和了者が総取りします。
          積み棒と違って誰かの支払いではなく、すでに場に置かれた棒を拾うだけです。
        </p>
        <p>
          分配のしかたと卓上での受け渡しは <a href="#/3-4">3.4 誰にいくら？</a> にあります。
          この表を見ながら手を動かす練習は <a href="#/3-6">3.6 点数計算ドリル</a>へ。
        </p>

        <Callout kind="local">
          <p>
            切り上げ満貫（30符4飜・60符3飜を満貫にする）を採る場所があります。この表は
            <strong>採用しない</strong>ルールで作っているので、30符4飜は子{ronOf(30, 4, false)}／親
            {ronOf(30, 4, true)}のままです。
          </p>
        </Callout>
      </Card>
    </>
  )
}
