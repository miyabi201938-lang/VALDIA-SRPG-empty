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
