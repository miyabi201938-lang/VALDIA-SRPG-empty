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
- Hex Map Editorは軽量な `maps/terrain/masters/library-index.json` を起動時に取得し、個別PNGを必要時に参照する方式へ2026-12-04に変更済み。旧 `library.json`（画像Base64入り約7.5MB）は保全用に残し、通常起動では取得しない。新規マスターは `incoming/` とGitHub Actionsの登録パイプラインで公開用PNG・indexを生成する。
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


## キャラクター・ステージ・MVの資料と画像実体の照合（2026-12-04）

### ミラのキャラクター画像
- characters/mira/reference/ に mira_battle_design_reference.PNG と mira_field_animation_reference_rev5.PNG が実在。READMEでは前者を高頭身戦闘デザインの原型、後者をフィールド動作の正式基準としている。両者は「デザイン／動作の参考資料」であり、ゲームに組み込む完成スプライトとは区別する。
- characters/mira/personality_reference/ には人物表現用PNGが7点。READMEのとおり、表情・角度・人物像の参考素材として扱い、戦闘・フィールド用の実装マスターと混同しない。
- characters/mira/battle/README.md は元画像「ミラ戦闘時モデル(3).PNG」がチャット添付のみでGitHub未登録と記録。一方、別名の戦闘デザイン参考画像 characters/mira/reference/mira_battle_design_reference.PNG は現行mainに存在する。これらが同一原画・同一バージョンかは未確認。ファイル名が異なるため、同一物と決めつけず「参照画像は存在／指定原画の登録状態は要確認」とする。
- characters/mira/battle/ と characters/mira/field/ にはREADME以外の実装用画像が現行treeで確認できない。ルート直下の状態別立ち絵WebP 3点と game.js 内Base64スプライトは別の既存実装資産であり、キャラクターフォルダのマスター体系へ自動的に統合しない。
- 透過・表情制作の進捗ファイルは未完了項目を含む。完了・採用素材として扱わない。

### 第1章「ローデンの亡霊」ステージ画像・マップ
- ステージフォルダには hex-grid-22x16.svg、map_preview.svg、地形分類・配置のJSON草案などが存在。これらは設計・可視化・QA用の資料であり、ゲーム本編の確定マップ実装データではない。
- terrain-grid-qa-2026-12-02.md は地形グリッドの一次分類に不合格と記録。川・浅瀬・岸辺・橋の接続などが未確定で、JSON/Markdownが同期済みでも画像判定の正確性は保証されない。
- forest-density-background-progress.md に記載された森林背景PNG・確認画像は /mnt/data/ の作業環境内にあるとされ、GitHubには未アップロード。現行treeにも該当背景画像は見つからない。GitHub上の完成素材として扱わない。
- 現行 maps/terrain/masters/ には平地マスターPNGとオブジェクトPNGが存在するが、これらは共通地形マスターであり、第1章の22×16地形データ完成を意味しない。

### オープニングMVの画像・実装状況
- MV01：フォルダ内に足元静止GIF、進軍GIF、Frame 01 PNGが存在。READMEは過去の4フレーム制作手順も含むが、現行フォルダに独立PNGのFrame 02〜04はない。共通シーン定義・ゲーム本編ではGIFを参照。現在の再生素材と旧制作手順を分ける。
- MV02：顔アップ専用画像、攻防フレームPNG 4枚、従来のループGIFが存在。scenes.js と本編共通再生コードが顔アップ画像・4枚のPNGを参照。終端付きシーケンスGIFは生成・保存未確認で、実機再生・Pages反映も別途確認が必要。
- MV03：Frame 1〜4のPNG、player.js、preview.html が存在し、本編共通シーン定義も4枚を登録。SCENE_PROGRESS.md 冒頭の「正式Frame 1〜4未作成」は現物と食い違う。README／進捗の記載が古い可能性があるが、画像4点が正式採用済み・実機確認済みとは断定しない。進捗記録を更新する前にユーザーの採用判断・実機確認履歴と照合する。
- MV04：4枚のPNGが存在するが、現行フォルダにはREADME以外の専用 player.js／preview.html／進捗ファイルがない。共通 scenes.js にもMV04の登録は確認できない。画像素材保管段階として分類し、再生完成とは扱わない。
- MV05〜09：現行treeでは各フォルダのREADMEが主で、画像素材・再生実装の存在は今回確認していない。未制作・未実装候補として管理する。

### 今回の分類（暫定）
| 分野 | 実体・資料 | 暫定分類 |
|---|---|---|
| ミラ戦闘デザイン | mira_battle_design_reference.PNG | デザイン参考。指定原画との同一性未確認 |
| ミラ人物表現 | personality_reference内PNG7点 | 人物参考画像 |
| ミラ戦闘／フィールド実装 | 専用フォルダはREADMEのみ | GitHub内の専用マスター未確認 |
| 第1章マップ | SVG・JSON・Markdown草案 | 設計／QA資料。ゲーム実装未確定 |
| MV01 | GIF2点＋PNG1点 | 本編参照素材あり。旧4枚手順と現物に差 |
| MV02 | PNG5点＋GIF1点 | 本編参照あり。終端シーケンス・実機確認未完 |
| MV03 | PNG4点＋player／preview | 試写・本編接続コードあり。進捗記録と実体に不一致 |
| MV04 | PNG4点 | 画像保管段階。再生実装未確認 |
| MV05〜09 | README中心 | 素材未確認・制作段階要確認 |

### 保留事項
- 参照画像 mira_battle_design_reference.PNG とチャット添付原画「ミラ戦闘時モデル(3).PNG」の同一性・バージョン関係。
- ミラのフィールド実装マスターがどこにあるか（game.js 内Base64、ルートWebP、reference PNGとの関係）。
- MV03の正式採用状態と進捗ファイルの更新要否。
- MV01の過去4フレーム制作手順と現行GIF構成の整理。
- 第1章森林背景の作業環境内ファイルをGitHubへ保存するかどうかは、原本の所在・採用状態を確認してから判断。
- いずれも現時点では画像・コード・READMEを変更していない。

### 次の作業
1. game.js 内のミラBase64画像5点と images.js 内5定数の同一性・実際の表示経路を比較し、現行フィールド表示に使われる画像の由来を特定する。
2. title-preview.html のMV01〜03接続と scenes.js の定義を照合し、資料上の進捗と本編実装の差をまとめる。
3. 世界地図・国旗・領土レイヤーのREADMEと実体を整理し、同一画像3パスの用途を確認する。
4. 原本整理は棚卸し完了後、案を提示して承認を得てから行う。


### 追加調査：ミラの埋め込み画像と images.js の照合（2026-12-04）
- `index.html` は `images.js` を `game.js` より前に読み込む。ただし読み込み順だけでは、定数が実際に使われている証拠にならない。
- `images.js` の5定数のうち、`MIRA_ATLAS_SELECTED`、`MIRA_ATLAS_RUN`、`MIRA_ATLAS_MILD`、`MIRA_ATLAS_SEVERE` の4画像は、`game.js` 内CSSに埋め込まれたBase64画像と完全一致（Base64文字列一致）。
- `game.js` 内の画像Data URIは6箇所。先頭2箇所は同一データ（各141,224文字）で、残る4箇所が上記4アトラスに対応する。フィールド用ミラ画像は現状、`game.js` のCSSへ直接埋め込まれている。
- `MIRA_HEX_SPRITE`（27,288文字）は、今回抽出した `game.js` の6つの画像Data URIとは一致しない。5定数名はいずれも `game.js`／`style.css` に現れず、GitHubコード検索でも追加の利用箇所は確認できなかった。したがって「`images.js` は読み込まれるが、定数の利用は確認できない」という分類を維持する。
- 戦闘時の状態別立ち絵は別系統で、`game.js` の `MIRA_PORTRAIT_URLS` がルート直下の `mira_portrait_healthy.webp`、`mira_portrait_mild.webp`、`mira_portrait_severe.webp` を参照する。
- 以上から、現行ゲーム表示の確認できた経路は「フィールド用Base64スプライト＝game.js内CSS」「状態別立ち絵＝ルートWebP3点」。`images.js` は重複アトラス4点と用途未確認の小型スプライト1点を保持するが、現時点で削除・統合の判断はしない。
- 画像の視覚的な内容・世代・原画との同一性までは、文字列一致だけでは確定できない。画像・コードは変更していない。


### 追加調査：MV01〜03の本編接続・再生設定照合（2026-12-04）
- `index.html` ではなくタイトルプレビュー本編 `title-preview.html` が、`audio-manager.js` → `opening-mv/scenes.js` → `opening-mv-player.js` → `opening-mv/03_archer_volley/player.js` の順に読み込む。シーン定義・共通フレーム再生・MV03専用再生が分離されている。
- MV01：本編は `valdia_march_foot_hold.gif`（500ms）→ `valdia_march_pan_test.gif` → MV02へ接続。README記録では進軍GIFは640×360・47フレーム・合計8,640ms、最終フレーム保持3,000ms、ループなし。設定の `animationToNextMs=6140` はGIF開始から6.14秒後に暗転を開始する値として使われる。
- MV01の要確認不整合：CSSの `#openingMv.fadeBlack` は900msアニメーションだが、暗転開始後に次画像を読み込むタイマーは `scenes.marching.fadeMs=350` ms。読み込みが速い場合、900ms暗転が終わる前に暗転クラスを解除する可能性がある。READMEの「0.9秒フェード」と実装の350ms待機が一致しない。
- MV01の `fadeLeadMs=500` は `title-preview.html` 内で使用箇所を確認できない。進軍GIFの500ms足元静止と混同しない。
- MV02：本編でMV01の後に顔アップ専用画像 `a_close_up_dramatic_sepia_toned_illustration_in_t.png` を左右の黒幕めくりで見せ、原画4枚へ接続。フレーム順は1→2→3→1→2→3→1→2→3→4。manifestの600ms保持・100ms切替・最終1000ms保持・180ms後のフラッシュ設定は再生関数へ渡されている。
- MV02の要確認不整合：manifestには `extraHoldAfterIndex=8`／`extraHoldMs=450` があるが、`title-preview.html` から `playFrameSequence` へ渡すoptionsにこの2項目が含まれない。共通再生関数はこの項目を参照するため、3ループ目Frame03後の450ms追加ウェイトは本編で実行されない。READMEの一部に最終04を500msとする旧記述が残る一方、現在のmanifest・本編コードは1000ms。履歴差として扱う。
- MV03：本編はMV02のフレームシーケンス終了後に `ValdiaArcherVolley.play()` を呼び、4枚を一度だけ再生してワールド説明へ進む。単独確認は `title-preview.html?test=archerVolley`。画像4点、専用 `player.js`、単独 `preview.html` がmainに存在。
- MV03の現在の演出値：Frame1 2秒静止→3.2秒で `translateY(-55%) scale(3)` へズーム→3秒保持。Frame2は同構図2秒→6秒で全景へ戻り、火の粉380個を表示して4.2秒保持。Frame3は火の粉を消して3秒。Frame4は暖色フラッシュ、1.3秒後に天幕付近から火の粉70個を上昇させる。
- MV03の要確認不整合①：`scenes.js` の `archerVolley` に素材パス・各時間・粒子数が定義されるが、`player.js` はこれを受け取らず、画像名・時間・粒子数を直接ハードコードしている。現状値は大半が一致するが、manifestが実際の制御元ではなく二重管理。
- MV03の要確認不整合②：単独 `preview.html` のFrame2火の粉には粒ごとの1〜7.4秒寿命・位置再配置があるが、本編 `player.js` の `addRain()` はCSSアニメーションを無限ループさせ、同じ寿命・再配置処理がない。Frame2の火の粉の見え方・消え方は本編と単独試写で一致しない可能性が高い。
- MV03の要確認不整合③：manifestの `frame4HoldMs=3000` に対し、playerはFrame4表示後に1,300ms待って粒子を出し、さらに2,500ms待つため、次シーンへ進むまで合計約3,800ms。Frame4のフラッシュ自体は3秒。
- これらはコード上の接続・設定差分であり、Pages公開反映やPC／iPhone実機での再生成功を保証するものではない。原画・コードは変更していない。

### 今回の暫定分類
| シーン | 本編接続 | 素材・再生 | 要確認 |
|---|---|---|---|
| MV01 | MV02へ接続 | GIF2点 | 900ms暗転と350ms切替タイマーの差、fadeLeadMs未使用 |
| MV02 | MV01後、MV03前 | 顔画像＋PNG4点 | 3ループ目後450msウェイトが本編へ渡されていない |
| MV03 | MV02後、世界説明前 | PNG4点＋player／preview | manifest二重管理、Frame2粒子寿命差、Frame4実尺差 |

### 次の作業
1. 世界地図・国旗・領土レイヤーのREADMEと実体を照合し、同一blob画像3パスの用途を分類する。
2. 棚卸しの残項目を一覧化し、完了・未確認・矛盾・ユーザー判断待ちに分ける。
3. MVの上記差分は現時点で修正しない。棚卸し完了後に修正案を提示し、承認後に実装する。


## 2026-12-04 世界地図・国旗・領土レイヤー照合

### 地図画像3パス
Git treeで以下3ファイルのblob SHAがすべて一致（b3500a9b366fb77722dd212baf39eb54d59f8144、各4,128,995 bytes）。
- continent_master.png
- maps/reference_assets/master_map.png
- maps/territory_layers/master_map.png

README上の用途はそれぞれルート直下の移行原本、参考資産フォルダの編集基準地図、領土レイヤー合成の基準地図。画像データは完全同一だが、保管パスの役割は異なる。3つを重複ファイルとして削除・統合しない。今回、バイナリ画像の視覚確認・寸法・アルファ情報の取得はできていないため、画像内容の詳細評価は未実施。

### 国旗
現行treeの国旗PNGは6枚：almeria_flag.png、valdia_flag.png、eastern_coalition_flag.png、southern_lords_flag.png、nordland_flag.png、mirdia_flag.png。

maps/reference_assets/flags/README.md は上記のうち5枚のみ列挙し、mirdia_flag.png を記載していない。world.mdにはミルディア評議国が帝国成立前の中央国家として記載されているため、旗の存在自体は設定と矛盾しないが、READMEの一覧漏れとして記録。国旗画像の視覚的な正式採用状態・紋章の一致は未確認。

### 領土レイヤー
現行treeには5か国の透明PNGレイヤー（アルメリア、ヴァルディア、東方連合、南部諸侯、ノルトラント）、国境線、基準地図、合成プレビューが存在。READMEはミルディアの領土レイヤー未制作と明記。world.mdの統一前／帝国成立初期の歴史地図は別の時代状態を扱うため、ミルディア旗があることとミルディア領土レイヤーがないことは直ちに不整合ではない。
- territory_map_preview.png は基準地図とは別blob（3,422,534 bytes）。合成済みプレビューとしてREADMEに記載されるが、画像そのものの視覚確認・各レイヤーとのピクセル一致は未確認。
- 各レイヤーの画像寸法・透明度・位置合わせはバイナリ未検査。README記載の「同じサイズ・位置」は文書上のルールであり、実データ検証済みとは扱わない。

### 参照・Workflowの現状
- maps/README.md、maps/reference_assets/README.md、maps/reference_assets/flags/README.md、maps/territory_layers/README.md、world.md を照合。
- 現行mainのWorkflow一覧にはPages公開用 .github/workflows/deploy.yml のみ。過去READMEにある composite-territory-map.yml は現行treeに存在しない。国旗合成・領土レイヤー合成の自動処理を現行mainで再実行できるとは案内しない。
- 今回の確認では、ゲーム本編コードからこれらの地図・国旗・領土レイヤー画像を参照する実装は確認していない。世界設定資料・基準資産・過去の合成資料として分類し、実行時利用は未確認とする。

### 暫定分類と保留
| 資産 | 分類 | 状態 |
|---|---|---|
| 地図3パス | 同一blobの基準地図／用途別保管 | 原本保全、統合しない |
| 国旗6枚 | 国家旗の参考・原本候補 | READMEの5枚記載と実体6枚に差。視覚確認未了 |
| 領土レイヤー5枚＋国境線 | 合成用素材 | 寸法・透明度・位置合わせ未検証 |
| territory_map_preview.png | 合成プレビュー | 画像内容・生成元との一致未検証 |
| 旧合成Workflow | 過去の作業記録 | 現行mainには存在しない |

原本・README・コードは変更していない。今後の整理は棚卸し完了後に提案し、ユーザー承認を得てから行う。
