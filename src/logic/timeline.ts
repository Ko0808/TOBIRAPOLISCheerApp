import type { AppState } from '../types';

export function myAchievementTotal(st: AppState) {
  return Object.values(st.count).reduce((total, count) => total + count, 0);
}
