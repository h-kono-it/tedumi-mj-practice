import { Fragment } from 'react'
import { Tile } from '../../components/Tile'
import { Gap, TileRow } from '../../components/ui'
import { winningIndexOf } from '../../core/hand'
import type { Decomposition, Group, WinContext } from '../../core/hand'

/**
 * 和了形を面子の切れ目つきで並べる。3.1〜3.6 が同じ見せ方をするので共通にしてある。
 */

/** 牌の下に添える注記。和了牌と、鳴いてきた面子であることを示す */
function captionFor(group: Group, ctx: WinContext, index: number): string | undefined {
  if (winningIndexOf(group, ctx) === index) return '和了牌'
  if (index !== 0 || !group.called) return undefined
  return group.open ? '鳴き' : '暗槓'
}

export function HandView({
  ctx,
  decomp,
  size = 34,
}: {
  ctx: WinContext
  decomp: Decomposition
  size?: number
}) {
  return (
    <TileRow>
      {decomp.groups.map((group, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <Gap />}
          {group.tiles.map((tile, ti) => (
            <Tile key={ti} tile={tile} size={size} caption={captionFor(group, ctx, ti)} />
          ))}
        </Fragment>
      ))}
    </TileRow>
  )
}
