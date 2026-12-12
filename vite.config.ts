import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function isPublicSupabaseKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true

  const parts = key.split('.')
  if (parts.length !== 3 || parts.some((part) => !/^[\w-]+$/.test(part))) return false
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))?.role === 'anon'
  } catch {
    return false
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_')
    if (!url || !key) {
      throw new Error('本番ビルドには VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY が必要です。')
    }
    if (url !== url.trim() || URL.parse(url)?.protocol !== 'https:') {
      throw new Error('VITE_SUPABASE_URL には Supabase プロジェクトの HTTPS URL を設定してください。')
    }
    if (!isPublicSupabaseKey(key)) {
      throw new Error('VITE_SUPABASE_ANON_KEY には Supabase の公開用 publishable key または anon key を設定してください。')
    }
  }

  return {
    plugins: [react()],
    server: {
      proxy: { '/api/': 'http://127.0.0.1:8080' },
    },
  }
})
