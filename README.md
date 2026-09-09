# 手積み麻雀の練習

ネット麻雀しか知らない人が、手積みの卓で困らないようにするための教材サイト。
山の積み方から点棒の受け渡しまでを、読むだけでなく手を動かして練習できます。

<https://tedumi-mj-practice.hkono.workers.dev/>

## 扱う内容

| 章 | 内容 |
| --- | --- |
| 一 | 山の積み方、親番の決め方、開門位置、最後の取り方、ドラの決定 |
| 二 | よくあるチョンボ、九種九牌の数え方、鳴ける／鳴けないの判断 |
| 三 | 飜数計算、符計算、点数計算、誰にいくら払うか、点数表、点数計算ドリル |

各節に練習用のGUIを置いています（目次で「練習」と付いている節）。

## 扱うルール

- 4人打ちのみ
- 流儀は標準的なものひとつに固定。切り上げ満貫は採用せず、連風牌の雀頭は2符
- 場所によって違いが大きい箇所は、本文中に「流儀による違い」として明記

## 開発

```sh
npm install
npm run dev      # 開発サーバー
npm test         # ルールのロジックのテスト（src/core）
npm run build    # 型チェック＋本番ビルド
npm run preview  # ビルド結果をローカルで確認
```

ルールのロジックは `src/core/` に純粋関数として置き、UIから切り離しています。
点数計算のように間違いが致命的な部分はここにテストがあります。

## デプロイ

Cloudflare Workers の静的アセット配信に載せます。サーバー側のコードは持ちません。

```sh
npx wrangler login   # 初回のみ
npm run deploy       # build して wrangler deploy
```

設定は `wrangler.jsonc`。`name` がそのまま `<name>.<account>.workers.dev` のURLになります。

## 構成

```
src/
  core/        ルールのロジック（tile, wall, meld, hand, yaku, fu, score）
  components/  共通UI（牌のSVG描画、カード、ドリルの枠）
  pages/       各節のページ
  site/        章立ての定義とハッシュルーター
```

詳しい規約は `CLAUDE.md` にあります。
