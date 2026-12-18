# U4原本6ファイル直接実行 — 2026-12-18

完成主導規則・制作側v059を確認。GitHubコネクタでmainから以下の原本文字列を取得し、同一V8実行環境内で既存関数を直接評価・実行（ローカル手動復元なし、新規検査ランナーなし）。

- unified-head-frame-u1-v001.js / unified-character-mesh-u4-v008.js
- sprite-engine-bridge-v020.html / face-art-engine-v007.html
- mira-character-art-master-u2-v001.json / hair/hair_tail_length_v019.js

master.approval=test-only、formalAllowed=falseの確認後、loadSharedMeshEngines→createSharedTailTrack(mode=walk,samples=16,period=1.1)→body.pose→renderUnifiedBody を歩行位相0/0.25で実行。各320×384 RGBA 491520バイト、三角形69376、非透明画素22704/23129。これは**実コードからの実ラスタ画素**であり、原画アトラス適用済みの正式素材ではない。個別顔・髪メッシュの出力、PNGファイル生成、iPhone実機、原画一致は未検証。

PNG化は研究実行環境で2方式を試したが、最初はbtoa未提供、次は巨大配列展開のRangeErrorで停止。**PNGファイル保存成功は主張しない**。同じ方法を繰り返さず、次回は配列を逐次処理するか既存ブラウザのcanvas.toDataURLを実行する。原画承認前のため技術試験のみ。

作画側への引き渡し：既存の研究専用 u4-two-frame-live-preview.html は同じ6ソースを読み、位相0/0.25をcanvas表示し、透過PNG・市松比較の保存ボタンを備える。実行済みV8描画は上記のとおりだが、ブラウザボタンの実動作は未検証。原画の既知SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36（制作v059記録）は未照合。装備・顔・髪の座標契約の版固定と原画比較は継続課題。

参考：OpenUSD UsdSkel joint-local / skeleton-space 変換 https://openusd.org/release/api/_usd_skel__intro.html （2026-12-18参照）。正式素材・ゲーム・エディタ・保管庫・髪色は変更なし。画像生成なし。
