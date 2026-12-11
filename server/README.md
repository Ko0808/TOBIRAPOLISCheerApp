# 会場コード・ポイントAPI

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

画面から確認するには、ターミナル1で `npx firebase-tools emulators:start --project demo-tobirapolis-cheer --only "auth,firestore"` を起動します。ターミナル2では、以下の手順で会場コードを登録し、APIを起動します。

```powershell
$env:GOOGLE_CLOUD_PROJECT = 'demo-tobirapolis-cheer'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8081'
$env:EVENT_CODE_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
npm --prefix server run build
node server/scripts/seed-emulator.mjs
npm --prefix server start
```

ターミナル3で `npm run dev:emulator` を実行し、表示されたローカルURLを開きます。メール登録の確認リンクはターミナル1のエミュレーター出力に表示されます。「Clusterのイベントに参加する」で `TOBIRA-LOCAL-400` を入力すると、マイページで400ポイントと達成履歴を確認できます。Firebase の環境変数を省略した通常の `npm run dev` は、従来の試作画面です。

クラウド用の Web 設定項目は `.env.example` を参照してください。Firebase Authentication でメール／パスワードと Google のログイン方法を有効にし、Cloud Run の API を Firebase Hosting の `/api/**` に割り当てて使います。公開前に運営からのコード発行、利用制限とイベント負荷試験が必要です。
