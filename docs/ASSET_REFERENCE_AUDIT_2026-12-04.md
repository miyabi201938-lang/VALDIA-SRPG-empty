# 資産・参照先の追加照合（2026-12-04）

対象：`main`。既存原本・画像・音声は変更していない。

## 今回確認したファイル
- `audio-manager.js`
- `music/README.md`
- `se/README.md`
- `maps/README.md`
- `maps/reference_assets/flags/README.md`
- `maps/territory_layers/README.md`

## 確認結果

### 音声共通管理
- `audio-manager.js` はBGMとSEを別Setで管理し、ミュート設定をlocalStorageへ保存する共通制御を実装している。
- `ValdiaAudio.registerAudio/registerMany`、BGM/SEの有効・無効切替、AudioContextとSE用GainNode、storageイベントによる同一オリジン別タブへの設定反映がある。
- このファイル単体からは、各音源の実ファイル参照元・画面別再生箇所・全音源がregisterされているかまでは確定できない。次段階でHTML/JSからの呼び出しを照合する。

### 音楽・SE
- `music/README.md` はmusicフォルダ内の6音源を案内し、ルート直下にも `Iron & Dust - Instrumental Take 2.mp3` があると記載。2ファイルの同一性・利用先・採用状態は未確認。削除・移動しない。
- `se/README.md` は `pencil-writing.mp3` を例示しているだけで、配置済み・採用済みの証拠にはならない。READMEと音源実体・再生コードを分けて確認する。

### 地図合成・国旗
- 国旗READMEと領土レイヤーREADMEの双方に旧workflow記述があるが、両READMEとも2026-12-04時点で現行mainにworkflowが存在しない旨の注意書きを持つ。
- 現行機能としてworkflowを案内しない。既存PNGと過去の成功記録は保全する。
- `maps/README.md` はミルディア領土レイヤー未制作を明記。未制作は欠落・不整合と扱わない。

## 未解決・次の照合
1. `audio-manager.js` を呼ぶHTML/JSと各音源パスを特定し、music内とルート直下の同名音源の参照先を比較する。
2. 鉛筆SEの実体有無と参照コードを確認し、READMEの例示表現を実態に合わせて分類する。
3. 地図・国旗の同一blob画像について、コード／READMEからの参照先と各配置の役割を調べる。画像の同一性だけで削除しない。
4. 参照先の確認が終わるまでファイルの削除・移動・改名はしない。

## 判定
この回は音声制御の共通実装とREADMEの記載を確認した段階。音源の採用・重複・実際の画面参照を確定したものではない。


## 音源参照コード照合（2026-12-04・第2回）

### 実際の参照元
- `index.html` は `audio-manager.js` を `images.js` と `game.js` より先に読み込む。
- `game.js` は `window.ValdiaAudio.registerMany` でBGM5本を登録し、シーン別に切り替える。
  - タイトル：ルート直下 `帝国の黄昏.mp3`
  - ストーリー：ルート直下 `興亡のレクイエム.mp3`
  - インターミッション：ルート直下 `インターミッション.mp3`
  - 戦闘：ルート直下 `Iron & Dust - Instrumental Take 2.mp3`
  - MV：`music/鉄と灰 - Chant Take 2.mp3`
- `title-preview.html` は独立したプレビュー音源を参照する。
  - タイトル：ルート直下 `帝国の黄昏.mp3`
  - ストーリー：`music/Storm Before the Battle.mp3`
  - インターミッション：ルート直下 `インターミッション.mp3`
  - 序文後MV：`music/鉄と灰 - Chant Take 2.mp3`
  - 序文の鉛筆SE：`se/pencil-writing.mp3`（0.6倍速、ループ範囲を制御する処理あり）
- `se/pencil-writing.mp3` は現行treeに存在し、title-previewから実際にロード・再生されることをコード上で確認。現時点で `game.js` からの参照は確認できない。
- `music/Storm Before the Battle.mp3` は現行treeに存在し、title-previewのストーリーBGMに使用。通常ゲーム本編の `game.js` ストーリー曲は別音源（興亡のレクイエム）。両者を同じ採用音源として扱わない。

### バイナリ重複の照合
Git treeのblob SHAが同一であるため、次のルート直下／music配下のペアは同一blob（同一内容）と確認できた。
- `Iron & Dust - Instrumental Take 2.mp3` と `music/Iron & Dust - Instrumental Take 2.mp3`
- `帝国の黄昏.mp3` と `music/帝国の黄昏.mp3`
- `インターミッション.mp3` と `music/インターミッション.mp3`
- `興亡のレクイエム.mp3` と `music/興亡のレクイエム.mp3`

ただし、ルート直下の4ファイルは `game.js` または `title-preview.html` が参照している。現段階では削除・移動しない。music側の同一blobコピーも、READMEの整理方針や他の外部参照を確認するまでは保留。

### 判定と残作業
- 音声管理の読込順と通常ゲーム／タイトルプレビューのBGM参照はコード上で確認できた。
- ルートとmusicの同一blob重複は確定したが、整理対象にするかは未決定。
- 次は `images.js` の画像資産参照、地図・国旗・MV画像の重複blobを調べる。音源は一切変更しない。


## 画像資産・コード参照照合（2026-12-04）

### 調査範囲
- mainのGit tree（242エントリ、truncated=false）から画像形式68ファイルを抽出。
- `images.js`、`game.js`、`index.html`、`style.css`、`title-preview.html`、MV共通定義・再生コード、Hex Map Editorを照合。
- Base64埋め込み画像の本体は表示・転記せず、宣言名と参照有無のみ確認。

### `images.js` の状態
- 13行・約517KB。`MIRA_HEX_SPRITE`、`MIRA_ATLAS_SELECTED`、`MIRA_ATLAS_RUN`、`MIRA_ATLAS_MILD`、`MIRA_ATLAS_SEVERE` の5つのBase64画像定数を保持。
- `index.html` から読み込まれるが、5定数名はいずれも現行 `game.js` と `style.css` 内で参照されていない（今回の文字列照合範囲）。
- 一方、`game.js` のCSSにはミラのフィールド用画像が複数Base64で直接埋め込まれている。したがって `images.js` は現行実行時の未参照候補だが、内容の一致・履歴上の役割・他HTMLからの参照を追加確認するまでは削除しない。

### コードから確認できた画像参照
- 通常ゲーム `game.js`：地形背景 `a_high_resolution_top_down_oblique_pixel_art_rpg.png`、タイトル背景 `タイトル1.PNG`、ミラの状態別立ち絵WebP 3点、MV01/02のGIF、世界設定用の `帝国成立前.PNG` と `帝国初期.PNG` を参照。
- `style.css` も地形背景PNGを参照。
- `title-preview.html`：`assets/title-screen/` 内の背景・ロゴ・NEW/LOAD/OPTIONS画像5点を参照。
- MV共通定義 `opening-mv/scenes.js`：MV01のGIF2点、MV02の顔画像とフレーム4点、MV03のフレーム4点を登録。MV03専用player／previewも同じ4フレームを読み込む。
- MV04の画像4点はGit treeに存在するが、今回確認した共通シーン定義・本編再生コードからの参照は確認できず。README等での手動利用可能性は残るため「未使用」と断定しない。
- Hex Map EditorはユーザーがPNGを登録し、公開 `maps/terrain/masters/library.json` を取得して表示する方式。固定の画像ファイルを直接参照するのではなく、JSON内のdataUrlを利用する。
- 国旗PNG、領土レイヤーPNG、マスター地図は今回確認したゲーム本編の画像参照コードには現れない。資料・プレビュー用途と実行時用途を分けて管理する。

### 完全一致画像
Git blob SHAが一致する同一画像は1組（3パス）を確認：
- `continent_master.png` = `maps/reference_assets/master_map.png` = `maps/territory_layers/master_map.png`

3ファイルは同一内容だが、保管場所は「ルートの大陸マスター」「参照素材」「領土レイヤー側の作業基底図」と用途が異なる可能性がある。用途の最終確認前に削除・移動しない。他の画像ファイル間ではGit blob SHA一致を確認できなかった。

### 判定・保留
- 画像ファイル68点の存在と、主要な実行時参照先を一次照合した。
- 画像の完全一致は上記3パスの1組のみ。
- `images.js` は読込自体はあるが、宣言定数の参照が見つからない。整理候補として記録し、削除は保留。
- MV04、国旗・領土レイヤー、キャラクター参考画像、ステージSVG等は、実行時参照がないことだけで未使用・不要と判断しない。
- 画像・コード・README・マスターJSONは変更していない。

### 次の調査
1. キャラクター・ステージ・MV各分野のREADME／進捗と画像ファイルを対応付け、正本・参考・履歴・未確定を区分する。
2. `images.js` と `game.js` 内Base64画像の同一性・由来を、巨大なデータを会話に出さずに比較する。
3. タイトル画像・国旗・世界地図・領土レイヤーの用途と保管先を台帳へ反映する。
4. 原本の整理は棚卸し完了後、案を提示して承認を得てから行う。
