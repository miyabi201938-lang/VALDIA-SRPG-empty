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


## v0.2 個人AIと部隊AI
- 人物マスターのAIは workbench/character-build-v2/ の制作タブで陣営「敵」を選んだ場合に指定。AIタイプ8種、練度・士気、未指定=ステージ既定。ai={profile,training,morale} は任意。既存版の保存キー維持、旧データ互換。設定は共有制作版・登録JSON・生成ユニットへ引き継ぐ。部隊IDは人物マスターに入れない。旧正式版で登録用JSONを出力すると未対応AI項目は含まれないため、採用まで候補版を使う。同時編集は避け、JSONバックアップ推奨。
- squad.js の create(config): ステージの配置個体IDを部隊に割当、同じ人物マスターの複数兵も別個体。normalize は schemaVersion:1,alertMode,groups を検証。groupsは id,name,members,commander(任意),start={mode:"all"|"any",delayRounds,conditions},mission={profile,anchor,guardRadius,objective,fallback}。guardRadius は anchor と guard 方針が必要。部隊既定AIは個人未指定時、守備制限は個人方針より優先。
- 条件: immediate / round(round) / groupEngaged(groupId) / groupLoss(groupId,percent) / proximity(zoneId) / commanderDefeated(groupId) / signal(signalId)。全部またはいずれか成立後の待機ターンを指定。活性化は一度。groupEngaged は活動中の部隊が実際に攻撃を開始した時（被攻撃だけではない）、損害は初期配置人数に対する確認済みの撃破人数。増援・蘇生は未対応。自己/不明参照、配置重複、交戦依存の循環を拒否。
- initial/advance/restore/eligible/missionFor/groupFor。advanceにはホストが共有可能と確認したイベントのみ渡す。敵軍の共通警戒を先に判定、第1章初撃ゲートは汎用alertやターン進行では解除しない。roundは単調増加のステージターン、行動ごとに状態を再評価。同じターンの追加行動はホストの未行動チェックで管理。状態はJSON化可能。本体との実セーブ統合は未実装。
- squad-preview.html は画像なしの確認画面。Bの開始条件・遅延・警戒方式を選び、A攻撃/次ターン等を押して確認。任意部隊・複数条件はJSON検証/適用、設定JSON出力。テストのA/B/Cは第1章の正式編成ではない。ステージ制作画面へ配置個体・部隊を選ぶUIは後続（既存正式メニューへ候補直リンクしない）。
- 実行検査: 部隊37、プレビューDOM模擬6、個人AI定義11、実取得の育成/共有/登録データ12（旧版読込、生成、出力、非敵への出力なしを含む）。ブラウザ/PC/iPhoneの実機、地形・個人評価・敵ターン実行の統合、ステージ配置UI、本体・正式育成版への採用は未実施。次は部隊/個人AIを地形・戦闘アダプターと一つの試験戦闘に接続し、ステージ配置UIで割り当てる。


## v0.3 自部隊への被攻撃・A〜Z
- `groupAttacked` を開始条件に追加。`attackStarted` の accepted:true、attackerSide:ally、defenderSide:enemy、defenderId（生存する対象の配置個体ID）で対象部隊の attacked を記録。命中/ダメージ不問。未確定攻撃、同陣営、対象なし・撃破済み対象は部隊発火なし。既存警戒ゲート、遅延・AND/OR、通常の敵ターン行動順を維持。旧状態に attacked がなければ false として読む（過去の攻撃は推測しない）。
- 制作画面用 authoringGroupIds=A〜Zの26種、内部上限100部隊は維持。確認画面で未使用A〜Zを追加し、被攻撃対象部隊を選べる。追加時はテスト状態を初期化。正式ステージ配置UIは後続。
- 第1章仮設定に全敵配置をA部隊・被攻撃・遅延0とするテンプレートを追加。実際の配置個体ID・人数は未確定、groupsは空のまま。全体初撃ゲートも保持。
- 部隊テスト54項目・画面DOM模擬7項目PASS、main再取得一致。本体接続/実機未確認。


## v0.4 地形・部隊・個人AI試験戦闘
- battle-adapter.js は現行マップv3 adapterの重み付き reachable/previous/effect/neighbors を参照。個人設定→部隊任務→未指定のステージ既定を適用、占有・移動予算・経路・射程を再検証。初撃前は敵行動なし、起動後は未行動の敵を順次再評価。敵ターンの重複開始・処理中再入を拒否。同期実行ホスト専用。戦闘の予測・実行、可視対象・追加移動制約・勝敗判定はホスト供給。実戦のZOC/経路接近評価・非同期演出/反応・セーブは未接続。
- battle-trial.js/html は画像なしの仮試験。実地形定義（仮数値）を読み、森と川を含む小盤面を作る。A先行/B時間差、第1章方式（全敵A）を選択。ミスでも起動、敵1人ずつまたは敵ターン一括実行。戦闘は通常攻撃の簡易試算（命中ボタン/ミスボタン、敵攻撃は命中固定、反撃・クリティカル・スキル等なし）。味方移動なし、正式第1章配置/数値と区別。
- 実取得モジュールと地形JSONで24項目実行PASS（初撃・ミス・Aのみ/全A・B遅延・移動予算・通行可否・一度だけ行動・重複防止等）。HTML構文確認。ブラウザ/Pages/PC/iPhoneは未確認。既存本体・正式エディタ・保存は保全。制作UIはA〜Zの26部隊（ユーザー了承）。次はステージ配置UIへの割当と本体の非同期実行アダプター接続。


## v0.33 敵AI第4段：強行軍・遠射（2026-12-11）
- ユーザー確認：個人AIの性格による違いと部隊連携を維持。docs/ENEMY_AI_PLAN.md、workbench/enemy-ai/README.md、engine.js、battle-adapter.js、squad.js の既存契約を確認。個人8方針（待機・突撃・防衛・慎重・連携・支援・撤退・指揮官）、練度・士気、部隊任務（守備範囲優先）、A〜Z、AND/OR・遅延・交戦/損害/被攻撃/指揮官/合図・警戒ゲートを保全。指揮官命令・動的士気・実回復/援護AIは未実装、全知にしない可視対象契約は維持（試作ホストは現状生存味方全員を可視扱い）。
- battle-adapter.js に既存評価器の候補比較を追加。通常計画、合法な移動前技能、合法な射程延長技能を同じ任務/性格の評価器で別々に計画。SPコスト1につき評価0.8減（暫定）、通常を超える場合のみ採用。強行軍は元MOVを超える合法経路に限定。地形コスト・占有・ZOC・守備範囲・撤退判定を維持。遠射は現位置のみ、通常射程外の攻撃が計画上有利なときに候補採用。通常射程内の遠射の命中補正は従来の攻撃技能判断も利用。強行軍と遠射の同時計画はしない。
- integration-trial.js では既存習得定義/技能ルールから候補を生成し、移動確定前に再検証、SPを一度だけ消費。移動予算を既存再移動へ引継ぎ。遠射は移動確定後に合法な対象/技能を再評価、攻撃確定時にのみ消費し一時射程は持ち越さない。未習得/SP不足/移動済み/行動済み/未警戒・未起動部隊の制約を維持。敵専用スキルや能力加算なし。
- main実装 aae3e7b4fd392c0d1d24891a30965de82dc35349 / 7398839bf4d051aaa801dc0f1a2f668a33db95a0、試験 74319a15915ce2c1f740c1f59173e3bf880ac29e。新規14 PASS（仮配置の実戦強行軍・遠射、待機型・SP不足・射程復元等）、従来93 PASS（対象再評価17、敵AI13/19、統合23、ZOC21）、計107 PASS。取得JS隔離実行。防衛・撤退・部隊の全組合せ、実登録人物、実機/Pages/全回帰は未確認。正式ゲーム本体・マップ・保存・地形定義未変更。
- 次の一手：敵AIの回復・休息判断（既存の応急処置/スタミナ回復を利用、支援型の優先度を反映。敵携行品の標準配布はまだ決めていない）。その後、範囲・防御/援護・武器切替。第1章の正式データ制作待ちを維持。


## v0.34 敵AI拡張第1工程：応急処置と回復判断（2026-12-11）
- 新規の独立エンジン/エディタは増やさない方針、5階層の判断優先順位、段階的工程を敵AI設計書に記録（13488229ceb92bdefdf64ae5da34739a5d6c92a6）。既存人物・ステージ・統合試作へ必要機能を追加する。
- enemyRecoveryOptions：既存登録済みown_action回復スキルの合法候補を通常移動/攻撃候補と比較。移動候補地点からの射程、SP、対象生存/負傷/陣営、実回復量、救護の心得を共通recoveryPlanで検証。負傷割合・実回復量を評価し微量回復のためのSP浪費を抑制（重み暫定）。既存性格別support重みを使用。実戦では確定直前に再評価、共通commitRecoveryで一度だけSP/行動を消費しHPを回復。敵へ味方EXPを付与しない。既存休息・疲労スキル・アイテム・パッシブを保全。
- 実装96e68eaca9e50dbe9be6c3fefe77c1cace7358ad、試験58c07245b6e80d84e70f22d104c9b3eeb1511ff2。新規13 PASS（仮配置の敵応急処置、SP/行動/実HP/EXP、違法対象・微量回復拒否）、既存82 PASS（回復28、個人携行21、移動技能14、AI第2段19）、計95 PASS。main再取得JSの隔離実行。全組合せ・ブラウザ・実機・正式ゲーム未確認。
- 次：回復/休息に適した移動地点の評価と戦術的後退（砦/退避地点/友軍を選び復帰）、続けて部隊救援と士気/パニック。敵への傷薬/蘇生キットの配布、動的士気数値、プレイヤー側の士気効果は未確定。第1章制作待ちと地形調整の記録を保全。
