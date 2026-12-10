# 制作環境統合版（2026-12-10）
ユーザー了承に基づく tools/ の正式配置、PC/iPhone実機確認待ち。旧版・workbench候補・端末保存キー・ゲーム本体を保全。総合メニューは tools/index.html のみ。

## 現行の更新先
- 人物制作：character-build-v2/、character-encyclopedia/、character-graphics-compare/。共通カタログ class-equipment/catalog.json、character-skills/catalog.json。育成の共有設定の更新先は character-build-v2/design-library.json と shared-index.json。旧workbench版を正本にしない。
- 世界年表 world-timeline/index.html、人物辞典 character-encyclopedia/profiles.json は原本と一緒に更新。異なる設定をユーザーが述べた時は変更前に確認、了承までは上書き禁止。仮案と確定を区別、変更履歴を保持。
- 戦闘制作：battle-media/、battle-editor-v04/、battle-media/composition.html。既存 battle-presentation-editor/ と character-graphics-editor/ の共通エンジン・モーションモジュールを参照し、画像/素材索引を増やさない。ゲーム本体接続は別工程。旧版もメニューに残す。
- 既存の保存キーを維持。新版・旧版の同時編集は避け、必要に応じてJSONをバックアップ。実機での再読込、共有参照、JSON入出力、実PNG/SEの確認は未実施。ゲーム本体接続と地形効果の統合は別工程。既存の道路・河川のworkbench入口は現状維持。

## 確認手順
総合開発メニューの各カードを開き、辞典と年表の相互リンク、育成カタログと共有設定取得、画像庫の既存素材、戦闘演出の仮再生と簡易合成を確認。既存データを上書きする取込は不要。保存テストはバックアップ後に行う。未確認項目を完成扱いにしない。
