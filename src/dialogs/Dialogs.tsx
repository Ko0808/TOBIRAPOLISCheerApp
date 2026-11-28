// 重ねて出す確認：挑戦の確認（外のページを開く）、アカウント削除、チュートリアル、アンケート。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { mockStats } from '../data';
import { Modal } from '../components/parts';

/** 挑戦の確認：チャレンジを押したとき、外のページ（X・YouTube・Cluster）を開く前に出す */
export function ConfirmOpenDialog() {
  const { st, act, byId } = useApp();
  const m = st.confirmId ? byId[st.confirmId] : null;
  if (!m) return null;
  return (
    <Modal label="外のページを開く確認">
      <h2>{m.site}を開きます</h2>
      <p className="t-md">{m.site}のページ（アプリ）に移ります。済ませたら、このページに戻って達成を確かめてください。</p>
      <label className="row g10 t-md" style={{ minHeight: 'var(--tap-min)', cursor: 'pointer' }}>
        <input type="checkbox" checked={st.skipCheck} onChange={(e) => act.set({ skipCheck: e.target.checked })} style={{ width: 22, height: 22 }} />
        これ以降は確認しない
      </label>
      <div className="row g10">
        <button type="button" className="btn btn-lg btn-outline" style={{ flex: 1, fontWeight: 400 }} onClick={act.confirmCancel}>やめる</button>
        <a href={m.url} target="_blank" rel="noopener" className="btn btn-lg btn-primary" style={{ flex: 2, textDecoration: 'none' }} onClick={act.confirmGo}>開く</a>
      </div>
    </Modal>
  );
}

export function DeleteDialog() {
  const { st, act } = useApp();
  if (!st.delOpen) return null;
  return (
    <Modal role="alertdialog" label="アカウント削除の確認">
      <h2>アカウントを削除しますか？</h2>
      <p className="t-md">{POINT_NAME}、達成の履歴、連携の情報がすべて消え、元に戻せません。</p>
      <div className="row g10">
        <button type="button" className="btn btn-lg btn-outline" style={{ flex: 1, fontWeight: 400 }} onClick={() => act.set({ delOpen: false })}>やめる</button>
        <button type="button" className="btn btn-lg btn-danger" style={{ flex: 1 }} onClick={act.doDelete}>削除する</button>
      </div>
    </Modal>
  );
}

const tutPages = (p: string): [string, string][] => [
  [p + 'の仕組み', '応援、参加、手伝いをすると' + p + 'がたまります。' + p + 'は換金できません。'],
  ['デイリーとミッション', 'デイリーは毎日回数が戻る軽い応援です。ミッションは、イベント参加や手伝いなど' + p + 'の大きいものです。'],
  ['チャレンジのしかた', 'チャレンジを押すと公式のXやYouTubeなどが開きます。済ませたら戻って、照合するかコードを入れます。'],
  ['節目と報酬', '節目の数字に届くと報酬があります。20,000が目安の線で、届いた人を運営がTOBIRA NEKOを贈る候補にすることもできます。贈るかは運営が決めます。'],
];

export function TutorialDialog() {
  const { st, act } = useApp();
  if (st.tut < 0) return null;
  const [title, body] = tutPages(POINT_NAME)[st.tut];
  return (
    <Modal label="チュートリアル" wide={420}>
      <div className="t-sm t-sub" style={{ letterSpacing: '0.08em' }}>チュートリアル　{st.tut + 1} / 4</div>
      <h2 style={{ fontSize: 'var(--fs-2xl)', lineHeight: 1.5 }}>{title}</h2>
      <p>{body}</p>
      <div className="row g10">
        <button type="button" className="btn btn-lg btn-outline" style={{ flex: 1, fontWeight: 400 }} onClick={act.tutSkip}>スキップ</button>
        <button type="button" className="btn btn-lg btn-primary" style={{ flex: 2 }} onClick={act.tutNext}>{st.tut === 3 ? '終わってアンケートへ' : '次へ'}</button>
      </div>
    </Modal>
  );
}

export function SurveyDialog() {
  const { st, act } = useApp();
  if (!st.survey) return null;
  const chips = (list: string[], field: 'genres' | 'wheres') => (
    <div className="row g8" style={{ flexWrap: 'wrap' }}>
      {list.map((g) => (
        <button key={g} type="button" className="pill" aria-pressed={!!st[field][g]} onClick={() => act.toggleChip(field, g)}>{g}</button>
      ))}
    </div>
  );
  return (
    <Modal label="アンケート" wide={460}>
      <h2 style={{ fontSize: 'var(--fs-2xl)' }}>アンケート（任意）</h2>
      <p className="t-md t-sub">答えると +100{POINT_NAME}。答えは集計にだけ使います。</p>
      <fieldset className="stack g8" style={{ border: 'none', margin: 0, padding: 0 }}>
        <legend className="t-bold" style={{ marginBottom: 8 }}>好きなジャンル（いくつでも）</legend>
        {chips(mockStats.survey.genres, 'genres')}
      </fieldset>
      <fieldset className="stack g8" style={{ border: 'none', margin: 0, padding: 0 }}>
        <legend className="t-bold" style={{ marginBottom: 8 }}>どこで知りましたか（いくつでも）</legend>
        {chips(mockStats.survey.wheres, 'wheres')}
      </fieldset>
      <div className="row g10">
        <button type="button" className="btn btn-lg btn-outline" style={{ flex: 1, fontWeight: 400 }} onClick={act.surveySkip}>答えない</button>
        <button type="button" className="btn btn-lg btn-primary" style={{ flex: 2 }} onClick={act.surveySend}>答える</button>
      </div>
    </Modal>
  );
}
