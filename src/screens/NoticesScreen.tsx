// お知らせ（右上のベル）。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { mockNotices } from '../data';
import { supabase } from '../supabase/client';

export function NoticesScreen() {
  const { st } = useApp();
  const list = supabase ? st.notices.map((n) => ({ date: new Date(n.createdAt).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' }), kind: 'お知らせ', title: n.title, body: n.body })) : st.extraNotice ? [{ ...mockNotices.extra, title: st.noticeTitle, body: st.noticeBody }, ...mockNotices.notices] : mockNotices.notices;
  return (
    <div className="stack g10 w-760">
      {supabase && st.noticesStatus === 'loading' && <p role="status">お知らせを読み込んでいます…</p>}
      {supabase && st.noticesStatus === 'error' && <p role="alert">お知らせを取得できませんでした。ページを再読み込みしてください。</p>}
      {supabase && st.logged && st.helpNotificationsStatus === 'error' && <p role="alert">お礼を取得できませんでした。ページを再読み込みしてください。</p>}
      {supabase && st.helpNotifications.map((n) => <div key={n.id} className="card stack g4 pad">
        <div className="row g10 t-sm"><span className="t-sub">{new Date(n.approvedAt).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' })}</span><span className="t-bold t-link">お礼</span></div>
        <div className="t-bold">手伝いが承認されました（+{n.points} {POINT_NAME}）</div><div className="t-md t-sub">{n.thanks}</div>
      </div>)}
      {supabase && st.noticesStatus === 'ready' && st.helpNotificationsStatus === 'ready' && list.length === 0 && st.helpNotifications.length === 0 && <p>お知らせはまだありません。</p>}
      {list.map((n) => (
        <div key={n.date + n.title} className="card stack g4 pad">
          <div className="row g10 t-sm"><span className="t-sub">{n.date}</span><span className="t-bold t-link" style={{ letterSpacing: '0.06em' }}>{n.kind}</span></div>
          <div className="t-bold">{n.title}</div>
          <div className="t-md t-sub" style={{ whiteSpace: 'pre-wrap' }}>{n.body.replace('{pname}', POINT_NAME)}</div>
        </div>
      ))}
    </div>
  );
}
