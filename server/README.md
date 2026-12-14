# 旧Firebase会場コードAPI

本番アプリはSupabaseのAPIを使用します。このディレクトリでは旧APIを単独で検証できます。

Node.js 22 以上。最初の実装では、一つの会場ミッションを各アカウントが一度達成できます。確認済みのメールアドレスを持つ Firebase Auth アカウントが対象です。

| 操作 | URL | 内容 |
|---|---|---|
| GET | `/health` | API の疎通確認 |
| GET | `/api/me/points` | ログイン中の利用者の残高と直近30件の達成履歴 |
| POST | `/api/missions/:missionId/claims/code` | JSON の `{ "code": "..." }` を照合し、付与ポイント・残高・付与日時を返す |

`/api/` には `Authorization: Bearer <Firebase ID token>` が必要です。ポイント数は Firestore のミッション設定から決めます。有効なコードでの初回送信では `awardedNow: true`、同じ利用者が同じミッション・コードを再送すると `false` を返します。加点履歴の作成と残高の更新は同じトランザクションで行います。

Firestore の `codeMissions/{missionId}` は `enabled`、`points`、`startsAt` と `endsAt`（Unix ミリ秒）、`codeHash` を持ちます。ハッシュは API と同じ `EVENT_CODE_SECRET` を使い、`hashEventCode` で作ります。実運用では推測されにくいコードを発行し、シークレットをブラウザやリポジトリに置きません。ポイント残高と履歴は `pointAccounts` に保存します。

リポジトリのルートからテストします。

```powershell
npm --prefix server ci
npm --prefix server test
npx firebase-tools emulators:exec --project demo-tobirapolis-cheer --only "auth,firestore" "npm --prefix server run test:emulators"
```

エミュレーターのテストは、ローカルの Firebase Auth で確認済み利用者を作成し、同じコードを並行送信して実際の Firestore トランザクションを確認します。Java が必要です。
