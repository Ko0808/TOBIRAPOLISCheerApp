import { supabase } from './client';
import { createAdminApi } from './admin-api';

/** Supabase につながっているときだけ使える（仮データの画面では null） */
export const adminApi = supabase ? createAdminApi(supabase) : null;
