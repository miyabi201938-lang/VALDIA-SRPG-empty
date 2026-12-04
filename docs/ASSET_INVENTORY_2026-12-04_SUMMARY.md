# 資産・開発分野の棚卸し総まとめ（2026-12-04）

対象：miyabi201938-lang/VALDIA-SRPG-empty / main  
最新Git tree：242 entries（blob 187、tree 55、truncated=false）。旧ASSET_INVENTORY初回記録の240は更新前の値。

## 1. 結論

GitHub上の資料・コード・資産配置について、主要分野の静的な所在確認と文書／コード参照照合を実施した。通常開発へ戻るための入口・台帳・管理手順は整備済み。素材の採用確定、全バイナリの目視検査、PC／iPhone実機テスト、ゲーム本編での全素材表示確認は未完了であり、これらを「棚卸し済み」「完成」と混同しない。

原本の削除・移動・改名・上書きは今回行っていない。公開用mira-srpg-publicも変更していない。

## 2. 分野別の確認結果

| 分野 | 確認済み | 未完了・注意 |
|---|---|---|
| 開発管理・入口 | START_HERE、DEVELOPMENT_STATUS、PROJECT_INDEX、PROJECT_REGISTRY、WORKSPACE_RULES、DEVELOPMENT_MANAGEMENTの役割を整理。通常時はSTART_HERE＋STATUSの軽量読込。 | ユーザーによる管理方式の最終確認・承認は未実施。分野別のPC／スマホ実機手順は未完。 |
| リポジトリ保全 | 現行作業先はVALDIA-SRPG-empty/main。baseline/test・旧リポジトリ・公開版は保全扱い。 | mira-srpg-publicの現在状態は台帳上「一覧未確認」。明示許可なしに触らない。 |
| README・リンク | 84件のMarkdownを確認し、抽出した41件の相対リンクはtree上で解決。 | 裸URLの到達性、実行時パス、動的に組み立てる参照、リンク先の内容正確性は別検証。 |
| ゲーム本体 | index.html、game.js、style.css、images.js、audio-manager.jsの主要接続・音源参照を確認。 | 全機能の実プレイ・画面表示・端末別動作は未検証。 |
| Hex Map Editor | README・実装のMVP機能、IndexedDB、JSON export/import、共通library読み込みを確認。 | PC／iPhone Safari実機テスト、公開Pages確認、ブラウザ間同期、GitHub直接保存、ゲーム向け出力は未確認／未実装。 |
| 地形マスター | 正規仕様は560×440px、RGB・全画素不透明、四隅も地面、clip-pathと輪郭線は別レイヤー。 | 個別PNG全点検、5×5線なし／ありQA、接続・白縁・反復確認、実画面QAは未完。library.jsonは約7.5MBで通常時は開かない。 |
| ステージ1 | 22×16・352セルの草案、map/settings/配置/footprint/QA資料の所在を確認。 | terrain-grid QAは地形分類・河川連続性・橋接続で不合格。背景全セル再判定と属性確定が必要。ゲーム本編の確定ステージではない。 |
| キャラクター | キャラクター別README、ミラのデザイン・人物表現参考、フィールド／戦闘資料、実装側画像参照を照合。 | 専用battle/fieldフォルダの完成原画・スプライトは未確認。原画の同一性・採用世代・透過状態・アニメ完成は未確定。 |
| MV01 | GIF等の本編参照素材と再生接続を確認。 | 900ms暗転と350ms次画像切替の差、fadeLeadMs未使用。実機・公開ページ再生は未確認。 |
| MV02 | 顔アップ＋4枚フレームの本編接続、ループ順を確認。 | manifestの追加450msウェイトが本編呼出しへ渡されていない。旧READMEの保持時間記述に差。 |
| MV03 | 4枚PNG、専用player、preview、本編接続を確認。 | manifestとplayerの二重管理、単独previewと本編の火の粉寿命処理差、Frame4実尺差。 |
| MV04 | 画像PNG4枚の存在を確認。 | 専用player／preview／共通シーン登録を確認できず。画像保管段階。 |
| MV05〜09 | 各READMEの存在を確認。 | 実画像・再生実装は今回確認できず。未制作と断定せず、現行treeで素材未確認とする。 |
| 音楽・SE | game.jsとtitle-previewの音源参照、pencil SE、同一blobのルート/music音源4組を照合。 | ルート側はコード参照があるため削除不可。music側の重複4点は参照・採用状況を見て整理判断。音質・再生実機は未検証。 |
| 世界地図・国旗・領土 | 地図3パスが同一blob。国旗6枚、領土5国分＋国境線、プレビュー画像の存在を確認。 | 国旗READMEは5枚しか記載せずmirdia_flagが漏れ。画像の視覚確認、寸法・透過・位置合わせ未検査。旧合成workflowは現行mainにない。 |
| archive・backups | フォルダの存在と保全対象であることを確認。 | 内容の完全な由来・保持範囲の個別確認は未完。中身を見ずに統合・削除しない。 |

## 3. 重要な確定仕様

- 現行地形マスター：560×440px、RGB、全画素不透明。ヘックス形状はゲーム／エディタ側でclip-path。輪郭線は独立レイヤー。オブジェクト画像は透過PNGで別管理。
- エディタの配置：画像枠560×440、横ピッチ420、縦ピッチ440、奇数列220px下。
- 第1章22×16はそのステージの案であり、全ステージ共通サイズではない。
- エディタのIndexedDBはブラウザ内ローカル。PC／スマホは公開マスターをそれぞれ読み込めるが、編集データは自動同期しない。マスター一覧JSONで移行する。
- 本編とtitle-previewではストーリーBGMが異なる。game.jsは「興亡のレクイエム」、title-previewは「Storm Before the Battle」。
- 旧RGBA透過タイル指示、旧ブランチ指定、旧territory-map workflow等は履歴。現行手順として使わない。

## 4. 文書・実体の不一致／判断待ち

1. 国旗READMEにmirdia_flag.pngが未記載。
2. MV01〜03のREADME／manifest／player間に再生時間・ウェイト・粒子挙動の差。
3. ミラbattle/field専用フォルダの記載と、実装側に存在するWebP／Base64画像の対応関係が未確定。
4. images.jsのアトラス4点はgame.js内Base64と同一だが、別定数MIRA_HEX_SPRITEの用途が不明。統合・削除しない。
5. ルートとmusic配下に同一blobの音源4組。ルート参照は確認済み、music側を含む整理は保留。
6. 地図基準画像3パスは同一blobだが用途別パス。重複削除対象としない。
7. territory_map_preview.pngと各レイヤーの実画素整合、寸法、透過、位置合わせは未検証。
8. 旧workflowの説明が履歴に残る。現行mainにはPages deploy workflowのみ。
9. DEVELOPMENT_PROGRESS等の巨大履歴、library.json、画像・音源の全点検は必要な対象に絞って実施する。

## 5. 棚卸し後の優先作業（ユーザー了承済みの方向）

通常制作に戻る最初の対象はHex Map Editor。いきなり機能追加せず、現在のmainのindex.htmlとREADME、地形マスター定義を対象範囲だけ確認し、MVP実装の現状と未完了項目を整理してから実機確認へ進む。

1. エディタ実装とREADMEの差分を確認し、現行MVPの完成条件を固定。
2. PCとiPhone Safariで起動・タッチ・ズーム／パン・配置・Undo/Redo・保存／読込・JSON export/importを確認。
3. 共通master libraryの読み込みとローカルIndexedDBの挙動を確認。端末間同期とGitHub直接保存を混同しない。
4. 平地マスターから登録し、単独・2枚接続・5×5の輪郭線なし／ありQAを行う。
5. その後、地形属性、オブジェクト、ゲーム本体向け出力を段階的に検討。

## 6. 保全・作業ルール

- 作業先はVALDIA-SRPG-empty/main。
- mira-srpg-public、旧repo、baseline/testは明示許可なしに変更しない。
- 原本の削除・移動・改名・上書きは、参照関係を確認しユーザー承認を得るまで行わない。
- 大容量ファイルは必要な項目だけ読む。
- 変更した文書・コードはGitHubへ保存後、同じパスを再取得して確認する。
- 未実施の実機・画像・再生テストを完了扱いにしない。

詳細な照合根拠は docs/ASSET_REFERENCE_AUDIT_2026-12-04.md、入口は START_HERE.md、短い現状は DEVELOPMENT_STATUS.md。
