<!-- 作業中・未採用。正式機能／公開画面から未接続。元ファイル: tools/hex-map-editor/CONNECTION_ENGINE_README.md -->

# 道路・河川共通接続エンジン（試作コア）

状態：**幾何コアを独立モジュールとして追加。エディタ統合・実機QA前。**  
保存先：`main/workbench/hex-engine/`（未採用の作業領域）

## ファイル

- `hex-terrain-connection-engine.js` — DOM非依存の共通幾何API
- `tests/hex-terrain-connection-engine.test.js` — 正六角形・odd-r配置・中心線・幅の基礎テスト
- `docs/HEX_GEOMETRY_GAME_WIDE_AUDIT_2026-12-07.md` — ゲーム全体への影響監査

## 現在のAPI

```js
const geometry = ValdiaHexTerrain.createGeometry({
  width: 513.4,
  height: 592.777,
  pitchX: 513.4,
  pitchY: 444.583,
  oddRowOffsetX: 256.7,
  orientation: "odd-r",
  vertices: [
    [256.7, 0], [513.4, 148.194], [513.4, 444.583],
    [256.7, 592.777], [0, 444.583], [0, 148.194]
  ]
});

const curve = ValdiaHexTerrain.buildCenterline(
  geometry, 0, 0, "upperLeft", "lowerRight"
);
const ribbon = ValdiaHexTerrain.buildRibbon(curve, 42);
const path = ValdiaHexTerrain.toSvgPath(ribbon.outline, true);
```

- `createGeometry`：エディタと同じ頂点・ピッチ・奇数行オフセットを受け取る。
- `origin / center / polygon / neighbors / neighbor / port`：セル位置、中心、頂点、6方向の隣接、辺中点を共通化。
- 方向順は `upperRight, right, lowerRight, lowerLeft, left, upperLeft`。隣接セルの反対側ポートは必ず同一座標になる。
- `buildCenterline`：選んだ2辺の中点を結ぶベジェ中心線を生成。
- `buildRibbon`：中心線の法線から左右輪郭を作り、一定幅の帯を生成。
- `validateConnection`：隣接ポート座標の誤差を検査。
- `toSvgPath`：輪郭をSVGパスへ変換。

## 現時点の制限

- 現在の中心線は2ポート間の基礎カーブ。複数ヘックスを横断する自動接続・分岐・交差は未実装。
- テクスチャの弧長マッピング、土・草の縁、水面・岸の合成は未実装。
- 曲率が強い場合の内側輪郭の自己交差検査とラウンド／ベベル処理は次段階。
- エディタUI・マスターパレット・PNG出力との接続は未実装。
- ゲーム本体 `game.js` には接続していない。

## 次の実装順

1. Nodeで基礎テストを実行し、幾何・6方向隣接・ポート連続性・幅を確認。
2. 6方向すべてのポート対を可視化するQA SVGを生成。
3. 急カーブの輪郭自己交差検出・角処理を追加。
4. 承認済み道路マスターを使った弧長方向テクスチャ配置を実装。
5. 直線→カーブ→直線の接続プレビューをエディタに追加。
6. 道路QA合格後、河川の水面・岸プロファイルを追加。
7. ゲーム全体の正六角形移行は別の監査・回帰工程で実施し、この素材エンジンと独立して検証する。

## 実行

リポジトリルートから：

```sh
node workbench/hex-engine/tests/hex-terrain-connection-engine.test.js
```
