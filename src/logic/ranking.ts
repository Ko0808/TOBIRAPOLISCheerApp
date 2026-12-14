import type { AppState, Mission } from '../types';
import type { TitleRule } from '../supabase/content';
import { fmt } from './format';

export function rewardLines(points: number, rules: TitleRule[]) {
  const thresholds = rules.filter((rule) => rule.metric === 'points').sort((a, b) => a.threshold - b.threshold);
  const next = thresholds.find((rule) => points < rule.threshold);
  const last = thresholds.at(-1)?.threshold ?? 0;
  const remaining = next ? fmt(next.threshold - points) : '';
  return {
    nextLineText: next ? fmt(next.threshold) + 'まで あと' + remaining : last ? 'すべて取得済み' : '',
    nextLineShort: next ? 'あと' + remaining : '',
    barW: last > 0 ? Math.round(Math.min(1, points / last) * 100) + '%' : '0%',
  };
}

export function titleList(st: AppState, catalog: Mission[], rules: TitleRule[]) {
  const categories = new Map(catalog.map((mission) => [mission.id, mission.cat]));
  const counts = new Map<string, number>();
  let thanks = 0;
  if (st.logged) {
    for (const [id, n] of Object.entries(st.count)) {
      const help = id.startsWith('help_');
      if (help) thanks += n;
      const category = help ? 'make' : categories.get(id);
      if (category) counts.set(category, (counts.get(category) ?? 0) + n);
    }
  }
  const activeCategories = new Set(catalog.filter((mission) => !mission.archived).map((mission) => mission.cat));
  const list = rules.flatMap((rule) => {
    const have = !st.logged ? 0 : rule.metric === 'points' ? st.pt : rule.metric === 'thanks' ? thanks : counts.get(rule.category ?? '') ?? 0;
    const got = have >= rule.threshold;
    if (rule.metric === 'category' && !got && rule.category && !activeCategories.has(rule.category)) return [];
    const progText = got ? '取得済み' : rule.metric === 'points' ? 'あと ' + fmt(rule.threshold - have) : have + ' / ' + rule.threshold;
    return [{ id: rule.id, name: rule.name, how: rule.description, got, progText, w: Math.round(Math.min(1, have / rule.threshold) * 100) + '%' }];
  });
  return { list, current: list.filter((rule) => rule.got).at(-1) ?? null };
}
