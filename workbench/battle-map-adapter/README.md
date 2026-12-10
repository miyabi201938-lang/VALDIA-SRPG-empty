# マップ戦闘演出接続アダプター v0.1
作業中／未採用／既存公開機能から未接続。正式game.js、index.html、既存セーブ、素材庫は変更しない。

## 試し方
index.html で攻撃側・武器・距離・反応・試験判定を選んで戦闘開始。演出画面では味方左・敵右、弓/魔法の遠距離分割、HP表示、再生速度、スキップ、試験リセット。演出なし・演出エラーも試せる。マップの反映/復帰カウンタは各戦闘で一回。画像は仮図形で、素材・効果音・敵AI・勝敗画面はこの試作に未接続。

## 現行ゲームへの接続契約（採用前の手順）
1. game.js blob 9667c202ac63e4e40706e2f76f379c81a43df993 の resolveAttack 1725–1777、applyDamage 1703–1723、finishCombat 1779–1795、checkBattleEnd 1679–1701、距離/射程686–742、敵ターン1877–1903、リセット1292以降、セーブ/ロード1939–1987を確認。将来の採用時は最新mainとの差分を再確認。
2. 戦闘開始前に combatAnimating/battleEnded、攻撃対象・反応・射程を検査。既存calculateHit/calculateDamage/getCombatPrediction/isUnitInAttackRange/getDistance/Math.random/CRITICAL_RATE/CRITICAL_MULTIPLIERをresolveのrulesへ渡す。演出用結果は実ユニットのコピーで決定。旧applyDamageの乱数順序を保持し、撃破後反撃なし。非戦闘状態（他の隊長が既に死亡など）では開始しない。現行の防御/skill半減・必殺は既存式。
3. createSessionでcombatAnimating/menuOpenなどの入力ロック。playコールバックは正式演出の表示、停止関数を同期で返す。描画失敗・スキップ・タイムアウトは確定結果を変えない。演出中の実HPは変えない。既存タイマー経路と同時に走らせない。
4. commitでapplyToUnitsを使って戦闘前HP等の整合を全員分検査し、結果を一度だけ適用。finishは既存finishCombat(attacker,defender,isEnemyAttack)へ接続（checkBattleEnd、敵AI継続、行動終了）。勝敗・敵行動の順序を確認。途中でcommit例外なら二重適用せず停止・報告。ロック解除は勝敗/敵AI状態を壊さないように設計する。
5. リセット/ロード/ステージ遷移時は先にsession.cancel()。セーブ/ロードとマップ操作は演出中禁止。古いcallbackは無効。ValdiaAudioのBGM/SE既存設定を保持し、正式音声フックは別途確認。既存セーブ形式の変更なし。
6. 現行ユニットは武器ID・SP・地形分類の未接続部分あり。明示weaponType/characterId/heightCmと地形情報があれば使用、なければミラ・魔道士・騎兵等の仮分類、SP0、平地。育成システムの正式ID/装備・射程・地形は別工程で統合。実戦闘の式や数値をここで改変しない。
7. 正式採用前にPC/iPhone、戦闘演出ON/OFF、敵先攻、反撃不可、隊長撃破、スキップ/失敗、敵AI継続、セーブ/ロード、画面復帰、BGM/SEと正式PNGで確認。ユーザー確認後に正式パスへ移植。workbenchを本体から参照させない。

## 検証
- node workbench/battle-map-adapter/adapter.test.js : 59 assertions PASS。
- 現行game.jsの実際のcalculateHit/calculateDamage/getCombatPrediction/applyDamageを抽出して、5反応×5乱数系列×敵味方先攻×2HP条件の100ケースで比較し、最終HP・乱数消費回数全一致（関数抽出テスト、DOM/タイマー・敵AI全体は未実行）。
- index.htmlのJS構文チェック、GitHub再取得一致。ブラウザ描画、Pages公開反映、実PNG/SE、ゲーム本体接続は未確認/未実装。
