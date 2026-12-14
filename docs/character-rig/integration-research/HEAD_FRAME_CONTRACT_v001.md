# 三系統共通頭蓋FK契約 v001 — 2026-12-14
研究専用。統合計画 U1〜U4 と髪v027を確認し、顔・髪・骨格の共通頭蓋基準座標に対する最小の実行可能契約を独立実装した。実レンダラーは未接続。頭蓋(skull)を顔/髪アンカーの唯一の親とし、頸椎(cervical.C7)は別親として許すが頭部アンカーには拒否する。直交・右手系・非有限値・スケール混入を拒否し、頭蓋ローカル⇄世界座標変換を提供する。骨格FKの実ノード名は髪研究v027の読み取り記録による。仮の座標・軸であり人体実測ではない。
実行: `cd docs/character-rig/integration-research && node test_head_frame_contract_v001.js`。同内容のローカルNodeテストは7/7 PASS（合成データ）。GitHub保存版の再取得実行は未実施。顔/髪の実形状接続、実FK、動的干渉、原画目視は未合格。正式素材/色/ゲーム/エディタ/保管庫は変更しない。ミラのダークブラウン維持。
参照: [Disney Animation Hair Pipeline](https://media.disneyanimation.com/uploads/production/publication_asset/121/asset/hairPipeline.pdf)（毛束ガイドの設計背景）、[NCBI Scalp Anatomy](https://www.ncbi.nlm.nih.gov/books/NBK551565/)（頭皮解剖背景）、[Toon Boom follow-through](https://learn.toonboom.com/modules/animation-principles/topic/follow-through-principle)（二次運動）。これらは仮数値の根拠ではない。
次工程: 実U4レンダラーのskull FKと顔/髪アンカーを読み取り専用で取り出し、本契約に通して同一フレームの位置一致を検査する。
