# 点数計算エンジンの使い方

`src/core/` の `hand.ts` `yaku.ts` `fu.ts` `score.ts` で完結している。UIからはここを呼ぶだけでよい。

## トップレベル

```ts
import { evaluateHand } from '../../core/score'
const result = evaluateHand(ctx: WinContext, table?: TableContext): HandResult
```

### `WinContext`（`src/core/hand.ts`）

```ts
interface WinContext {
  concealed: Tile[]      // 手の内。副露と和了牌は含めない
  called: CalledMeld[]   // 副露＋暗槓。門前なら []
  winningTile: Tile
  tsumo: boolean
  seatWind: number       // 自風 1=東 2=南 3=西 4=北。これが和了者の座席になる
  roundWind: number      // 場風
  riichi?: boolean
  doubleRiichi?: boolean
  ippatsu?: boolean
  haitei?: boolean       // 海底摸月（ツモ時のみ）
  houtei?: boolean       // 河底撈魚（ロン時のみ）
  rinshan?: boolean      // 嶺上開花（ツモ時のみ）
  chankan?: boolean      // 槍槓（ロン時のみ）
  doraIndicators?: Tile[]  // 表示牌であってドラそのものではない
  uraIndicators?: Tile[]   // 立直していなければ無視される
}

interface CalledMeld {
  kind: 'shuntsu' | 'koutsu' | 'kantsu'
  tiles: Tile[]   // 順子3枚・刻子3枚・槓子4枚。赤五を含めてよい
  open: boolean   // 暗槓だけ false。ポン/チー/明槓/加槓は true
}
```

和了者の座席は別引数ではなく `seatWind` で決まる（`1 = 東家 = 親`）。

### `TableContext`

```ts
interface TableContext {
  loser?: Seat           // ロンの放銃者
  honba?: number         // 本場
  riichiSticks?: number  // 場の供託
}
```

> **落とし穴**：ロン（`tsumo: false`）で `loser` を渡し忘れると、`payments` が全部0のまま `income` だけ正しい値になる。ロンなら必ず渡すこと。

### `HandResult`

```ts
interface HandResult {
  ok: boolean            // 和了形になっているか（役の有無は見ない）
  noYaku: boolean        // 形はあるが役なし＝和了れない
  decomposition: Decomposition | null   // 採用した面子分解（点数が最大になる解釈）
  yaku: Yaku[]           // { name: string; han: number; yakuman: number }[]
  yakuHan: number        // 役だけの飜（ドラ抜き）
  yakumanMultiplier: number  // 0=役満でない, 1=役満, 2=ダブル役満
  dora: DoraCount        // { dora, red, ura, total }
  han: number            // 役＋ドラ（役なしなら 0）
  fu: FuResult | null
  payment: PaymentResult | null   // ok=false または noYaku=true のとき null
}
```

使う側の分岐は `if (!result.ok)` → `else if (result.noYaku)` → `else result.payment!` の順。

## 符の内訳

```ts
result.fu?.items   // FuItem[]

interface FuResult { fu: number; raw: number; items: FuItem[] }
interface FuItem { label: string; fu: number; tiles?: Tile[] }
```

`raw` が切り上げ前の合計、`fu` が点数計算に使う値。`tiles` は面子・雀頭・待ちの項目に入るので `<Tile>` を並べられる（副底・門前ロン・ツモには無い）。

`label` に入る文字列（ドリルの選択肢にそのまま使える）：

```
副底 / 副底（平和ツモは20符固定） / 門前ロン / ツモ / 順子
明刻（中張牌） 明刻（么九牌） 暗刻（中張牌） 暗刻（么九牌）
明槓（中張牌） 明槓（么九牌） 暗槓（中張牌） 暗槓（么九牌）
雀頭 雀頭（役牌） 雀頭（連風牌）
両面待ち 嵌張待ち 辺張待ち 単騎待ち 双碰待ち
喰い平和の特例 / 七対子
```

単体で使うなら `calcFu(decomp, ctx): FuResult` と `roundUpFu(raw): number`。

## 役と飜

```ts
result.yaku       // [{ name: '立直', han: 1, yakuman: 0 }, ...]
result.yakuHan
result.dora       // { dora: 1, red: 0, ura: 2, total: 3 }
result.han
```

**ドラは `yaku[]` に入らない。** 飜数の内訳を出すUIは `dora` から「ドラ1／赤ドラ1／裏ドラ2」の行を自分で足す。
役満成立時は通常役が列挙されず、`yakuHan` は0、`yakumanMultiplier` に倍数が入る。

役名の文字列：

```
立直 ダブル立直 一発 門前清自摸和 海底摸月 河底撈魚 嶺上開花 槍槓
断幺九 平和 一盃口 二盃口 三色同順 一気通貫 三色同刻 対々和 三暗刻
三槓子 小三元 混老頭 混全帯幺九 純全帯幺九 混一色 清一色 七対子
役牌 白 / 役牌 發 / 役牌 中 / 場風 東(南西北) / 自風 東(南西北)
役満：国士無双 四暗刻 大三元 大四喜 小四喜 字一色 清老頭 緑一色 四槓子 九蓮宝燈
```

単体では `judgeYaku(decomp, ctx)`、`countDoraHan(ctx)`、`isPinfu(decomp, ctx)`。

## 支払い

```ts
type Seat = 1 | 2 | 3 | 4        // 1=東家=親
const SEATS: readonly Seat[]
seatName(seat): string           // '東家'〜'北家'
isDealerSeat(seat): boolean

result.payment!.payments         // Record<Seat, number>
```

`payments` は和了者自身が必ず `0`。**積み棒は含み、供託は含まない**（供託は場に置かれた棒なので誰の支払いでもない）。
恒等式：`Σpayments + riichiPoints === income`

```ts
interface PaymentResult {
  base: number           // 基本点（頭打ち後）
  limit: 'mangan'|'haneman'|'baiman'|'sanbaiman'|'yakuman'|null
  limitLabel: string     // '満貫'…'役満'/'数え役満'。頭打ちでなければ ''
  points: number         // 素点合計（積み棒・供託を除く）
  fromDealer: number     // ツモ時に親が払う額（親の和了なら子1人あたり）。ロンなら0
  fromNonDealer: number  // ツモ時に子1人が払う額。ロンなら0
  ronPayment: number     // ロン時に放銃者が払う素点。ツモなら0
  honbaPoints: number    // honba * 300
  riichiPoints: number   // riichiSticks * 1000
  payments: Record<Seat, number>
  income: number         // points + honbaPoints + riichiPoints
}
```

## 符と飜から直接計算する

和了形を組まずに符×飜だけで表を作れる。

```ts
basePoints(fu: number, han: number, yakumanMultiplier = 0): number
calcPayments(input: PaymentInput): PaymentResult

interface PaymentInput {
  fu: number
  han: number        // 役＋ドラ。役満時は無視
  yakuman?: number   // 1=役満 2=ダブル役満
  winner: Seat
  tsumo: boolean
  loser?: Seat       // ロン時必須
  honba?: number
  riichiSticks?: number
}
```

## 面子分解

```ts
decompose(ctx): Decomposition[]   // 全解釈。和了形でなければ []
isWinningHand(ctx): boolean

interface Decomposition {
  form: 'standard' | 'chiitoitsu' | 'kokushi'
  melds: Group[]      // standard は4つ（副露が先頭）。七対子・国士は []
  pair: Group | null  // 七対子は null
  groups: Group[]     // melds + pair（七対子は7対子）
  wait: 'ryanmen'|'kanchan'|'penchan'|'tanki'|'shanpon'
  winningGroupIndex: number
}

interface Group {
  kind: 'shuntsu'|'koutsu'|'kantsu'|'pair'
  tiles: Tile[]
  open: boolean            // 明面子か（暗槓と手の内は false）
  called: boolean          // 副露由来か（暗槓は called=true, open=false）
  hasWinningTile: boolean
}
```

## 採用しているルール

喰いタンあり・後付けあり・**切り上げ満貫なし**（30符4飜=7700、60符3飜=7700）・数え役満あり・
七対子は4枚使い不可・連風牌は雀頭2符／役は2飜・混老頭とチャンタは複合しない・
四暗刻単騎と国士十三面と純正九蓮はいずれも単倍役満。

流儀が割れる箇所はソース内に「※流儀差」コメントがあるので、`<Callout kind="local">` の元ネタに使える。
