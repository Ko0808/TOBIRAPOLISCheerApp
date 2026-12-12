# ポイント付与の設定と確認

Supabaseの操作はプロジェクト所有者が行う。SQLや画面の結果に含まれるメールアドレス、キー、配布コードは公開しない。

## 1. 現在の状態を確認する

Supabase Dashboardで対象プロジェクトを開き、SQL Editorで以下を実行する。これは構造だけを確認する読み取り専用のSQL。

```sql
select
  to_regclass('public.profiles') as profiles,
  to_regclass('public.visits') as visits,
  to_regclass('public.missions') as missions,
  to_regclass('private.codes') as codes,
  to_regclass('public.achievements') as achievements,
  to_regclass('private.code_attempt_limits') as attempt_limits,
  to_regprocedure('public.record_visit(text)') as record_visit,
  to_regprocedure('public.submit_code(text,text)') as submit_code;
```

最初の5つと2つの関数に名前が表示されれば、初期SQLの主要なオブジェクトは存在する。attempt_limits は今回の変更を適用する前は null。名前があっても権限や構造が一致する保証はない。欠けている項目があれば先に実行結果を共有し、初期SQLをそのまま再実行しない。

## 2. 保護を適用する

必要なオブジェクトがそろっていることを確認し、既存データをバックアップする。[追加SQL](../supabase/migrations/20261211010000_secure_code_claims.sql) の内容をSQL Editorに貼り付け、一度だけ実行する。これは前のSQLの続きであり、既存の達成履歴を削除しない。エラー時はメッセージを確認し、対処してから再実行する。

Googleのidentityを持つ非匿名ユーザーのみが付与を申請できる。申請は成功・失敗を合わせて、利用者ごとに最初の申請から15分間で10回まで。別アカウントからの試行を防ぐ仕組みではないため、推測しにくいコードも必須。画面側の変更は、SQLを適用した環境へ配信する。

## 3. テスト用コード

PowerShellで以下を実行して、推測しにくい文字列を生成する。出力は公開せず、テスト後は失効させる。

```powershell
$randomBytes = [byte[]]::new(16)
[System.Security.Cryptography.RandomNumberGenerator]::Fill($randomBytes)
[Convert]::ToHexString($randomBytes)
```

SQL Editorで以下の CODE_HERE を生成した文字列に置き換え、テスト用コードを登録する。これはポイントを付与するものではない。テスト対象の j_moku は、既に自分が達成していれば別の未達成ミッションIDに変える。

```sql
insert into private.codes (code, mission_id, valid_until)
values ('CODE_HERE', 'j_moku', now() + interval '1 hour');
```

## 4. アプリから確認

Googleログイン後、対象ミッションに進んで以下を試す。残高と履歴は再読み込み後にも確認する。

1. 適当な誤コードを入力し、加点されないこと。
2. 登録したコードを入力し、初回だけ加点されること。
3. 同じコードを再送しても加点されないこと。画面上で再送できない場合、成功後の履歴と再読込後の残高を確認する。
4. 別の未達成ミッション用に期限切れコードを作り、加点されないこと。
5. テストアカウントで11回連続送信し、11回目に制限メッセージが出ること。制限時間中は正しいコードも利用できない。

テストが終わったら次のSQLでコードを失効させる。テストで得たポイントは自動で削除されないので、実運用の集計に含めるか事前に決める。

```sql
update private.codes set valid_until = now() where code = 'CODE_HERE';
```

同時送信、別ユーザーの履歴へのアクセス、Google未連携ユーザーの拒否も、公開前に独立したテストアカウントで確認する。アカウント単位の試行制限だけでは複数アカウントを使った攻撃は防げない。
