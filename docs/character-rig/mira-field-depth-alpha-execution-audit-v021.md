# ミラ制作 v021 — v020 原本一致 Node 実行監査
2026-12-16 00:30 JST

- 対象: [mira-field-depth-alpha-composite-v020.js](mira-field-depth-alpha-composite-v020.js)
- GitHub mainの対象blob SHA: `a01ae29cbe5471d2c86091e048833faa80de0622`。
- GitHubから取得した本文をローカルJSへ保存し、`git hash-object` で **同じblob SHA** を確認。前回の転記一致未確認とは異なり、このファイルはバイト一致を確認済み。
- Node v22.16.0で `node mira-field-depth-alpha-composite-v020.js` を実行。出力: `{"version":"v020","checks":7,"result":"PASS","source":"synthetic RGBA only","artApproved":false}`。
- 検査対象は人工RGBA: 空入力、不透明な胴/剣の前後、半透明髪と背面色、単独半透明、透明、同深度衝突拒否。**実原画画素、剣・鞘の実深度、腰装甲FK、透過PNG、縮小外観の合格ではない**。
- 制作記録・意匠固定・静止承認ゲート・統合計画を再取得。v041暫定デザイン、v004ズボン部分承認、v005膝板未承認を維持。原画PNG本体とSHA256未照合。正式素材・ゲーム・保管庫・並行研究は無変更。
- 次工程: v014実FK監査をGitHub原本一致で実行し、v016の静的HTMLを生成・表示検査。実原画照合後に下地衣服/隠面と剣鞘の実画素へ接続。検証用コードの追加だけを繰り返さない。
