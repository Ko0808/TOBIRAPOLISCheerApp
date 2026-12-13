// ミッションの見え方を状態から計算する。React に依存しない（ほかの枠組みにも移せる）。
import type { AppState, Mission, MissionView } from '../types';
import { CAT_LABELS } from './constants';
import { fmt } from './format';
import { supabase } from '../supabase/client';

/** Supabase の missions にあって、コードで達成できるミッション */
export const SUPABASE_CODE_MISSIONS = new Set(['j_ev', 'j_live', 'j_moku', 'v_q']);

/** 一覧・詳細・操作で共有する、この接続先でのミッションの進め方。 */
function missionFlow(m: Mission, connected: boolean): MissionView['flow'] {
  if (!connected) return 'demo';
  if (supabase && m.id === 'm_help') return 'help';
  if (m.kind === 'code' && (supabase ? SUPABASE_CODE_MISSIONS.has(m.id) : m.id === 'j_ev')) return 'code';
  return 'unavailable';
}

/** Xの投稿画面のURLを組み立てる（xPostText がある物だけ） */
export function missionUrl(m: Mission): string {
  if (m.xPostText) return 'https://x.com/intent/post?hashtags=TOBIRAPOLIS&text=' + encodeURIComponent(m.xPostText);
  return m.url;
}

export function startProgress(all: Mission[], st: AppState) {
  const list = all.filter((m) => m.cat === 'start');
  const done = list.filter((m) => (st.count[m.id] || 0) >= m.limit).length;
  const next = list.find((m) => (st.count[m.id] || 0) < m.limit) || null;
  return { list, done, total: list.length, clear: done === list.length, next };
}

export function decorate(m: Mission, st: AppState, startClear: boolean): MissionView {
  const logged = st.logged;
  const cnt = st.count[m.id] || 0;
  const sg = st.stage[m.id] || '';
  const daily = m.cat === 'daily';
  const full = !m.repeat && cnt >= m.limit;
  const flow = missionFlow(m, st.connected);
  const locked = flow === 'demo' && logged && m.cat === 'make' && !startClear;
  const needX = flow === 'demo' && logged && m.kind === 'xcount' && !st.linked.X && st.via !== 'X';
  const canChallenge = (flow === 'demo' || flow === 'code') && !full && !locked;
  const started = canChallenge && sg !== '';
  const statusText = flow === 'unavailable' ? '準備中'
    : flow === 'help' ? (logged ? '申請受付中' : 'ログインして申請')
    : !logged ? 'ログインで挑戦'
    : locked ? '未開放'
    : full ? '達成'
    : started ? 'チャレンジ中'
    : needX ? 'X連携が必要' : '未達成';
  const url = missionUrl(m);
  const rate = m.rate || 0;
  const k = m.kind;
  return {
    ...m,
    flow,
    url,
    catLabel: CAT_LABELS[m.cat],
    ptLabel: m.repeat ? '購入額の' + Math.round(rate * 100) + '%' : fmt(m.pt),
    ptShow: m.repeat ? '払った額の' + Math.round(rate * 100) + '%を還元' : '+' + fmt(m.pt) + 'ポイント',
    shortTitle: m.short || m.title,
    limitText: m.repeat ? '何回でも' : daily ? '1日' + m.limit + '回まで' : m.monthly ? '月に1回まで' : '1回だけ',
    nText: m.n + '回',
    progText: m.repeat ? 'これまで ' + cnt + '回' : cnt + ' / ' + m.limit,
    progW: m.repeat ? (cnt ? '100%' : '0%') : Math.round((Math.min(cnt, m.limit) / m.limit) * 100) + '%',
    isFull: full,
    locked,
    isStarted: started,
    needX: needX && !full,
    needLogin: !logged,
    isNewShown: !!m.isNew && !st.seen[m.id],
    hasPeriod: !!m.period && flow !== 'code',
    showChallenge: canChallenge && !started,
    challengeLabel: !logged ? 'ログインしてチャレンジ' : flow === 'code' ? 'コードを入力する' : needX ? 'Xを連携してからチャレンジ' : url ? 'チャレンジ（' + m.site + 'を開く）' : 'チャレンジ',
    needCheck: started && (k === 'check' || k === 'xcount'),
    needCode: started && k === 'code',
    needUrl: started && k === 'url',
    needApprove: started && k === 'approve',
    needText: started && k === 'text',
    needBuy: started && k === 'buy',
    checkLabel: k === 'xcount' ? 'Xと照合する' : '達成を確かめる',
    checkNote: k === 'xcount'
      ? '本番では、連携したXの記録から今日の件数を数えます。シミュレーションでは' + m.step + '件見つかったことにします。'
      : m.site + 'で済ませたら押してください。',
    nextLabel: k === 'code' ? 'コードを入れる' : k === 'url' ? 'URLを送る' : k === 'approve' ? '承認待ち' : k === 'xcount' ? 'Xと照合' : k === 'text' ? '書いて送る' : k === 'buy' ? '購入を送る' : '確かめる',
    fullText: daily ? '今日はここまで達成。明日また挑戦できます' : m.monthly ? '今月は達成しました。来月また送れます' : '達成しました',
    statusText,
    statusTone: full ? 'ok' : started || needX ? 'point' : 'sub',
    isDoneCard: full && !daily,
    countText: daily ? '今日 ' + cnt + '/' + m.limit + '回' : '',
    isDaily: daily,
  };
}

/** ミッション一覧の並べ方と絞り込み */
export function listMissions(all: MissionView[], st: AppState) {
  const pass = (m: MissionView) => st.filter === 'all' || (st.filter === 'limit' ? m.hasPeriod : m.cat === st.filter);
  const daily = all.filter((m) => m.isDaily);
  let dDone = 0;
  let dMax = 0;
  daily.forEach((m) => { dDone += Math.min(st.count[m.id] || 0, m.limit); dMax += m.limit; });
  const main = all.filter((m) => !m.isDaily && !m.isFull && pass(m));
  if (st.sort === 'pt') main.sort((a, b) => b.pt - a.pt);
  else if (st.sort === 'popular') main.sort((a, b) => b.n - a.n);
  else if (st.sort === 'new') main.sort((a, b) => (b.added || 0) - (a.added || 0) || a.order - b.order);
  else main.sort((a, b) => (a.locked ? 1 : 0) - (b.locked ? 1 : 0) || (b.hasPeriod ? 1 : 0) - (a.hasPeriod ? 1 : 0) || a.order - b.order);
  const done = all.filter((m) => !m.isDaily && m.isFull && pass(m));
  return {
    daily, dailyDone: dDone, dailyMax: dMax, main, done,
    achCount: all.filter((m) => !m.isDaily && m.isFull).length,
    notCount: all.filter((m) => !m.isDaily && !m.isFull).length,
  };
}
