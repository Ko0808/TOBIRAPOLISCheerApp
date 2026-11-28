// お問い合わせ（右上のメニュー）。送っても、まだどこにも届かない。
import { useApp } from '../state/AppContext';

export function ContactScreen() {
  const { act } = useApp();
  return (
    <div className="stack g14 w-640">
      <p className="t-sub">ログインできない、ポイントが付かないなど、困ったことを運営に伝える窓口です。返事が届きます。</p>
      <label htmlFor="contact-body" className="label">お問い合わせの内容</label>
      <textarea id="contact-body" rows={5} className="textarea" />
      <button type="button" className="btn btn-primary self-start" style={{ padding: '0 28px', fontSize: 'var(--fs-body)' }} onClick={() => act.set({ toast: 'お問い合わせを送りました（シミュレーション）' })}>送る</button>
      <p className="t-sm t-sub">運営への要望や感想は、ミッションの「ご意見箱」からも送れます。</p>
    </div>
  );
}
