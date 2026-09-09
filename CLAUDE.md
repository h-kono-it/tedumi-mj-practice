# 手積み麻雀の練習サイト

ネット麻雀しか知らない人が、手積み（全自動卓でない卓）で困らないようにするための教材サイト。
テキストの解説だけでなく、実際に手を動かすドリルUIを各節に置くのが目的。

## 技術スタック

- Vite + React 19 + TypeScript（SPA、サーバーなし）
- ルーティングは自前のハッシュルーター（`#/1-2` の形）。外部ルーターは入れない
- スタイルは CSS Modules（`*.module.css`）。CSS-in-JS もUIライブラリも使わない
- テストは Vitest
- ホスティングは Cloudflare Workers の静的アセット配信

## 扱うルールの方針

- **4人打ちのみ**。三麻は対象外
- **流儀は標準的なものひとつに固定する**。場所によって違う部分を網羅しようとしない
- ただし違いが大きい箇所は `<Callout kind="local">` で「流儀による違い」として一言添える
- 想定する標準：サイコロ2度振りで親決め、王牌14枚、ドラ表示牌は王牌の上段左から3枚目、
  カンドラは即めくり、赤ドラあり（各色1枚）

## ディレクトリ

```
src/
  core/        ルールのロジック（UIに依存しない純粋な関数）
    tile.ts      牌の型とユーティリティ
    wall.ts      山・サイコロ・開門位置
    meld.ts      鳴きの可否判定
    hand.ts      面子分解
    yaku.ts      役判定
    fu.ts        符計算
    score.ts     点数・支払い分配
  components/  共通UI（Tile, ui, Drill）
  pages/       各節のページ（ch1/ ch2/ ch3/）
  site/        章立ての定義（sections.tsx）
```

`src/site/sections.tsx` が章と節の一覧。ページを足したらここに登録する。

三章は点数まわりの共通部品を節どうしで使い回している。

- `pages/ch3/scoreTable.ts` … 符×飜の一覧、ロン／ツモの額、選択肢の作り方（純粋関数）
- `pages/ch3/ScoreGrid.tsx` … 早見表そのもの。`fuList` で範囲を変えられる
- `pages/ch3/HandView.tsx` … 和了形を面子の切れ目つきで並べる
- `pages/ch3/scoreScenarios.ts` … 3.6 の出題データ。符・飜・点数は `evaluateHand()` に計算させる
- `pages/ch3/scoreDrillQuestions.ts` … 3.6 の出題ロジック。UIから切り離してテストしている

出題データと出題ロジックには `*.test.ts` がある。手牌を足したら
「和了形になっているか」「選択肢が4つ揃うか」がそこで確かめられる。

## 牌の表現（`src/core/tile.ts`）

- `Tile` = `'1m'`〜`'9m'`（萬子）/ `'1p'`〜`'9p'`（筒子）/ `'1s'`〜`'9s'`（索子）/ `'1z'`〜`'7z'`（東南西北白發中）
- 赤ドラは `'0m' '0p' '0s'`。`normalize()` で普通の五に落ちる
- `parseTiles('123m456p11z')` で記法から配列へ。`stringifyTiles()` はその逆
- 他に `sortTiles` `countTiles` `nextTile`（ドラ表示牌→ドラ）`isYaochu` `isHonor` `tileName` など

## 既存の共通UI

```tsx
import { Tile } from '../../components/Tile'
// tile 省略で裏向き / rotated で横向き / mark は 'selected' | 'correct' | 'wrong'
<Tile tile="1m" size={44} mark="selected" onClick={...} caption="ドラ" />

import { Card, Heading, Lead, Callout, Button, ButtonRow, Choices, Choice,
         Table, TableWrap, Num, TileRow, Gap, Sunk, numCell } from '../../components/ui'
<Heading no="1.2">どこから山をとるか</Heading>
<Lead>一行の要約</Lead>
<Callout kind="local">流儀による違いの注記</Callout>

import { Drill, useDrill } from '../../components/Drill'
const drill = useDrill(() => makeQuestion())   // 問題を生成する関数を渡す
drill.question / drill.result / drill.judge(correct, explainNode) / drill.next
<Drill title="開門位置" instruction="..." state={drill} onCheck={...} canCheck={...}>
  {問題のUI}
</Drill>
```

`useDrill` が出題・採点・正答率を持つので、ドリルは問題の生成と採点だけ書けばよい。
`judge()` の第2引数の解説文がこの教材の本体なので、なぜそうなるかを必ず書く。

## デザイン

画面全体が雀卓（深緑のフェルト）、コンテンツは象牙色のカード。
目次は章＝牌の種類（一章＝萬子 / 二章＝筒子 / 三章＝索子）、節番号＝牌の数字。

CSS変数（`src/index.css`）：
`--felt --paper --paper-sunk --paper-edge --ink --text --text-muted --accent --accent-strong --ok --ok-bg --ng --ng-bg --blue --radius --shadow-card --font-sans --font-mincho --font-mono`

色やサイズをハードコードせず、この変数を使う。

## コード規約

- コメントと文言は日本語。コメントは「なぜ」を書く。自明な処理に注釈を足さない
- ルールのロジックは `core/` に純粋関数として書き、UIから切り離す。テストはここに書く
- 1ファイル1責務。ページは読み物 → ドリルの順に組み立てる
- 文言は「答え合わせ」「次の問題」のように、押した結果がそのまま名前になる形にする
