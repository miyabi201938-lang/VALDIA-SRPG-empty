# 国旗保管場所

各国の国旗PNG画像を保存するフォルダ。

- almeria_flag.png：アルメリア
- valdia_flag.png：ヴァルディア
- eastern_coalition_flag.png：東方連合
- southern_lords_flag.png：南部諸侯
- nordland_flag.png：ノルトラント

国旗画像はPNG形式で保存する。

## 領土地図への配置テスト
- 国旗PNGを領土レイヤー合成地図へ重ねる自動処理を追加した。配置は初期確認用で、正式配置ではない。
- 合成Workflow：`.github/workflows/composite-territory-map.yml`
- Artifact：`territory-map-with-flags`（1日間）


## 過去の自動合成記録について（2026-12-04確認）
- 上記のWorkflow／Artifactは過去の作業記録。現行 `main` には `.github/workflows/composite-territory-map.yml` が存在せず、再実行可能とは確認できていない。
- 国旗PNGと領土レイヤー原本は保全する。合成が必要な場合は、現行の実装・再現方法を先に確認する。
