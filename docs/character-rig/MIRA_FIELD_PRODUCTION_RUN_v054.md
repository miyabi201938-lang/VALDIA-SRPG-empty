# ミラ フィールド制作 v054 — 実fieldPose 4姿勢の剣・鞘接続実行監査
2026-12-17 / main / production-only

## 原本と前提
mainの MIRA_FIELD_PRODUCTION_v001.md 末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v053記録と実装を取得。v041暫定デザイン（期待SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36）、v004ズボン部分承認、v005膝当て未承認を維持。v041 PNG本体は未取得。

実行に使用したGit blob SHA:
- mira-field-rig-v001.html: c1a6ebfc747e43f76d28bf3547cc3d54624a7129
- mira-field-real-fk-socket-bridge-v033.js: 1bc8f0595020f89f17c149ebd839be07944cccd3
- mira-field-pose-socket-bridge-v032.js: 4b3d7fe2606facc56c2882a4df90873c8ef20f70
- mira-field-artwork-local-anchor-v037.cjs: bfe6a91d6cbb6c9458d27b6bbdf697126bafa159

## 実行した一工程
GitHubコネクタから取得した原本をJavaScript V8で評価。v040と同じ既知UI境界でfield rigのFK/モデル部だけを実行し、実fieldPose・fieldProject・Nをv033.captureに渡してv037.connectArtworkまで通した。CommonJSモジュールは試験環境で限定注入。人工の部品ローカル座標（剣 [12,18]→[12,68]、鞘 [9,11]→[9,61]）を使用し、各姿勢で接続アンカー追従誤差1e-7未満と全長50仮単位の剛体保持を検査。

| 姿勢 | t | 手首proxyのdelta(x,y) | 骨盤delta(x,y) | 剣/鞘アンカー・剛体 |
|---|---:|---|---|---|
| stand | 0 | (0,0) | (0,0) | PASS/PASS |
| ready | 0.5 | (-15.8590,25.1047) | (-7.7353,21.7919) | PASS/PASS |
| walk | 0.25 | (144.0680,7.1980) | (195.3497,-0.0903) | PASS/PASS |
| run | 0.625 | (1117.1269,-66.5539) | (970.1827,14.5613) | PASS/PASS |

**限定PASS：** 実fieldPose 4姿勢からのソケット抽出→人工ローカル部品の剛体接続。8部品×条件（追従・長さ）を確認。**Node v040原本のCLI実行ではない**（raw GitHubへのDNS解決が失敗したためV8直接評価に変更）。実骨格由来の大きなwalk/run変位は観測値であり、自然な外観や正しい投影範囲を保証しない。実画素、原画SHA照合、実握り点、隠面、市松、128px縮小、スマホ表示、外観承認は未完。正式アニメーション・正式素材への登録不可。

## 次工程
新しい検査ゲートを増やさず、walk/runの大きな投影変位を固定カメラの静的比較で視覚確認し、原画実PNGが得られた場合はv052作業台で衣服/腰装甲を実画素分離する。実PNG取得まで代替原画は生成しない。原画・正式素材・ゲーム・保管庫・並行研究は変更なし。
