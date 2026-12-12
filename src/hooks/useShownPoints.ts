// 子猫がまだ箱に届いていない分を引いた、表示用の応援ポイント
import { useSyncExternalStore } from 'react';
import { kittenBus } from '../logic/kitten';

export function useShownPoints(pt: number) {
  const held = useSyncExternalStore(kittenBus.subscribe, kittenBus.held, () => 0);
  return Math.max(0, pt - held);
}
