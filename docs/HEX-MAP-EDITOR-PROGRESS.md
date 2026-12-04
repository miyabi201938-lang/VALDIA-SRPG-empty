# ヘックスマップエディタ進捗（2026-12-04）

## 現在の対象
- Repository: `miyabi201938-lang/VALDIA-SRPG-empty`
- Branch: `main`（このリポジトリは main を使う運用）
- Editor: `tools/hex-map-editor/index.html`
- Master index: `maps/terrain/masters/library.json`

## 確認できた現状
- 直近コミットでオブジェクト配置・PCドラッグ関連の修正と、不要なダブルタップ状態参照の整理が行われている。
- エディタは IndexedDB（`valdia-hex-editor-v1`）にマスター画像データを保存し、起動時に GitHub の `maps/terrain/masters/library.json` を取得している。
- 現在の `library.json` は各マスターの `dataUrl`（PNGのBase64本体）を内包する形式。ファイルが約7.5MBという前提で、起動時に大きなJSONと画像データをまとめて取得・解析する構造が負荷要因になっている。
- エディタのコードにも `loadRemoteLibrary()` が一覧JSONを取得し、各 `dataUrl` をIndexedDBへ保存する実装がある。
- 画像の既存データは削除しない。移行中も現行ライブラリをバックアップとして保持する。

## 合意した改善方針
1. PNG画像本体はPNGファイルとしてリポジトリに保存する。
2. 一覧JSONにはID・表示名・分類・サイズ・画像パス・寸法などのメタデータのみを保存し、Base64画像本体を含めない。
3. 起動時は軽量な一覧JSONだけを読み込む。
4. パレット表示や盤面配置で必要になった画像だけを遅延読み込みする。
5. 既存のマスター画像5種類（地面1種類＋オブジェクト4種類）を維持し、参照先を移行する。元画像を消したり再圧縮したりしない。
6. IndexedDBの既存データとの互換性・復元手順を確認してから切り替える。

## 次の作業
- 現在のJSONをプログラム的に解析し、全マスターのID・ファイル名・種別・寸法を一覧化する（Base64本文は出力しない）。
- PNG本体がすでに保存されている場所を調査し、存在する画像を再利用する。未配置の画像だけを既存のBase64からPNGファイルとして抽出する。
- 新しい軽量JSONとPNGの保存先を用意し、全5種類の参照が解決することを確認する。
- `index.html` を軽量JSON＋遅延画像読み込み方式へ段階的に変更する。
- PCでのオブジェクト移動確認はPC利用可能時に実施する。スマホではドラッグ移動を使わない操作へ整理する。

## 未完了・注意点
- PCでのオブジェクト移動は未確認。
- マスター画像の分離・遅延読み込みは未実装。
- 現時点では画像本体を含む旧 `library.json` を変更・削除しない。

## 追加調査（2026-12-04）
現行JSONを直接解析した結果：
- 実ファイルサイズ相当：7,537,249文字
- 登録数：5件
- 画像メタデータ：
  - `obj-dense-tree-cluster-a` / 1433×1098 / object / `dense_tree_cluster_a.png`
  - `obj-shrub-a-transparent-fixed2` / 809×522 / object / `shrub_a_transparent_fixed2.png`
  - `obj-tree-large-a` / 1285×1185 / object / `tree_large_a.png`
  - `obj-tree-small-a-transparent-fixed` / 635×556 / object / `tree_small_a_transparent_fixed.png`
  - `plain-grass-day-master-no-tufts-560x440` / 560×440 / ground / `plain-grass-day-master-no-tufts-560x440.png`
- 画像本体は現行JSON内のBase64に存在する。
- `maps/terrain/masters/<filename>` 直下には上記PNGが存在しない（GitHub Contents APIで404）。実際の保存先はまだ特定できていない。
- 旧JSONは現状維持。画像を抽出・再配置する前に、保存先とエディタの互換性を確定する。
