# 戦闘演出エディタ v0.4 採用候補
作業中／未採用／公開機能から未接続。既存 tools/battle-presentation-editor v0.3 の原本と正式ゲームを保全。
- index.html は v0.3 の全既存操作・手動素材・モーション・タイムライン・JSON v1 を維持。engine.js、weapon-motion.js、motion-integration.js、motion-assets.js は正式ツールと同一ファイルを参照。素材選択はゲーム接続試作と同じ workbench/battle-media/composer.js を利用し、別エンジンを増やさない。
- 共通戦闘素材・自動合成パネルに索引取得、ON/OFF、選択された背景ID・SE/エフェクトと発生時刻を表示。地形/昼夜・武器・戦闘結果に応じた自動選択、手動背景・SE優先、再生/停止/シーク/スキップ対応。共有索引は非同期読込、欠損は仮表示。シーンJSONには自動選択された素材一覧を保存しない。
- 上部から戦闘素材管理・キャラクター工房・簡易自動合成・実ゲーム確認へ移動可能。素材登録後は索引更新で反映。試作用仮保存キーは valdia-battle-presentation-qa-draft-v04。既存保存は変更しない。
- editor.test.js：55 DOM模擬項目PASS（既存43＋追加12）。実PNG/SE、ブラウザ描画・公開反映は未確認。正式素材索引は空。正式採用時に共通composer/catalogを正式パスへ配置し、既存エディタ・ゲーム・ホームの参照を統一する。workbenchから正式公開画面への直接参照は作らない。
