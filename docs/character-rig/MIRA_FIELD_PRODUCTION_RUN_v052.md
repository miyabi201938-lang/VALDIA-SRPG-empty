# ミラ フィールド制作 v052 — スマホ画面内の原画・分離結果比較
2026-12-17 08:32 JST / main / production-only

## 参照
main の MIRA_FIELD_PRODUCTION_v001.md 末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v051作業台をGitHubコネクタから確認。v051 Git blob SHA `2a599ececdbb23e9ae1cb547fd039f1242eb7e02`。v041暫定デザイン、v004ズボン部分承認、v005膝当て未承認は維持。

## 制作
[mira-field-source-mask-workbench-v052.html](mira-field-source-mask-workbench-v052.html) をv051から独立新規保存。原画SHA-256確認、マスク編集、PNG・JSON出力を維持し、衣服・腰装甲の出力時に元原画と合成結果を画面内の2列・128px縮小で比較できるパネルを追加。元画素を再生成せず、出力と同じマスクを使う。新しい原画/正式素材/エンジン/ゲーム/保管庫は変更しない。

## 実証と制限
GitHub mainへのコード保存完了。実原画v041のPNGバイトとSHA256の実照合、ブラウザ・スマホ実機描画、実マスク作成、隠面の実作画、透過PNGの実出力、外観承認は**未完了**。縮小比較は確認機能の実装であり、比較画像の制作完了ではない。ローカル raw.githubusercontent.com はDNS解決失敗のためNode原本実行は今回未実施。v040実骨格4姿勢とv045のNode実行も残る。

## 次工程
実原画v041（mira_static_v041.png, 1025×1535, SHA256 `790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36`）を照合できれば、衣服・腰装甲の実画素マスク作成、隠面補完、透過PNG/市松/縮小比較を実施。原画がない間は新規UI量産を止め、v040実FK4姿勢の原本実行を優先。ユーザー承認は未取得、正式登録禁止。
