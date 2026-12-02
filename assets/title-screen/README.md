# タイトル画面素材

タイトル画面のマスター素材を保管するフォルダです。背景・ロゴ・メニューは個別ファイルとして管理し、合成済みプレビューは確認用です。

## ファイル配置

- `Valdia_Title_Background_Master.png` — 背景（文字・メニューなし）
- `Valdia_Title_Logo_Master.png` — 透過タイトルロゴ
- `Valdia_Menu_NEW_GAME_Master.png` — 透過NEW GAMEボタン
- `Valdia_Menu_LOAD_GAME_Master.png` — 透過LOAD GAMEボタン
- `Valdia_Menu_OPTIONS_Master.png` — 透過OPTIONSボタン
- `Valdia_Title_Menu_Preview.jpg` — 合成確認用プレビュー（マスター素材ではない）

## 運用ルール

- マスター素材は原本として保持し、ゲーム組み込み時に縮小・位置調整する。
- 背景と透過素材は分離したまま管理する。
- プレビュー画像は確認用。ゲームで使う個別素材の代わりにしない。
- 本番リポジトリ `mira-srpg-public` には変更を加えず、テストリポジトリで作業する。
