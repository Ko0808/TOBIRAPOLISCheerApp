// 上の帯。スマホではポイント、PC では画面の名前を出す。
import { useApp } from '../state/AppContext';
import { APP_NAME_SHORT, PAGE_TITLES, POINT_NAME } from '../logic/constants';
import { fmt } from '../logic/format';
import { mockNotices } from '../data';
import { Icon } from './Icon';
import { Bar } from './parts';
import { useShownPoints } from '../hooks/useShownPoints';
import { rewardLines } from '../logic/ranking';
import { supabase } from '../supabase/client';

export function Header() {
  const { st, act, wide, start } = useApp();
  const unread = st.readAll ? 0 : supabase ? st.notices.length + st.helpNotifications.length : mockNotices.notices.length + (st.extraNotice ? 1 : 0);
  const showStart = st.logged && !st.connected && !start.clear && ['home', 'missions', 'detail', 'ranking', 'mypage', 'events'].includes(st.view);
  const shownPt = useShownPoints(st.pt);
  const shown = rewardLines(shownPt);   // 子猫がマイページに届いたところで増える
  const pointText = st.pointsStatus === 'ready' ? fmt(shownPt) : '—';
  const ring = `conic-gradient(var(--c-accent) 0 ${Math.round((start.done / start.total) * 360)}deg, var(--c-track) 0)`;
  return (
    <header className="hdr">
      {!wide && (
        st.logged ? (
          // 押せる所を 48px 以上にするため、「TOBIRAPOLIS」の行もボタンの中に入れている
          <button type="button" className="hdr-pt grow" onClick={() => act.go('rewards')} aria-label={pointText + POINT_NAME + '　報酬を見る'}>
            <span className="t-brand" aria-hidden="true">TOBIRAPOLIS</span>
            <span className="row g6 t-nowrap" style={{ alignItems: 'baseline' }}>
              <span className="hdr-pt-num">{pointText}</span>
              <span className="hdr-pt-name">{POINT_NAME}</span>
            </span>
            <Bar w={shown.barW} thin />
          </button>
        ) : (
          <div className="grow stack g2">
            <span className="t-brand">TOBIRAPOLIS</span>
            <span className="t-bold t-nowrap" style={{ fontSize: 'var(--fs-input)', letterSpacing: '0.02em' }}>{APP_NAME_SHORT}</span>
          </div>
        )
      )}
      {wide && <div className="hdr-title">{PAGE_TITLES[st.view]}</div>}
      {!st.logged && st.view !== 'login' && <button type="button" className="btn hdr-login" style={{ padding: '0 14px' }} onClick={act.goLogin}>ログイン</button>}
      {showStart && st.startMin && (
        <button type="button" className="btn start-mini" onClick={act.toggleStartBar} aria-label={'はじめの一歩 ' + start.done + '/' + start.total + '　押すと広げます'}>
          <span className="start-ring" style={{ background: ring }}><span /></span>
          <span>{(wide ? 'はじめの一歩 ' : '') + start.done + '/' + start.total}</span>
        </button>
      )}
      <button type="button" className="btn btn-icon bell" onClick={act.goNotices} aria-label={unread > 0 ? 'お知らせ（未読' + unread + '件）' : 'お知らせ'}>
        <Icon name="bell" color="var(--c-icon)" />
        {unread > 0 && <span className="bell-badge" aria-hidden="true">{unread}</span>}
      </button>
      <button
        type="button"
        className="btn btn-icon"
        onClick={act.toggleDrawer}
        aria-label={st.drawer ? 'メニューを閉じる' : 'メニューを開く'}
        aria-expanded={st.drawer}
        style={{ background: st.drawer ? 'var(--c-hdr-btn-on)' : 'transparent' }}
      >
        <Icon name={st.drawer ? 'close' : 'menu'} color="var(--c-icon)" />
      </button>
    </header>
  );
}
