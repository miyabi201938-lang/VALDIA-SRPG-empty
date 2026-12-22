# 共通顔グラ保管庫（2026-12-22）

## 運用
- バトルエディタ⑥で表情PNGを人物ID＋表情に仮登録。傷・汗・汚れは別の透過PNGレイヤー欄。
- 同じブラウザ・同じオリジンの会話エディタでは、表示形式を「戦場会話（顔グラ）」に変更し、共通顔グラで人物と表情を選択して「この台詞に顔グラを適用」。任意で傷・汗・汚れ（登録済み強度）と照明を指定。
- 端末の既存 IndexedDB (valdia-battle-face-drafts-v1 / valdia-battle-face-overlays-v1) を両エディタが直接参照。移行・削除なし。人物＋表情/レイヤー種別が一致した場合だけ端末画像を優先。
- 通常のADVバストアップとは独立。会話JSONは従来形式のまま。共有の素顔はパス参照、端末画像と演出付き画像はPNGスナップショットとして会話に含む。後者は元画像更新後に再適用が必要。会話への適用は自動HP/STA判定ではなく手動。既存会話は変更しない。
- 「顔グラ・傷などの登録依頼JSONを一括出力」は選択人物の端末画像本体を含む登録依頼。正式採用は内容を確認し、承認済みのPNGのみ保存。自動公開しない。
- 戦闘セリフは別途「セリフJSON出力」で依頼。登録先は tools/battle-presentation-editor/speech-library.json。シナリオ台詞とは別管理。

## 正式保管庫
assets/character-library/index.json に人物ごとの category: face / face_overlay、character、expression（表情または wound/sweat/dirt の各強度スロット）、path（characters/ 配下のPNG）、status: ready/adopted/採用済み/正式採用 を登録。既存画像および採用済み画像を勝手に置換しない。既存の参照画像や下書きは共通顔グラ扱いにしない。人物IDは辞典のIDと一致させること。
依頼形式 valdia-common-face-registration-request v1、character、assets[] (character, category, expression, name, data: PNG data URL)。登録前に画像形式と人物・表情/レイヤーの重複を検査し、差し替えは個別確認。端末の解除は共有画像を変更しない。

## 検証と残作業
既存バトル15テストおよび共通顔グラ索引/戦場会話再生テストを通過。ローカルChromium実体がない環境のためスマホ実機UI未検証。ステータス画面への接続およびゲーム本編の戦闘中レイヤー自動制御は別工程。画像本体・セリフの正式登録は今回行っていない。
