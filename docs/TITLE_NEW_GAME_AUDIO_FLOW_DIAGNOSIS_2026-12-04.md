# タイトル NEW GAME・音声遷移の追加調査（2026-12-04）

対象：main / title-preview.html、audio-manager.js
原本は変更していない。

## 確認できた処理順
1. #new の click listener は startMenuTransition() を呼ぶ。
2. startMenuTransition() はメニューを無効化し、点滅後320ms待機、決定SE、タイトルのフェードを開始。
3. さらに220ms後に callback() を実行。
4. NEW GAME callback は primeIntroAudioFromGesture() → openPrologueLine()。
5. openPrologueLine() は鉛筆SEを開始し、BGMシーンを silent にし、#overlay を表示して序文を1文字ずつ描画。
6. 序文完了後にタップすると砂化し、1秒後に startOpeningMv()。
7. MV①〜②〜③は title-preview.html の startOpeningMv() 内で接続。MV③は専用 player.js を呼ぶ。

## 重要な問題候補
- primeIntroAudioFromGesture() という名前だが、呼び出しはNEW GAMEタップ直後ではなく、startMenuTransition() の複数の setTimeout を経た約540ms後。iOS Safariではユーザー操作の有効化時間外となる可能性があり、音声の事前再生許可取得に失敗し得る。
- chime() も同じ遅延タイマー内で呼ばれているため、WebAudioのresumeFromGesture() がユーザー操作として認められない可能性がある。
- これは音声が鳴らない／事前再生が許可されない説明にはなるが、序文画面そのものが開かない原因と断定はできない。
- startMenuTransition() は callback例外時にボタンを戻すが、エラー表示はtoastのみ。診断パネルはwindow error/unhandledrejectionを表示する。実機で表示された診断文を取得すれば遷移停止箇所を特定できる。
- BGM初期化は title-preview.html 内で setBgmEnabled(false,true) を明示し、audio-manager.js の playガードもOFF時の再生を拒否する。従ってソース上の初期値はOFF。実機でON表示／再生となる場合、別ページ・キャッシュされた旧版・他の再生元・storageイベント等の切り分けが必要。
- title-preview.html の pageshow/visibilitychange 復帰処理は titleAudioWasPlaying と bgmOn の両方が真の場合のみ再開する。初期OFFなら通常はタイトル曲を再開しない。

## 安全な次工程
1. 実機診断表示の有無と文言を確認するか、別名コピーにイベント段階ログを追加する。
2. 音声許可取得をNEW GAMEの同期clickハンドラ内へ移し、視覚遷移だけをタイマーで遅らせる試験版を作る。
3. BGM OFFのままNEW GAME→序文→MVまで進むこと、音が一切鳴らないことを確認。
4. その後、正常時のBGM ON動作を別試験。
5. 検証後にのみ正式ファイルへの反映を検討する。

## 保護方針
title-preview.html、既存プレイヤー、原画、素材は変更・削除しない。別名試験版で確認する。
