# ヘックスマスター登録用フォルダ

新しいマスター画像をここへ追加すると、GitHub ActionsがPNGを検査し、可逆最適化を試し、公開用画像と軽量indexを生成します。

## 登録方法

地面マスターは `ground/`、透過オブジェクトは `objects/` に、同じ名前のPNGとJSONを1組で置きます。

例：
- `incoming/ground/plain-grass-night.png`
- `incoming/ground/plain-grass-night.json`
- `incoming/objects/shrub-b.png`
- `incoming/objects/shrub-b.json`

JSONの必須項目：

```json
{
  "id": "obj-shrub-b",
  "name": "shrub_b",
  "type": "shrub",
  "size": "small",
  "kind": "object",
  "color": "#66765e"
}
```

地面の場合は `kind` を `ground` にし、配置先は `ground/` にします。オブジェクトの場合は `kind` を `object` にし、配置先は `objects/` にします。

## 自動検査

- 地面：PNG、560×440px、RGBモード（アルファなし）を必須とする。
- オブジェクト：PNG、RGBまたはRGBA。透過を保持する。
- IDの重複、メタデータ不足、形式・寸法・色モード不一致を検出したら処理を失敗させる。
- PNGは画素を変えない最適化を試す。小さくならない場合は元のPNGバイト列を採用する。
- 出力後に元画像と全画素を比較し、完全一致しない場合は失敗する。
- 正式出力は `ground/<id>.png` または `objects/<id>.png` と `library-index.json`。
- incoming内の原本とJSONは削除・上書きしない。

## 注意

- IDは小文字英数字で始まる2〜80文字の英小文字・数字・ピリオド・ハイフン・アンダースコアを使う。
- 一度登録したIDの画像を差し替える用途には使わない。別画像は新しいIDを発行する。
- 地形マスターの正式採用には、単独画像確認と5×5輪郭線なし／ありQAが別途必要。自動検査成功だけで正式採用にはならない。
- この処理はGitHub mainへの追加をトリガーに実行される。Actionsが成功すると生成PNGとindexをbotがmainへコミットする。
- GitHub Actionsの実行権限・Pages反映・PC／iPhone Safari表示は別途確認する。

## 自動テスト
- Actions実行時は、登録処理の前に地面RGB・オブジェクトRGBA・原本保持・再実行の冪等性・不正地面画像の拒否を自動テストする。

- PNGとJSONの両方を同じコミットで追加する。JSONだけを置いた場合は自動処理がエラーで止まる。


## 標準運用：アシスタントがGitHubへ直接登録

通常の素材追加では、ユーザーにZIP展開や手動アップロードを依頼せず、作業担当アシスタントがGitHub APIでPNGと同名JSONをincomingへ直接追加する。

- オブジェクト：`maps/terrain/masters/incoming/objects/<任意の名前>.png` と同名 `.json`
- 地面：`maps/terrain/masters/incoming/ground/<任意の名前>.png` と同名 `.json`
- PNGとJSONは同じコミットで追加する。既存ファイル・IDを上書きしない。
- 追加後、GitHub Actions「Hex Master Library Pipeline」の成功、botコミット、正式PNGと `library-index.json` の更新を確認する。
- その後GitHub Pagesのエディタを再読み込みし、パレット表示と盤面配置を確認する。
- ユーザーにZIP展開・手動コピーを案内しない。エディタの登録ボタンはIndexedDBへのローカル登録であり、GitHub登録ではない。

詳細な確認順序は `docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md` の「2026-12-05 標準登録手順」を参照。
