# ミラ三系統統合：実FKランナーの実行前監査（2026-12-20 JST）

状態：**コード監査のみ。実FK4姿勢・実メッシュ・透過PNGの実行成功を主張しない。** 正式素材・原画・共通エンジン・ゲーム本体は未変更。

## 参照と検証
- main の START_HERE.md、DEVELOPMENT_STATUS.md、MIRA_FIELD_PRODUCTION_RUN_v059.md、mira-field-root-neutral-real-fk-v059.cjs、mira-field-root-neutral-sockets-v058.cjs、承認済み2原画のSHA記録 MIRA_DUAL_APPROVED_REFERENCE_VERIFICATION_20261219.md を取得し、実装を確認。
- v059 は既存 field rig HTML の inline script を切り出して VM 実行し、stand / ready / walk / run の fieldPose・fieldProject・N を v058 captureNeutral に渡す。期待Git blob SHA固定で入力変更時停止する設計。
- v058 は pelvis の世界並進を差し引いてから透視投影し、wrist.R の差分を計測。鞘の delta=[0,0] は実描画結果ではなく固定値。握り位置・手指・装甲・髪メッシュの追従、隠面、原画画素はこのランナーでは検査しない。
- したがって **v059がPASSしてもU4の実メッシュ0フレーム問題は解消したことにならない**。次は既存ランナーを動かしたうえで、別の既存実描画経路で1姿勢の実メッシュ・PNGを確認する必要がある。
- この作業環境のコンテナから github.com への git clone は DNS 解決不可で失敗。GitHubコネクタによるテキスト取得は成功したが、大型HTMLを同じNode実行環境に展開できず、v059の実行は未実施。失敗をランナーの不具合とは断定しない。

## 承認済み原画の取り扱い
- 戦闘全身・装備・骨格：mira_static_v041(6).png / SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36。
- 顔・髪・ADV正面：mira_front_bust_short_ponytail(20261219-083105).png / SHA256 62c243cef8ef10a7d8acd3b1011554103f9ad78a128b851f734d2fcdaa0fcc7f。
- この回では原本バイトを再取得していない。前回実測記録を引き継ぎ、**今回再照合済みとは扱わない**。画像生成AIによる再描画、原画上書き、正式素材登録なし。

## 次の最短工程
1. v059の既存3ファイルを同一Node実行環境へ取得し、固定blob SHA照合のうえ4姿勢のJSONを実測。
2. 実メッシュの既存描画経路で**静止1姿勢**のRGBA PNGを実出力。髪・顔・装甲の追従と遮蔽を確認し、同一PNGの市松確認画像を作成。
3. 実測値・画像・失敗条件のみ記録。採用判断まで正式共有庫には登録しない。他担当と共通ファイルを競合更新しない。
