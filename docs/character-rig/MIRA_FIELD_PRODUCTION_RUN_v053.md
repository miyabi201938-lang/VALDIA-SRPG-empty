# ミラ フィールド制作 v053 — 剣・鞘アンカーの原本実行確認
2026-12-17 09:32 JST / main / production-only

## 参照・基準
main の MIRA_FIELD_PRODUCTION_v001.md 末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v052記録、v040、v032、v037をGitHubコネクタから取得。v041暫定デザイン（1025×1535、SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36）、v004ズボン部分承認、v005膝当て未承認を維持。

## 実行した一工程
GitHub mainから取得した **v032原本** (Git blob 4b3d7fe2606facc56c2882a4df90873c8ef20f70) と **v037原本** (bfe6a91d6cbb6c9458d27b6bbdf697126bafa159) をJavaScript V8で評価。CommonJS requireは依存v032へ限定した試験用注入とし、製品ソースを変更せずにconnectArtworkを呼んだ。角度0、π/4、π/2、πの4ケースで、剣は手、鞘は骨盤の異なる人工ソケットを使用。各姿勢で局所アンカーがソケットのpivot+deltaへ追従し、各部品の始点-終点距離50仮単位が剛体保持されること、artApproved=false/sourcePixelsVerified=falseを確認。計20条件PASS。

## 判定
**PASS（限定）：** v032/v037実コードの剛体アンカー変換・承認フラグ、人工ソケット4角度。
**未検証：** Node原本実行、v040実fieldPose4姿勢、実手首/握り位置、実原画v041 PNGのバイト・SHA照合、衣服/装甲の実画素、隠面、実透過PNG、市松、縮小比較、スマホ表示、外観承認。人工ソケットを実骨格と呼ばない。今回新しい画像・正式素材・アニメーションは作らない。

## 次工程
v040の実FKランナーをNodeで通し、実fieldPoseの手首/骨盤ソケットをv037へ接続する。原画v041の実PNGとSHAが取得できればv052作業台で衣服・腰装甲を実画素分離し、隠面を局所補完して透過PNG・市松・128px比較を提出。原画未取得なら代替生成はしない。既存ゲーム、原画、正式素材、保管庫、三系統並行研究は変更しない。
