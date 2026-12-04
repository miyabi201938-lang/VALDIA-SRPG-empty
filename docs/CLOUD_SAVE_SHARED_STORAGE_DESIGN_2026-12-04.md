# クラウドセーブ共有 設計メモ（2026-12-04）

## 目的
iPhoneのSafariとホーム画面ショートカットでWebKitのローカル保存領域が分離しているため、同じゲームアカウントでログインすれば同じセーブ枠を参照できるようにする。

## 調査した現状
- `game.js` の `readSaveSlots()` / `writeSaveSlots()` は `localStorage` の `mira_srpg_save_slots_v1` を使用。
- セーブ枠は5枠。各枠のデータはJSONとして保存され、現在のセーブ形式はversion 2。
- GitHub Pages上の静的サイトで、既存コードにSupabase/Firebase等のクラウド保存接続は見つからない。
- Safariとホーム画面ショートカットの相互確認で、枠2・枠3が双方向に見えないことを実機確認済み。

## 推奨方式
Supabase Auth + Postgres（Supabase JS v2）。
Safariとホーム画面ショートカットの両方で同じメールアドレス/パスワード等の永続アカウントにログインし、クラウド上の同じ5枠を読み書きする。

匿名ログインは採用しない。匿名ユーザーはブラウザ保存データ消去や別端末で別ユーザーになるため、Safariとホーム画面ショートカットの共有要件に合わない。
同一アカウントでのログインを必須にする。

## データ設計案
テーブル `public.game_saves`：
- `user_id uuid`：auth.users.idへの外部キー
- `slot smallint`：1〜5
- `save_data jsonb`：現行version 2のセーブデータ
- `updated_at timestamptz`：更新日時
- 主キー：(`user_id`, `slot`)

RLSを有効にし、SELECT/INSERT/UPDATE/DELETEのすべてで `auth.uid() = user_id` を強制する。クライアントにはpublishable keyのみを置き、service_role/secret keyは絶対に埋め込まない。

## SQL案
```sql
create table public.game_saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 5),
  save_data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);

alter table public.game_saves enable row level security;

create policy "read own saves"
on public.game_saves for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "insert own saves"
on public.game_saves for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "update own saves"
on public.game_saves for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "delete own saves"
on public.game_saves for delete
to authenticated
using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.game_saves to authenticated;
```

## ゲーム側の変更方針
1. 認証状態を確認し、未ログインならログイン/新規登録画面を表示。
2. ログイン後、クラウドから5枠を読み込み、既存のセーブ/ロード画面の表示形式を維持。
3. 保存操作は現在の `makeSaveData()` の結果を指定枠へUPSERT。
4. ロード操作は選択枠の `save_data` を既存の `loadFromSlot` と同じ復元処理へ渡す。
5. 通信失敗時は成功扱いにせず、エラーを表示。通信中の二重操作を防止。
6. 最初の実装ではクラウドを正本とし、ログイン後にローカル保存を無条件で自動上書き/自動統合しない。競合時は確認を出す。
7. 現行セーブ形式version 2とcampaignデータをそのまま保持し、ゲーム進行や成長データの形式は変更しない。

## 移行・テスト方針
- 今回の枠2・枠3はテストデータとして扱い、クラウド移行必須にはしない（ユーザー了承済み）。
- 枠1も自動削除しない。クラウド初回導入時は空のクラウド枠から開始し、ローカルデータは端末内に残す。
- Safariでログインして枠2へ保存し、ショートカットで同じアカウントにログインして枠2が見えることを確認。
- ショートカット側で別枠へ保存し、Safari側へ反映されることを確認。
- その後、ロード・上書き・ログアウト/再ログインを検証する。

## 実装開始に必要なもの
ユーザー側でSupabaseプロジェクトを1つ作成し、Project URLとpublishable keyを取得する必要がある。これらはブラウザに配置可能な公開用情報。service_role/secret keyは共有・入力しない。
接続情報がそろうまでは、ゲーム本体の保存処理を変更しない。

## 参照
- Supabase Auth：永続アカウントと認証・認可
- Supabase匿名認証：別ブラウザ/別保存領域で同じユーザーになる方式ではないため不採用
- Supabase JS upsert：枠単位の保存・上書きに利用
