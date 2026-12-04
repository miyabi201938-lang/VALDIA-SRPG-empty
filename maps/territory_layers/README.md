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

## 合成手順の記録（2026-11-30の過去記録・現行未確認）

**注意：以下は過去に成功したと記録された手順であり、現在の `main` で再実行できることは確認できていない。** 2026-12-04にmainのGit treeとworkflow履歴を調べたが、`.github/workflows/composite-territory-map.yml` は存在せず、そのファイルのコミット履歴も確認できなかった。現行mainで確認できるworkflowはPages公開用の `.github/workflows/deploy.yml` のみ。過去のRun ID・Artifact IDも現行Actions履歴から再確認できていない。したがって、以下を現行の実行手順として案内しない。

### 合成の順番
1. `master_map.png`（マスター）
2. `almeria_green.png`
3. `valdia_red.png`
4. `eastern_coalition_yellow.png`
5. `southern_purple.png`
6. `nordland_blue.png`
7. `borders.png`（最前面）

### 過去に記録された自動実行と手動実行
- 過去の記録上のワークフロー：`.github/workflows/composite-territory-map.yml`（現行mainには未存在）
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

### 今後の扱い
- 既存のPNG原本とこの過去記録は保全する。
- 合成が必要になった場合は、先に現行mainの実装と過去のworkflow実体を確認する。
- 現行の再現可能な合成方法が確定するまで、Actions合成機能が利用可能とは案内しない。


## 国旗を重ねたテスト合成（2026-11-30の過去記録・現行未確認）
- ワークフローは `maps/reference_assets/flags/` 内の国旗PNG5枚を使って、領土合成地図へ配置するテスト出力も生成する。
- Artifact名：`territory-map-with-flags`（1日間）。
- 2ファイルを出力：`territory_map_composite.png`（原版）と `territory_map_with_flags.png`（国旗配置版）。
- 国旗の初期配置は視覚確認用の仮位置。国旗画像の黒背景・縁の見え方と、位置／大きさは要調整。原本レイヤーは編集しない。
