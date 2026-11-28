// 小さな部品。見た目は styles/app.css のクラスで決まる。
import type { ReactNode } from 'react';

export function Bar({ w, accent, thin }: { w: string; accent?: boolean; thin?: boolean }) {
  return (
    <span className={'bar' + (accent ? ' accent' : '') + (thin ? ' thin' : '')} style={{ display: 'block' }}>
      <span style={{ width: w }} />
    </span>
  );
}

export function BackButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" className="btn btn-back" onClick={onClick}>‹ {children}</button>;
}

export interface TabDef<K extends string> { key: K; label: string }

export function Tabs<K extends string>({ label, tabs, value, onPick, pill }: { label: string; tabs: TabDef<K>[]; value: K; onPick: (k: K) => void; pill?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className={pill ? 'row g6' : 'tabs'}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} className={pill ? 'pill' : 'tab'} onClick={() => onPick(t.key)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ role = 'dialog', label, children, wide }: { role?: 'dialog' | 'alertdialog'; label: string; children: ReactNode; wide?: number }) {
  return (
    <div className="modal">
      <div role={role} aria-modal="true" aria-label={label} className="modal-box" style={wide ? { maxWidth: wide } : undefined}>
        {children}
      </div>
    </div>
  );
}
