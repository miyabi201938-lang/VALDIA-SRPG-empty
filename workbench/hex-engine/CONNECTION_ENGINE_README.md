<!-- 作業中・未採用。正式機能／公開画面から未接続。元ファイル: tools/hex-map-editor/CONNECTION_ENGINE_README.md -->

# 道路・河川共通接続エンジン（試作コア）

状態：**幾何コアの基礎QA合格。複数ヘックス接続・素材描画・エディタ統合は未実施。**  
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
- `buildRouteCenterline`：隣接セルの進入・退出方向を検証し、複数ヘックスの中心線を連結。
- `buildRibbon`：中心線の法線から左右輪郭を作り、一定幅の帯を生成。
- `findSelfIntersections`：閉じた道路帯輪郭の非隣接辺どうしの交差を検出。
- `validateConnection`：隣接ポート座標の誤差を検査。
- `toSvgPath`：輪郭をSVGパスへ変換。

## 現時点の制限

- 現在の中心線は2ポート間の基礎カーブ。複数ヘックスを横断する自動接続・分岐・交差は未実装。
- テクスチャの弧長マッピング、土・草の縁、水面・岸の合成は未実装。
- 曲率が強い場合の内側輪郭の自己交差検査とラウンド／ベベル処理は次段階。
- エディタUI・マスターパレット・PNG出力との接続は未実装。
- ゲーム本体 `game.js` には接続していない。

## 次の実装順

1. 完了：Nodeで幾何・6方向隣接・ポート連続性・全15辺ペアの幅・自己交差テストを実行。
2. 完了：6辺から2辺を選ぶ全15組の接続プレビューSVGを生成し、GitHub Actions artifactへ保存。
3. 次：複数ヘックスをまたぐ連続中心線を実装し、セル境界で位置・接線・幅が連続するか検査。
4. 実装：複数ヘックス道路帯全体の輪郭自己交差検出を追加。直線・折れ曲がりルートの交差数をCIで検査。
5. 次：検査で交差が出た場合は、角のオフセット補正（ラウンド／ベベル）を導入し、複数の曲がり角・連続カーブを追加検証。
6. 道路マスターの承認後、弧長方向テクスチャ配置を実装。
7. 直線→カーブ→直線の接続プレビューをエディタに追加。
8. 道路QA合格後、河川の水面・岸プロファイルを追加。
9. ゲーム全体の正六角形移行は別の監査・回帰工程で実施し、この素材エンジンと独立して検証する。

## 実行

リポジトリルートから：

```sh
node workbench/hex-engine/tests/hex-terrain-connection-engine.test.js
```


## QA記録（2026-12-07）

- GitHub Actions `Hex Engine Workbench Test` run #5：成功。
- Node.js 20で既存基礎テストと追加テストを実行。
- 6辺の全15ペアについて中心線サンプル、左右輪郭の幅42、輪郭の自己交差なしを検査。
- 接続図 `hex-engine-connection-matrix` artifact を生成・保存。
- テスト中に `right.reverse()` が返却用の右輪郭点列を破壊する問題を検出。`right.slice().reverse()` に変更して点列を保持するよう修正し、再テスト合格。
- これは単一ヘックス内の2ポート接続QA。複数ヘックスをまたぐ連続性・素材テクスチャ・実機表示の合格を意味しない。

- 複数ヘックスの直線3セル・折れ曲がり3セルの中心線連結テストも成功（GitHub Actions run #9）。
- 隣接セルの進入方向を逆側と誤認する初期実装をテストで検出し、進入辺側の隣接セルを参照するよう修正。修正後の全テスト合格。
- 現在の `buildRouteCenterline` は各セルに進入・退出方向を指定する形式。ルート端点の自然なフェード、接線の角処理、分岐、テクスチャ配置は未実装。

### 複数ヘックス連続性QA（2026-12-07 追記）

- 各セル境界で、前区間末尾と次区間先頭の接線ベクトルを正規化して角度差（度）を計測するよう変更。
- 直線3セルルートは接線角度差1度未満をテスト条件に追加。
- 直線・折れ曲がり3セルの帯幅が全サンプルで42pxになることを検査。
- `buildRibbon` の幅値は法線オフセットから計算されるため、幅テストは全点の左右距離を実測する。
- `qa/generate-multi-route-preview.js` を追加し、直線／折れ曲がりルート、接続点、接線角度差、帯幅をSVGで可視化。
- GitHub Actionsで両方のプレビューを生成し、同一artifactへ保存するよう更新。
- 接線の数値検査と帯幅検査を追加した段階。折れ曲がりルートの輪郭自己交差・自然な見た目の最終承認はまだ。


### 道路帯全体の輪郭QA（2026-12-07 追記）
- `findSelfIntersections` を追加し、複数セルの道路帯を閉じた輪郭として交差検出。
- 直線3セル・折れ曲がり3セルの両方で、道路帯全体の自己交差ゼロを自動テストに追加。
- QAプレビューに交差数を表示し、下段ルートが画像枠から切れないよう高さを拡張。
- 交差検出は線分の厳密な交差を対象とする。接触・重なり・極端な鋭角での視覚的な膨らみは、追加ケースと画像確認で継続評価する。

- GitHub Actions run #19：複数セル道路帯の交差検査を含む全テスト成功。直線3セル・折れ曲がり3セルとも輪郭交差0件、幅42px。
- 最新プレビューは `hex-engine-route-continuity-previews` artifact（run #19）。直線／折れ曲がりの全体表示と交差件数を確認。
- 注意：線分の厳密交差検出であり、接触・重なり・鋭角での見た目の品質までは保証しない。

### 端点フェードQA（2026-12-07 追記）
- buildEndpointFade(centerline, fadeLength) を追加。各中心線サンプルに累積弧長と透明度を付与する独立した描画メタデータ。
- フェード曲線はsmoothstep。始点・終点は透明度0、十分な長さがあるルートでは指定フェード長の内側で透明度1へ到達する。
- フェード長がルート全長の半分を超える短いルートでも、両端のフェードを最小値で合成し、透明度が0〜1の範囲で連続する。
- 中心線、42pxの道路帯幅、輪郭生成には手を加えていない。
- テスト追加：両端0、長いルートの最大透明度1、始点側の単調増加、短いルートの重複フェード、入力エラーを検査。
- QA SVGは帯を短い四角形区間へ分割し、弧長に沿った透明度で端点フェードを可視化する。
- GitHub Actionsの今回コミットに対応する実行結果はまだ取得できていない。CI成功・画像の目視確認は保留。正式エディタ未接続。
