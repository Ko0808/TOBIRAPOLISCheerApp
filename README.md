# TOBIRAPOLIS応援アプリ

Vite・React・TypeScriptのフロントエンドです。Supabaseからログイン情報、ミッション、イベント、達成履歴、称号、お知らせ、管理画面の集計を取得します。

## ローカルで起動

Node.js 22.17.0以降を使います。`.env.example` を `.env.local` にコピーして、SupabaseのURLと公開用キーを設定してください。

```sh
npm install
npm run dev
```

開発中は検証用のSupabaseプロジェクトを使ってください。アプリを開くと匿名セッションで訪問を記録します。

## DBと公開

フロントエンド更新の前に、`supabase/migrations/` の未適用のマイグレーションを順に適用します。`20261213100000_live_content.sql` が新しい管理・公開APIと称号の定義を追加します。既存の達成やコードは保持されます。

管理画面でミッションとイベントを登録できます。イベントは日本時間で入力します。コードの発行には、公開中の対象ミッションと有効期限が必要です。ミッションの公開を終了しても、それまでの達成履歴は残ります。

## 検証

```sh
npm run build
npm run lint
node --test test/mission-availability.test.mjs test/titles.test.mjs
```

SQLの統合テストは、`TOBIRA_PGLITE_MODULE` に別途インストールしたPGliteの `dist/index.js` の絶対パスを設定して `node --test test/live-content-db.test.mjs` を実行します。テストはメモリ内のPostgreSQLを使います。
