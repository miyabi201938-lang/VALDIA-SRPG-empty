# 髪研究 — 第1工程：頭皮根元と連続毛束の軽量データ v001
2026-12-13。統合側の制作エンジンとは独立。正式素材ではない。

## 根拠と仮定
- Walt Disney Animation Studios, *Disney's Hair Pipeline: Crafting Hair Styles From Design to Motion* (2014): https://media.disneyanimation.com/uploads/production/publication_asset/121/asset/hairPipeline.pdf
  - 少数のガイド曲線とシミュレーション曲線から多くの描画毛髪を生成する設計、頭皮を覆うこと・根元の交差回避・滑らかな流れを参考にした。
- McAdams et al., *Detail Preserving Continuum Simulation of Straight Hair* (2009): https://media.disneyanimation.com/uploads/production/publication_asset/30/asset/detailPreservingContiniumHair.pdf
  - 毛束単位の近似による計算量削減を参考にした。
- **実測ではない**：球状頭皮、4リング×12根元=48ガイド、長さ0.5、各4区間、つむじ周辺の方位成分、下方への曲率、頭皮半径1、頭皮の被覆角0〜0.48π。いずれも仮の規格化座標。人体頭蓋や実際の生え際・毛包分布を示さない。
- root は頭部ローカル座標、direction は頭皮接平面上の単位方向。毛束の根元から先端は同じ配列の連続点として表す。skull 親ノードへの変換・髪色はレンダラー側で扱い、ここでは変更しない。

## 実装と検証
- `hair_root_v001.js`：決定的な頭皮根元生成、ガイド毛束生成、有限値と連続点の検査。
- `test.js`：Node.jsで `node test.js`。実行済み：48本、計240点、全座標有限、隣接点距離>0、根元と曲線始点一致。頭皮半径最大誤差2.22e-16、接線と頭皮法線の内積絶対値最大1.32e-16（倍精度丸め誤差）。
- これは**数値・データ構造検査のみ**。頭皮全体の被覆、毛根密度、頭皮の実形状、自然な生え際、つむじ方向、ポニーテールの結び目、重力・慣性・衝突・視覚評価は未検証。完成ではない。

## 次工程
既存 `master-wholebody-chain-v001.json` の `skull` ノードへの変換アダプタと頭皮マスクを追加し、根元を頭に固定したまま頭部回転させる。正式画像・ゲーム・エディタ・統合側ログは変更しない。
