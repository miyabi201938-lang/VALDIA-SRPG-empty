# キャラクターグラフィックエディタ追加記録（2026-12-04）

## 方針
キャラクタービルドエディタと画像制作・管理機能は独立させ、共通キャラクターIDで連携する。
- ビルド側：プロフィール、能力値、クラス、スキル、装備
- グラフィック側：顔・立ち絵、戦闘スプライト、フィールド用ミニキャラ、アニメーション、参考画像
- 画像マスターは上書き禁止。派生素材は別ファイルとして保存する。

## 既存構成の確認
- ビルドエディタ：`tools/character-build-editor/`
- 画像素材：`characters/<character-id>/battle/` と `field/`
- 初期ID：mira / gareth / gina / lucas / felix
- ミラのデザイン基準・参考資料は `characters/mira/` 以下に存在する。

## 追加したMVP
- `tools/character-graphics-editor/index.html`
- 公開予定URL： https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/character-graphics-editor/
- 画像登録、プレビュー、カテゴリ分類、メモ、一覧、削除
- IndexedDBで端末内画像保存
- メタデータJSON書き出し
- PC／スマホ向けレスポンシブUI

## 制限・未確認
- 画像本体はブラウザ内IndexedDBに保存され、GitHubには自動アップロードされない。
- JSONはメタデータのみで、画像バイナリは含まない。
- PCとiPhone間の共有、マニフェスト読み込み、GitHub画像ライブラリ連携、ビルドエディタ連携、ゲーム本体連携は未実装。
- iPhone Safari／PCの実機確認は未実施。

## 次の作業
1. 公開後にiPhoneとPCで画像登録・再表示を確認。
2. マニフェストの読み込み・GitHubパス編集を追加。
3. 共通画像ライブラリと接続。
4. ビルドエディタに画像参照を表示。
5. ゲーム本体向け画像参照形式を確定。
