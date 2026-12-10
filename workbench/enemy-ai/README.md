# 敵AIエンジン v0.1
作業中／未採用／公開機能から未接続。設計・数値は試作。正式 game.js、既存地形エンジン、セーブ、ステージ設定は変更しない。
設計・工程: ../../docs/ENEMY_AI_PLAN.md

## 契約
engine.js は CommonJS または ValdiaEnemyAI。8 presets: wait, assault, guard, cautious, cooperate, support, retreat, commander。
alertState(mode) / advanceAlert(state,event): immediate, sight, firstAttack。第1章では firstAttack とし、味方が敵への有効な攻撃を開始した時点で（命中不問）全敵に共通の alerted 状態を反映する。移動・索敵だけで発火しない。敵ターン自体の抑止はホストで行う。
plan(input) は純粋な候補評価。actor と units の各要素は id/side/cell/hp/maxHp、actor に move/moved/acted/waited 等。cell は "c,r"。visibleIds はホスト側が発見済みで利用可能とした敵対ユニットID。入力に隠れた敵がいても攻撃/接近対象には含めない。実際の占有セルは違法な移動防止にのみ参照。行動者の陣営以外を敵対とみなすため、ホストは中立・非戦闘ユニットをこの入力の戦闘対象から除き、占有は地形側で扱う。
reachable は共通地形エンジンの {distance:Map,previous:Map}。移動力上限、起点、占有、経路循環/コスト増加を確認。地形進入・ZOC・移動種別、隣接性は共通移動探索側。distance(a,b) は実盤面の距離、routeDistance(a,b,actor) は必要に応じた経路接近用の距離（対象セルが占有なら隣接/攻撃可能地点に向かう評価を供給）。旧odd-q/新odd-r混同禁止。canAttack(placed,target) は実射程/装備/移動後制約を含む、forecast(placed,target) は {damage,hitChance:0..1,counterExpected}、danger(cell,actor,visibleHostiles) は予想被害。terrain(cell,actor) は defenseBonus/avoidBonus。supportOptions(placed,allies) は実行可能な {abilityId,targetId,utility:0..1} のみ供給。
profile, training(0..1), morale(0..1), anchor, guardRadius, fallback, objective を任務で指定。初期値は仮。撤退は盤面内後退で、離脱や降伏ではない。指揮官型は目標/周囲の味方を重視する個体評価であり、部隊命令発行は未実装。
出力 {actorId,moveTo,path,moveCost,action:"wait"|"attack"|"support",targetId,abilityId,score,reason}。wait でも移動を伴う場合あり。ホストで最新盤面・合法性を再検証して移動と行動を実行、既存反応UI/戦闘計算/finishCombat/勝敗を一度だけ呼ぶ。行動ごとに再計画。エンジンはHP/位置/乱数/保存を変更しない。
stage-01-profile.json は第1章の初撃まで敵停止を反映した仮の設定。人数、配置、能力、練度・士気の値を正本に採用したわけではない。

## 確認
同一関数をJS実行環境で32項目実行PASS。保存したテストは Node.js で node enemy-ai.test.js として再実行可能。GitHub再取得一致。実盤面・ブラウザ・速度・戦闘予測の接続・敵ターン抑止・セーブは未確認。次は既存地形エンジンv3と戦闘処理のアダプター、警戒状態の敵ターンゲートと試験戦闘への接続。専用エディタ新設は避ける。
