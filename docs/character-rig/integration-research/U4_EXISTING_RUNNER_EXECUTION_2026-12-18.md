# 2026-12-18 既存v066ランナー直接実行（研究専用）

最新の CHARACTER_COMPLETION_WORKFLOW.md の2026-12-18完成主導規則と、統合計画、制作記録を確認。追加ランナーは作らず、mainから取得した既存の v063/v064/v066 コードを独立したNode.js v22.16.0作業ディレクトリに復元し、`node u4_affine_multiprobe_gate_v066.cjs` を実行。

標準出力（実行結果）:
```json
{"syntheticCasesPassed":5,"realU4Frames":0,"actualSkullFKVerified":false,"faceHairMeshesCaptured":0,"practicalPass":false}
```

取得元Git blob SHA: v063 `291f3ba27826c5a080d02d6378e860335beaae5a`; v064 `dfddf1a92dacadbe5624f29d1a55e861289152c9`; v066 `d67ad5c75fccee5eaea1661b98264de9b69b4c43`。ローカルでは各ファイルの主要ロジックを手動復元して実行したため、**GitHub原本とのバイト一致は未検証**。GitHubへの直接ネットワークアクセスはDNSエラー。5件は人工データであり、実U4の実行、実FK、顔・髪メッシュ、動作画像の合格を示さない。

次の最短工程: GitHubコネクタでU4描画本体と実FK入口の原本を取得し、既存描画関数の実メッシュを2時刻で研究隔離環境に取り出してレンダリングする。追加検査ゲートは不要。制作担当への引き渡し: v066人工5件のNode実行結果のみ、実画素・実FKアダプタの採用は不可。正式素材・ゲーム・エディタ・保管庫・承認済みダークブラウン髪色は変更なし。画像生成なし。

参照: OpenUSD UsdSkel公式のjoint-local/skeleton-space/skin変換定義 https://openusd.org/release/api/_usd_skel__intro.html （2026-12-18参照）。本試験の許容誤差は仮設定で人体実測ではない。
