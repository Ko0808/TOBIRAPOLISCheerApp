import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!!url !== !!key) throw new Error('Supabase URL と公開キーの両方を設定してください');
if (import.meta.env.PROD && (!url || !key)) {
  throw new Error('本番環境に Supabase URL と公開キーが設定されていません');
}

export const supabase = url && key ? createClient(url, key) : null;
