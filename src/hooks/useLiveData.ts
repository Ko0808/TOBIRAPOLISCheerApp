import { useEffect, useState } from 'react';

export function useLiveData<T>(load: () => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ load: typeof load; revision: number; data: T | undefined; error: boolean }>();
  useEffect(() => {
    let current = true;
    void load().then(
      (data) => { if (current) setResult({ load, revision, data, error: false }); },
      () => { if (current) setResult({ load, revision, data: undefined, error: true }); },
    );
    return () => { current = false; };
  }, [load, revision]);
  const value = result?.load === load && result.revision === revision ? result : undefined;
  return {
    data: value?.data,
    status: value ? value.error ? 'error' as const : 'ready' as const : 'loading' as const,
    reload: () => setRevision((value) => value + 1),
  };
}
