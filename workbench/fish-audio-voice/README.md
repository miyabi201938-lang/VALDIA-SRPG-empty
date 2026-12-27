# Fish Audio無料TTS試作（2026-12-27）
作業中／未採用／公開機能から未接続。正式の戦闘・ADV・共有保管庫は変更しない。

- 対象は自分で作成した声、または利用許可を得たボイス。人物別のモデルIDは未決定。
- `s3-pro-free` 固定、公式の試作・開発用無料モデル。有料モデルへの切替・再試行なし。APIキーはSecretsの `FISH_API_KEY` のみ。
- API支出上限はユーザー操作で最小0.01 USD・リセットなしを案内したが、実際の設定や自動チャージ・支払方法は未確認。無料モデル固定は料金変更や外部サービスの仕様変更に対する絶対保証ではない。
- Actionsの手動実行限定。push/定期/ゲーム実行からは発火しない。main以外は実行しない。1回1件（300文字まで）、無料枠エラー402/429等で停止。APIキーは出力・ログに書かない。成果は3日間のActions artifact（MP3＋manifest）に置き、正式保管庫へは未登録。公開リポジトリで非公開情報を入力しない。
- 使い方：Actions → Fish Audio 無料音声試作 → Run workflow → main → voice_id（32桁のモデルID）・text（公開可能なセリフ）・確認チェック → Run workflow → 成功したrunの Artifacts から valdia-voice-preview を取得。候補を試聴し承認後の登録は別工程。
- 既存セリフ原本：`tools/battle-presentation-editor/speech-library.json`（例：ミラ followup「そこだ。逃がさない。」）。HP/STA/表情条件は保持し、次工程で既存条件付きセリフと音声IDを紐付ける。ADVとマップイベントへの共有も別工程。
- 公式資料：https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits / https://docs.fish.audio/features/text-to-speech
- 無料モデルは試作用。ゲームへの正式採用・公開・再配布の可否はFish Audioの利用規約および個別声の権利確認後。公開前に利用者の承認を得る。
- 検証：ローカルモック5テスト（モデル固定・成果形式・402/429で停止・入力制限・非音声拒否・リダイレクト拒否）。実API、実際の音声品質、iPhone、Actions実行は未確認。
- 次の作業：ユーザーがミラ用ボイスを選択し、モデルIDを得て1件だけ無料試聴。承認前の音声は正式素材にしない。既存音声管理・保存形式は変更しない。
