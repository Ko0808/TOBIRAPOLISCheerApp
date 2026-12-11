# Cloudflare Pages 公開手順

## 前提

Google認証とコード付与を含む変更はローカルにあり、GitHubへのコミット・プッシュが必要。Git連携はGitHub上の指定ブランチをビルドするため、未反映のままPagesを作ると古い画面が公開される。

## Pagesの作成

Cloudflare Dashboard の Workers & Pages から Create application を開き、画面下部の Pages への案内から Git repository のインポートを選ぶ。GitHubの TOBIRAPOLISCheerApp を接続する。PagesをDirect Uploadで作成すると同じプロジェクトを後からGit連携に切り替えられない。

| 項目 | 値 |
| --- | --- |
| Production branch | 公開するコードをプッシュしたブランチ |
| Framework preset | React (Vite) または Vite |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | リポジトリのルート |
| Node.js version | 環境変数 `NODE_VERSION` に `22.17.0` |
| 環境変数 | `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` |

2つのSupabase環境変数はローカルで使用中のプロジェクトURLと公開用のanon keyを設定する。画面に含まれる公開用の値なので、アクセス制御はSupabase側の権限とRLSが担う。service_role key、secret key、DBパスワード、Google client secretをCloudflareのフロント用環境変数に入れない。環境変数変更後は再デプロイが必要。未設定で本番ビルドを開くと接続エラーとなる。

## 公開URL確定後

Pagesの本番URLを取得し、Supabaseの Authentication → URL Configurationで Site URL に設定。Redirect URLs に本番URLの末尾に `/**` を付けたパターン、またはアプリが指定する正確な本番URLを追加する。ローカルテスト用URLは残す。プレビューURLを許可する場合は信頼できる範囲に限定する。

Google Cloud側のOAuthクライアントには、SupabaseのGoogleプロバイダーに表示された `https://<project-ref>.supabase.co/auth/v1/callback` を承認済みリダイレクトURIとして登録する。PagesのURLをGoogleのリダイレクトURIに置き換えない。公開ドメインがOAuth同意画面や承認済みドメインの条件を満たすか確認する。

本番URLを新しいブラウザで開き、表示、匿名セッション、Googleログイン、ミッション入力、エラー表示、再読込後の履歴を確認する。現時点では4つのコードミッション以外、ランキングや運営集計などに仮データが残っている。管理機能は本番用の管理者認可が未実装。

参考 [Cloudflare Git連携](https://developers.cloudflare.com/pages/get-started/git-integration/) / [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
