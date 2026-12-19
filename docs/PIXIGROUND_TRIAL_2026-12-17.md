# PixiJS 地面描画の安全な試験導入（2026-12-17）
状態：採用候補、実機比較前。課題 #3 の軽量化第二工程。
## 入口・操作
現行シミュレーション https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/workbench/stage-editor/integration-preview.html
マップ上の「描画」で「PixiJS（試験）」と「従来」を切り替える。初回およびリロード・BFCache復帰時は必ず従来方式。設定の保存・転送はしない。
## 分離と安全
- 現行地形SVGの描画・矩形、六角形、道路・川接続・中間層・オブジェクト・発光・アニメ・ユニットの深度順を維持。位置選択、戦闘・AI・シナリオ・BGM・保存データ・全既存エディタは変更しない。
- 第一段階は **静的な地面のみ**。ValdiaStageMapView の既存頂点/原点を用いて1素材1枚のテクスチャを作成し、WebGLスプライトとして一度だけ描画。夜間のsRGB色行列を維持し、約0.45論理pxの継ぎ目対策。第1章22×16の352セルは1種類の地面テクスチャを共有。マップ拡縮は従来の画面サイズ変更。常時Tickerなし。
- 独立アダプタ workbench/stage-editor/pixi-ground-renderer.js。GPU初回描画が成功するまでは元のSVGを表示。描画成功後に地面SVGのみ非表示（削除しない）。OFF・ステージ変更・ロード失敗・GPUコンテキスト喪失・安全上限超過時、元のSVGを即時復帰し、GPUキャンバス・スプライト・テクスチャ・コンテキストを破棄。非同期の古い描画結果は採用しない。動く地面は従来方式へ戻す。論理面積4M px・辺4096・4096セル・64素材を上限とし、解像度倍率最大1.5、端末のDPRを無制限に使用しない。
- PixiJS v8.12.0 (MIT) を workbench/stage-editor/vendor/pixi-8.12.0/ に固定保管。npm公式tarball https://registry.npmjs.org/pixi.js/-/pixi.js-8.12.0.tgz の sha512 をnpmメタデータと照合した。
  tarball sha512-or7vrH7WajLevu/JnGMdD80JaSpTlXfjwCLtzhg2BL60LWPf1pF0w08Qleiqr1Saj012gevguM//+6HzzVlnfA==
  bundle SHA256 f69d3e1aad9db2498db0f4e9f103df7062cbaf52f5e19792102008c96fd11b34
  同梱LICENSEの著作権表記を保持。JSの読み込みは選択時のみ・同一オリジン・SHA384 SRI照合。将来版は自動更新しない。
- 切り離し手順：UIの「従来」で即時に解除、リロード後も従来。完全撤去は integration-preview.html の pixi-ground-renderer.js scriptタグ、mapRenderer/Status のラベルと mapPixiGround を削除し、vendor/pixi-8.12.0/ とアダプタを削除。integration-preview.js の optional hook は存在しなくても動く（整理時はhookと ground返り値も削除可）。またこの導入コミットのみを revert すれば一括撤去。保存データ・ステージJSONに変換や改修は不要。mainの強制巻戻しは禁止（並行研究を守る）。
## 検証
- Node: pixi-ground-renderer.test.cjs（実データ352セル/1テクスチャ、全原点一致、入力マップ不変・安全上限・アニメ地面拒否・既定OFF・遅延完了・ステージ切換・例外・GPU喪失・破棄）PASS。
- integration-map-view.test.js、depth-ui-handler.test.js、chapter1-registered.test.cjs PASS。
- ローカルChromiumは本体が欠損していたため、試験専用にnpm @sparticuz/chromium 158.0.1（tarball整合性照合済み）を一時取得し、SwiftShaderのWebGLで pixi-ground-browser.test.cjs を実行。第1章の実地面PNG（GitHub blob f8a47c1118d5e0ef04cf26c2b4ab4591c4558eea）で352枚/1種、夜間中心ピクセル [31,44,29,255]（元画像近傍の色変換期待 [29.4,42.3,28.525]）、従来SVG上層保持、拡縮とセル選択、手動OFF、実GPUコンテキスト喪失からの自動復帰、ライブラリ読込拒否からの復帰を確認。
- 現行integration-preview.htmlを390×844のタッチ・モバイル相当設定で起動。登録第1章JSONを隔離ブラウザ内で取り込み、PixiJS選択・352枚/1種、全体ズーム、従来への復帰、切替前後でゲームstate/selection/localStorage完全一致、ページ再読み込み時の従来既定を確認。テスト環境の不足した他の画像素材は実機と異なる。
- 実機iPhoneの性能・画質、全素材の完全な描画一致、Pagesの配信反映は未検証。ソフトウェアWebGLの結果は実機速度の証明ではない。
## 実機判定・次工程
同じ第1章で同じ倍率、夜・天候、演出・ヘックス設定を揃え、「従来」⇄「PixiJS（試験）」で連続パン、ズーム、配置・味方選択を比較する。見た目（特に継ぎ目・拡大時の画質）・遅延・発熱・安定性を確認し、さらなる改善が必要ならオブジェクト/影/発光を計測して次段階を分離実装。現時点で全面移行や速度改善率は保証しない。

## 2026-12-20 第二段階：静止中間層（未採用）
- 既存のPixiJS選択を拡張。地面の上に静止した中間素材をCanvas 2Dで一度合成し、1枚の追加WebGLテクスチャとして描画。既存MapViewの配置寸法・正六角形クリップ・回転／反転・sRGB夜間色を利用。元画像ファイル・マップJSON・戦闘状態・保存・入力判定・地形編集は変更しない。
- 中間層全体が対応可能な場合のみ非表示にする。接続エンジンが処理した道路・川は別レイヤーのまま。未処理道路、動く素材、複合、発光、画像取得失敗、上限超過は従来中間SVGを維持し、地面だけPixiJS。GPU喪失・OFF・章切替で元SVGを復帰。動く木、前後関係のあるオブジェクト、ユニット、天候は今回対象外。
- 上限：1024配置/32ソース/合計16M元画素/追加Canvas4M画素。DPRは既存Pixi解像度上限を継承。余計な常時描画ループなし。追加テクスチャのメモリと初回合成時間が増える可能性があるため実測で採用判断。
- 登録第1章（22×16、174配置）では接続エンジンの道路・川17配置を除いた静止土素材9配置/1種が候補。実接続エンジン報告・実機による結果は未確認。Node模擬テストで正規座標・352クリップ・9描画・夜間/アルファ・不対応時の復帰・手動切替・GPU喪失・データ不変を検証、既存Pixi試験と構文PASS。integration-map-view.test.js は既存のアニメ位相期待値695が現在293.526…となる失敗が変更前後で同一。別課題として保留。ブラウザ色・復帰試験を追加したが Chromium 本体不在のため未実行。実画面・実機の速度・画質・公開反映は未確認。
- 次工程：同じ章と同じ天候で既存計測UI（mapPerf）および画面の操作応答を従来/Pixiで比較。オブジェクト・ユニットを統一深度順でGPU化するには既存depth-orderを再利用し、遮蔽・発光とアニメーションを保全して段階導入。道路川は既存の接続ラスタ試験と重複しない。マップエディタには同じ描画計画を接続できるか別途検証し、正式採用まで従来表示を既定とする。
