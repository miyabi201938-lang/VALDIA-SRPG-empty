# 領土レイヤー保管場所

各国の領土を透明PNGレイヤーで保存するフォルダ。

- master_map.png：マスター地図
- almeria_green.png：アルメリア
- valdia_red.png：ヴァルディア
- eastern_coalition_yellow.png：東方連合
- southern_purple.png：南部諸侯
- nordland_blue.png：ノルトラント
- borders.png：国境線
- territory_map_preview.png：合成プレビュー

各PNGはマスター地図と同じサイズ・位置で保存する。

## 完成PNGの自動合成・取得方法（2026-11-30確認済み）

**成功した手順：GitHub Actionsで元PNGを合成し、ZIP成果物として取得する。** 画像をこちらへ個別アップロードする必要はない。

### 合成の順番
1. `master_map.png`（マスター）
2. `almeria_green.png`
3. `valdia_red.png`
4. `eastern_coalition_yellow.png`
5. `southern_purple.png`
6. `nordland_blue.png`
7. `borders.png`（最前面）

### 自動実行と手動実行
- ワークフロー：`.github/workflows/composite-territory-map.yml`
- `workflow_dispatch` で手動実行できる。
- 領土レイヤーPNGまたはワークフロー設定の変更時にも自動実行する。
- 合成結果は `territory-map-composite` というActions artifact（ZIP）として出力する。保存期限は1日。
- **合成PNGはリポジトリへコミットしない。** 原本レイヤーを保持し、必要な時に完成PNGを生成する。

### 成功確認済みの実行
- Run ID：`46327811205`
- 結果：成功（success）
- Artifact ID：`15336392832`
- 取得した完成PNG：`territory_map_composite.png`
- サイズ：4096級の画像

### 次回の作業手順
1. GitHub Actionsの `Composite Territory Map` を実行（またはレイヤー変更で自動起動）。
2. `territory-map-composite` artifactを取得し、ZIPを展開。
3. PNGを表示して確認し、必要ならゲーム用素材として利用。
4. 成果物が期限切れになる前に取得する（1日）。


## 国旗を重ねたテスト合成（2026-11-30）
- ワークフローは `maps/reference_assets/flags/` 内の国旗PNG5枚を使って、領土合成地図へ配置するテスト出力も生成する。
- Artifact名：`territory-map-with-flags`（1日間）。
- 2ファイルを出力：`territory_map_composite.png`（原版）と `territory_map_with_flags.png`（国旗配置版）。
- 国旗の初期配置は視覚確認用の仮位置。国旗画像の黒背景・縁の見え方と、位置／大きさは要調整。原本レイヤーは編集しない。
