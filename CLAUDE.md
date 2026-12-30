# 魔王のダンジョン工房
魔王となって迷宮を作り、侵入者を迎え撃つ2D見下ろし形ゲーム。ビルド不要、`index.html` を開けば動く。

## 構成
- `js/data.js` 数値バランス / `js/sim.js` 規則(DOM非依存) / `js/art.js` ベクター描画 / `js/sound.js` 効果音 / `js/main.js` 画面・入力・ループ
- `file://` でも動くよう、ES modules ではなく通常の script を順に読み込む。

## 守ること
- ゲームの規則は `sim.js` にだけ書く。演出は `S.fx` のイベント経由で `main.js` が行う。
- 地形・設置物を変えたら `changed(S)` を呼ぶ(経路キャッシュの破棄)。
- 保存形式を変えるときは `v` を上げ、`load` で旧データを変換する(保存キー `maou.save.v1`)。
- iPad Safari を基準に、タップ領域44px以上、タッチだけで全操作できること。

## テスト
- `node --test tests/sim.test.js` 規則と自動プレイ / `node tests/bot.js` 難易度別の勝率
- `node tests/e2e.js [画像の出力先]` 実ブラウザ(要 Playwright)
