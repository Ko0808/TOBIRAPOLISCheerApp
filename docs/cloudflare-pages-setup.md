# Cloudflare Pages 公開手順（初期構成の参考）

現在の本番は Cloudflare Workers です。フロントエンドを更新する前に、[READMEのDBと公開](../README.md#dbと公開)を確認してください。

## 1. Supabase の準備

別 PC のブラウザーで接続を確認した Supabase プロジェクトを使う。プロジェクト URL と公開用の publishable key（`sb_publishable_…`）または従来の `anon` key を手元に控える。

- Authentication で匿名ログイン、手動でのアカウント連携（Manual linking）、Google プロバイダーが有効か確認する。
- [ポイント付与の設定と確認](supabase-code-setup.md)の読み取り専用 SQL で、`record_visit`、`submit_code`、各テーブルが存在するか確認する。すでに反映済みの SQL は再実行しない。`attempt_limits` が未作成なら、同手順に沿って追加 SQL の適用を確認する。

## 2. Pages の作成

Cloudflare Dashboard の Workers & Pages から Create application を開き、画面下部の Pages への案内から Git repository のインポートを選ぶ。GitHubの TOBIRAPOLISCheerApp を接続する。PagesをDirect Uploadで作成すると同じプロジェクトを後からGit連携に切り替えられない。

| 項目 | 値 |
| --- | --- |
| Production branch | `codex/cloudflare-pages` |
| Framework preset | React (Vite) または Vite |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | 空欄（リポジトリのルート） |
| Node.js version | 環境変数 `NODE_VERSION` に `22.17.0` |
| 環境変数 | `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` |

初回の「Save and Deploy」の前に、Production のビルド環境変数に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を入れる。後者には先ほど控えた公開キーを入れる。これらの値はブラウザー用のファイルに含まれるため、`service_role`、`sb_secret_…`、DB パスワード、Google のクライアントシークレットは入れない。環境変数の変更は次のビルドから反映されるので、変更後は再デプロイする。

## 3. Google 認証の戻り先を登録

Pages が発行した本番 URL（例 `https://tobirapolis-cheer-app.pages.dev/`）を確認する。Supabase の Authentication → URL Configuration で、その URL を Site URL に設定し、Redirect URLs にも末尾の `/` まで含めて追加する。アプリは開いたドメインの `/` に戻るため、確認には Pages の本番 URL を使う。既存の `http://localhost:5173/` は残す。

Google Cloud の「承認済みのリダイレクト URI」には、Supabase の Google プロバイダーに表示されるコールバック URL（通常は `https://<project-ref>.supabase.co/auth/v1/callback`）を使う。同じ Supabase プロジェクトで Google ログイン確認済みなら、ここは通常変更不要。Google の OAuth アプリが Testing の場合は、使う Google アカウントがテストユーザーに入っているか確認する。

## 4. 本番 URL で動作確認

1. シークレットウィンドウで本番 URL に `?ref=A` を付けて開く。ホームが表示され、Supabase 側に匿名ユーザーと入口 `A` の訪問が記録されることを確認する。
2. コード対象のミッションから、新規のテスト用 Google アカウントを仮 ID に連携する。公開 URL の元のミッションへ戻り、Supabase で同じユーザー ID に Google が追加されたことを確認する。
3. [テスト用コード](supabase-code-setup.md#3-テスト用コード)を入力して加点を確認する。再読み込みしてもポイントと履歴が表示されることを確認する。

Supabase に接続する範囲は匿名ログイン、入口の記録、Google 認証、4件のコード対象ミッションとそのポイント・履歴。ランキングなど一部の表示には仮データが残り、本番用の管理者認可と運営集計は未実装。

参考 [Cloudflare Git連携](https://developers.cloudflare.com/pages/get-started/git-integration/) / [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
