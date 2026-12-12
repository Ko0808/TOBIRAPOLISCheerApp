// お知らせ（右上のベル）。
import { useApp } from '../state/AppContext';
import { POINT_NAME } from '../logic/constants';
import { mockNotices } from '../data';

export function NoticesScreen() {
  const { st } = useApp();
  const list = st.extraNotice ? [{ ...mockNotices.extra, title: st.noticeTitle, body: st.noticeBody }, ...mockNotices.notices] : mockNotices.notices;
  return (
    <div className="stack g10 w-760">
      {list.map((n) => (
        <div key={n.date + n.title} className="card stack g4 pad">
          <div className="row g10 t-sm"><span className="t-sub">{n.date}</span><span className="t-bold t-link" style={{ letterSpacing: '0.06em' }}>{n.kind}</span></div>
          <div className="t-bold">{n.title}</div>
          <div className="t-md t-sub">{n.body.replace('{pname}', POINT_NAME)}</div>
        </div>
      ))}
    </div>
  );
}
