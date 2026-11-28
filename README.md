# TOBIRAPOLIS応援アプリ（仮称）

Claude Design で作った試作の画面（下書き8）を、Vite＋React＋TypeScript で書き直した土台である。
データはまだつないでおらず、ミッションや人数はすべて仮のデータを表示している。

## 起動のしかた

Node.js（20 以上）を入れておく。

```bash
npm install      # 初回だけ
npm run dev      # 開発用に起動する。表示された http://localhost:5173 を開く
npm run build    # 本番用に組み立てる（型の確認も兼ねる）。結果は dist/ に出る
npm run preview  # 組み立てた物を手元で確かめる
npm run lint     # oxlint で書き方を確かめる
```

入口リンクのパラメータを試すときは、`http://localhost:5173/?ref=A` のように開く。読み取った値が画面の右下に小さく出る。

## フォルダの構成

```
index.html              文字（Noto Sans JP）の読み込みとタイトル
src/
  main.tsx              入口。色と部品の CSS を読み込み、AppProvider で包む
  App.tsx               全体の枠。状態の view を見て、出す画面を選ぶ
  types.ts              型（React に依存しない）
  theme/tokens.css      色・文字の大きさ・押せる所の大きさ。ここだけで決める
  styles/app.css        部品の見た目（素の CSS とクラス名）。スマホが先、PC は @media で広げる
  data/
    index.ts            仮のデータの入口。本番ではここを API の呼び出しに差しかえる
    mock/*.json         仮のデータ（下の表）
  logic/                計算だけの部分（React に依存しない）
    constants.ts        アプリ名、ポイントの呼び名、画面の名前、タブの並び
    missions.ts         ミッションの見え方（達成・挑戦中・未開放など）と並べ方
    ranking.ts          ランキングと報酬の節目の計算
    entryRef.ts         入口リンクの ?ref=A〜D の読み取り
    format.ts           数の書き方
  state/
    initialState.ts     最初の状態
    actions.ts          押したときの動き（get と set だけで書いてあり、React に依存しない）
    AppContext.tsx      React での状態の置き場（logic と actions をつなぐだけ）
  hooks/useIsWide.ts    PC の並び（760px 以上）かどうか
  components/           枠の部品（上の帯、下のタブ、左の帯、右のメニュー、ミッションの行など）
  screens/              画面
  dialogs/Dialogs.tsx   重ねて出す確認（挑戦の確認、アカウント削除、チュートリアル、アンケート）
```

画面と担当の分けやすさを考え、画面は1つずつファイルに分けてある。

| 画面 | ファイル |
|---|---|
| ログイン（任意） | screens/LoginScreen.tsx |
| ホーム | screens/HomeScreen.tsx |
| ミッション一覧（ミッション／デイリーのタブ、ジャンルのタイル） | screens/MissionsScreen.tsx |
| ミッションの詳細・挑戦の入口 | screens/MissionDetail.tsx |
| 挑戦の確認（外のページを開く前） | dialogs/Dialogs.tsx の ConfirmOpenDialog |
| 達成の報告（照合・コード・URL・購入・ご意見・承認待ち） | screens/MissionReport.tsx |
| イベントカレンダー | screens/EventsScreen.tsx |
| ランキング／全員のランキング | screens/RankingScreen.tsx |
| マイページ | screens/MypageScreen.tsx |
| 報酬 | screens/RewardsScreen.tsx |
| アカウント管理 | screens/AccountScreen.tsx |
| 設定 | screens/SettingsScreen.tsx |
| お知らせ | screens/NoticesScreen.tsx |
| お問い合わせ | screens/ContactScreen.tsx |
| 運営の管理画面 | screens/AdminScreen.tsx |
| データ画面 | screens/DataScreen.tsx |

運営の管理画面とデータ画面は、ログイン画面の「運営アカウントでログイン（デモ）」で入ったときだけ、マイページに入口が出る。

### ほかの枠組みに移すとき

技術が変わってもそのまま持っていけるよう、次のように分けてある。

- 色と文字の大きさは `theme/tokens.css` の CSS 変数、見た目は `styles/app.css` の素のクラス。CSS-in-JS は使っていない。
- 計算（`logic/`）と押したときの動き（`state/actions.ts`）は React を使わない TypeScript である。`actions.ts` は「今の状態を読む関数」と「一部を書きかえる関数」を渡せば、どの枠組みでも動く。
- React に依存しているのは `state/AppContext.tsx`、`hooks/`、`components/`、`screens/`、`dialogs/` だけである。
- 画面の切りかえは状態の `view` で行い、ルーターは入れていない。URL で画面を分けたくなったら、`view` と URL を対応させればよい。

## 守っている決まり

- デジタル庁デザインシステム（DADS）に沿う。本文の文字は 15px、押せる所は 48px 以上（`--tap-min`）、文字と背景のコントラストは 3:1 以上。
- 色は Journal の配色（背景 `#fbeed0`、文字 `#1f2937`、茶 `#7c5236`、橙 `#9a4f04`）。
- アプリ名は「TOBIRAPOLIS応援アプリ（仮称）」、ポイントの呼び名は「応援ポイント」（`logic/constants.ts`）。
- 画面の文言は試作のまま変えていない。
- 秘密の値（キーやパスワード）は入れていない。

## 仮のデータの置き場所

すべて `src/data/mock/` にあり、ファイル名の頭に `mock_` を付けてある。各ファイルの `_note` に中身の説明がある。

| ファイル | 中身 |
|---|---|
| mock_missions.json | ミッション 21 件（デイリー、はじめの一歩、参加する、声を届ける、作る・手伝う、買って応援） |
| mock_events.json | 2026年11月の予定と、試作の「今日」（11/14） |
| mock_ranking.json | ランキングの上位の人、残りの人数を作る決まり、「あなた」の基準値 |
| mock_rewards.json | 報酬の節目（1,000〜20,000） |
| mock_notices.json | お知らせ 3 件と、管理画面から出す見本のお知らせ |
| mock_user.json | ログインした体（てい）の利用者（名前、ポイント、7日の推移、達成の履歴） |
| mock_stats.json | ホームの今月の達成、データ画面の数字、承認待ち、アンケートの選択肢 |

## まだつないでいないもの

- ログイン（X・Google・Discord）。押すとログインした体になるだけで、どこにも接続しない。
- データの保存。状態は画面を開いている間だけ持ち、再読み込みで最初に戻る。
- ミッションの照合（Xの記録、YouTube のコメント、コード、投稿の URL、Cluster の購入）。今は何を入れても通る。
- 承認（依頼の手伝い、紹介 URL）。シミュレーションのボタンで達成にしている。
- 入口リンク（`?ref=A〜D`）。読み取って画面の右下に出すだけで、記録やデータ画面の集計にはつないでいない。
- イベントカレンダーの月の切りかえと、公開カレンダー（Notion）への連携。
- お知らせの配信と通知、お問い合わせとご意見箱の送信先、イベントのコードの発行と照合。
- 運営の権限の確認（今は「運営アカウントでログイン（デモ）」で誰でも入れる）。
