import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Capture OAuth errors before the client processes the callback URL.
const callbackUrl = new URL(window.location.href);
const callbackHash = new URLSearchParams(callbackUrl.hash.slice(1));
export const oauthCallbackError = sessionStorage.getItem('tobira.oauthPending') === '1'
  ? callbackUrl.searchParams.get('error_code') || callbackHash.get('error_code')
  : null;
if (oauthCallbackError) {
  for (const name of ['error', 'error_code', 'error_description']) callbackUrl.searchParams.delete(name);
  if (callbackHash.has('error_code')) callbackUrl.hash = '';
  window.history.replaceState(window.history.state, '', callbackUrl.pathname + callbackUrl.search + callbackUrl.hash);
}

if (!!url !== !!key) throw new Error('Supabase URL と公開キーの両方を設定してください');
if (import.meta.env.PROD && (!url || !key)) {
  throw new Error('本番環境に Supabase URL と公開キーが設定されていません');
}

export const supabase = url && key ? createClient(url, key) : null;
