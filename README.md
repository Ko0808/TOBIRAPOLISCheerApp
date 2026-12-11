# TOBIRAPOLIS応援アプリ（仮称）

Claude Design で作った試作の画面（下書き8）を、Vite＋React＋TypeScript で書き直した土台である。
データはまだつないでおらず、ミッションや人数はすべて仮のデータを表示している。

## 起動のしかた（自分のPCの localhost で動かす）

### 1. 用意するもの

- Node.js 20.19 以上、または 22.12 以上。迷ったら公式サイト https://nodejs.org/ の LTS 版を入れる。20.18 以下では Vite 8 が動かない。
- Git（clone するとき）。

入ったかどうかは、ターミナル（Windows は PowerShell かコマンドプロンプト、Mac はターミナル）で確かめる。

```bash
node -v   # v20.19.0 以上か v22.12.0 以上なら良い
npm -v
git --version
```

### 2. 手元に持ってくる（初回だけ）

```bash
git clone https://github.com/Ko0808/TOBIRAPOLISCheerApp.git
cd TOBIRAPOLISCheerApp
npm install
```

2回目からは、フォルダの中で `git pull` してから `npm install` をする（部品が増えていたときのため）。

### 3. 起動する

```bash
npm run dev
```

ターミナルに出た `http://localhost:5173/` をブラウザで開く。止めるときはターミナルで Ctrl+C を押す。ファイルを書きかえると、ブラウザの画面はひとりでに変わる。

### 4. うまくいかないとき

- `npm` が見つからないと出る。Node.js を入れたあと、ターミナルを開き直す。
- Windows の PowerShell で「スクリプトの実行が無効」と出る。コマンドプロンプトで同じことをするか、`npm.cmd install` `npm.cmd run dev` と打つ。
- 5173 が使われていると、Vite がひとりでに 5174 などに変える。ターミナルに出た番号を開く。
- `npm install` で止まる。`node -v` が上の版より古くないか確かめる。

### 5. Supabase をつないだあと（まだ要らない）

鍵の値は GitHub に上げない。値の無い見本 `.env.example` を `.env.local` という名前で写し、値を書き入れる。`.env.local` は `.gitignore` の `*.local` で上がらない。値はマスターから別の道（GitHub 以外）で受け取る。

```bash
cp .env.example .env.local      # Mac
copy .env.example .env.local    # Windows のコマンドプロンプト
```

`.env.local` を書きかえたら、`npm run dev` を止めて起動し直す。今の土台（仮データの画面）は `.env.local` が無くても動く。

### そのほかのコマンド

```bash
npm run build    # 本番用に組み立てる（型の確認も兼ねる）。結果は dist/ に出る
npm run preview  # 組み立てた物を手元で確かめる
npm run lint     # oxlint で書き方を確かめる
```

入口リンクのパラメータを試すときは、`http://localhost:5173/?ref=A` のように開く。読み取った値が画面の右下に小さく出る。

Firebase ログイン、会場コードの加点、マイページの残高をローカルで確認するには、[Firebaseエミュレーターでの起動手順](server/README.md)を参照。通常の起動では下記の試作データを使う。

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
| ログイン（任意、Google だけ） | screens/LoginScreen.tsx |
| ホーム | screens/HomeScreen.tsx |
| ミッション一覧（ミッション／デイリーのタブ、ジャンルのタイル。タイルはホイールでも左右に動く） | screens/MissionsScreen.tsx |
| ミッションの詳細・挑戦の入口 | screens/MissionDetail.tsx |
| 挑戦の確認（外のページを開く前） | dialogs/Dialogs.tsx の ConfirmOpenDialog |
| 達成の報告（照合・コード・URL・購入・ご意見・承認待ち） | screens/MissionReport.tsx |
| イベントカレンダー | screens/EventsScreen.tsx |
| ランキング／全員のランキング | screens/RankingScreen.tsx |
| マイページ | screens/MypageScreen.tsx |
| 報酬（節目と称号） | screens/RewardsScreen.tsx |
| アカウント管理 | screens/AccountScreen.tsx |
| 設定 | screens/SettingsScreen.tsx |
| お知らせ | screens/NoticesScreen.tsx |
| お問い合わせ | screens/ContactScreen.tsx |
| 管理画面（概要、参加者一覧、お礼の承認、コードとお知らせ） | screens/AdminScreen.tsx |
| データ画面 | screens/DataScreen.tsx |

管理画面とデータ画面は、ログイン画面の「管理者としてログイン（デモ）」で入ったときだけ見られる。管理者のときは、メニューのマイページの下（スマホは下のタブの右端）に「管理」のタブが増える。データ画面へは管理画面の概要から入る。本番では、このデモの入口を外し、管理者名簿（Supabase の admins）に載っている人にだけ出す。

PC の左のメニューは、上のボタンでアイコンだけの細い帯にたためる（次に開いたときも同じ状態になる）。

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
- 画面の文言は試作のままを基本とし、12-10 にログイン、管理画面、報酬（称号）まわりだけ直した。
- 秘密の値（キーやパスワード）は入れていない。

## 仮のデータの置き場所

すべて `src/data/mock/` にあり、ファイル名の頭に `mock_` を付けてある。各ファイルの `_note` に中身の説明がある。

| ファイル | 中身 |
|---|---|
| mock_missions.json | ミッション 21 件（デイリー、はじめの一歩、参加する、声を届ける、作る・手伝う、買って応援） |
| mock_events.json | 2026年11月の予定と、試作の「今日」（11/14） |
| mock_ranking.json | ランキングの上位の人、残りの人数を作る決まり、「あなた」の基準値 |
| mock_rewards.json | 報酬の節目（1,000〜20,000）と称号の案 7 つ（TOBIRA NEKO は外した） |
| mock_notices.json | お知らせ 3 件と、管理画面から出す見本のお知らせ |
| mock_user.json | ログインした体（てい）の利用者（名前、ポイント、7日の推移、達成の履歴、称号の計算に使うジャンル別の回数） |
| mock_stats.json | ホームの今月の達成、データ画面の数字、アンケートの選択肢 |
| mock_admin.json | 管理画面のデモ（開いた人、仮IDとGoogleでつないだ人、入口 A〜D ごとの人数、参加者一覧、お礼の承認待ち） |

## まだつないでいないもの

- Google ログイン（仮IDから Google への引き継ぎを含む）。押すとログインした体になるだけで、どこにも接続しない。X と Discord ではログインしない。
- データの保存。状態は画面を開いている間だけ持ち、再読み込みで最初に戻る。
- ミッションの照合（Xの記録、YouTube のコメント、コード、投稿の URL、Cluster の購入）。今は何を入れても通る。
- 承認（依頼の手伝い、紹介 URL）。シミュレーションのボタンで達成にしている。
- 入口リンク（`?ref=A〜D`）。読み取って画面の右下に出すだけで、記録やデータ画面の集計にはつないでいない。
- イベントカレンダーの月の切りかえと、公開カレンダー（Notion）への連携。
- お知らせの配信と通知、お問い合わせとご意見箱の送信先、イベントのコードの発行と照合。
- 管理者の確認（今は「管理者としてログイン（デモ）」で誰でも入れる）。管理画面の数字と参加者一覧はすべて仮。
