import { supabase } from './client';
import { createAdminApi } from './admin-api';

export const adminApi = supabase ? createAdminApi(supabase) : null;
