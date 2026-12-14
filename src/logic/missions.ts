import type { AppState, MissionView, Mission } from '../types';
import { CAT_LABELS } from './constants';
import { fmt } from './format';

export function decorate(mission: Mission, st: AppState, achievementCount: number | null = null): MissionView {
  const NEW_PERIOD_MS = 7 * 86400000;
  const help = mission.kind === 'approve';
  const done = !help && Boolean(st.count[mission.id]);
  const started = !done && !mission.archived && Boolean(st.stage[mission.id]);
  const showChallenge = !done && !started && !mission.archived && (!help || !st.logged);
  return {
    ...mission,
    flow: help ? 'help' : mission.kind as 'code' | 'link' | 'url' | 'form',
    catLabel: CAT_LABELS[mission.cat],
    ptShow: help ? '承認後にポイント付与' : '+' + fmt(mission.pt) + 'ポイント',
    progText: done ? '1 / 1' : '0 / 1',
    progW: done ? '100%' : '0%',
    isFull: done,
    isStarted: started,
    needLogin: !st.logged,
    isNewShown: mission.publishedAt !== null && Date.now() - mission.publishedAt < NEW_PERIOD_MS && !st.seen[mission.id] && !mission.archived,
    showChallenge,
    challengeLabel: help ? 'ログインして申請' : !st.logged ? 'ログインしてチャレンジ'
      : mission.kind === 'link' ? 'リンクを開く' : mission.kind === 'url' ? 'URLを貼る' : mission.kind === 'form' ? 'ご意見を書く' : 'コードを入力する',
    statusText: done ? '達成' : help ? (st.logged ? '申請受付中' : 'ログインして申請')
      : started ? 'チャレンジ中' : st.logged ? '未達成' : 'ログインで挑戦',
    statusTone: done ? 'ok' : started ? 'point' : 'sub',
    needCode: started && !help,
    achievementCount,
  };
}

export function listMissions(all: MissionView[], st: AppState) {
  const filtered = all.filter((mission) => st.filter === 'all' || st.filter === mission.cat);
  const main = filtered.filter((mission) => !mission.isFull);
  if (st.sort === 'pt') main.sort((a, b) => Number(b.flow !== 'help') * b.pt - Number(a.flow !== 'help') * a.pt);
  if (st.sort === 'popular') main.sort((a, b) => (b.achievementCount ?? 0) - (a.achievementCount ?? 0));
  if (st.sort === 'new') main.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
  return { main, done: filtered.filter((mission) => mission.isFull) };
}
