import { Table, numCell } from '../../components/ui'
import { FU_LIST, HAN_LIST, cellKinds, ronOf, tsumoLabel } from './scoreTable'
import styles from './ScoreGrid.module.css'

/**
 * 符×飜の早見表。上段にロン、下段にツモを重ねる。
 * highlight を渡すとそのセルを光らせる（ドリルの答え合わせで使う）。
 */
export function ScoreGrid({
  dealer,
  highlight,
  fuList = FU_LIST,
}: {
  dealer: boolean
  highlight?: { fu: number; han: number } | null
  fuList?: readonly number[]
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
        {fuList.map((fu) => (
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
                      <span className={styles.ron}>{kinds.ron ? ronOf(fu, han, dealer) : '—'}</span>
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

export function ScoreGridLegend() {
  return (
    <p className={styles.legend}>
      上段が<strong>ロン</strong>（放銃者ひとりが払う額）、下段が<strong>ツモ</strong>。
      子のツモは「子の分・親の分」、親のツモは「◯◯オール」で書いています。
    </p>
  )
}
