# ミラ制作独立工程 v035 — 2026-12-16

## 基準と競合回避
mainで MIRA_FIELD_PRODUCTION_v001.md、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v032/v033/v034を確認。v041暫定デザイン、v004ズボン部分承認、v005膝当て未承認を維持。共通研究側と正式素材には触れない。

## 今回の実成果
v034の冒頭実行例が実ファイル名と不一致（`mira-field-real-rig-integration-v034.cjs` と記載、実ファイルは `mira-field-real-rig-integration-runner-v034.cjs`）であることを確認。制作専用の v035 ランナーを新設。実行例を修正し、姿勢4種について手首/骨盤の実FK支点を取り、剣/鞘の剛体距離保存に加えて支点追従をassertする。原画未検証と承認不可の状態を出力する。既存v034や骨格本体は変更なし。

## 検証状態
コードのGitHub保存済み。Node v22.16.0の存在は確認したが、この実行環境ではraw.githubusercontent.comのDNS解決に失敗し、必要なリポジトリ実ファイルをローカルへ揃えられなかったため、v035のNode通し実行は**未実施**。PASSの主張なし。JS実行時のDOMスタブ互換性も未確認。原画PNG実体・SHA照合、透過PNG、市松、外観評価は未実施。仮形状を正式素材としない。

## 次工程
v035を同一ディレクトリにある原本HTML、v032、v033とともにNode実行し、失敗時はスタブを修正。通過後、実原画が取得可能な時点で腰板・剣・鞘・下地衣服の実画素と遮蔽へ進む。無制御な全身再生成は禁止。
