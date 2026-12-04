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
