import { useEffect, useState } from 'react';
import { WIDE_MIN_PX } from '../logic/constants';

const query = `(min-width: ${WIDE_MIN_PX}px)`;

/** 今この瞬間に PC の並びかどうか（押したときの動きで使う） */
export function isWideNow(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(query).matches;
}

/** PC の並び（横に広げた形）にするかどうか */
export function useIsWide(): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}
