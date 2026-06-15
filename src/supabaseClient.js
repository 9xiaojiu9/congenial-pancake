import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://hfpiovazhlybyanxmtut.supabase.co'; // 你的 Project URL
const supabaseAnonKey = 'sb_publishable_FuPdgHlA3Pv8w2663XyTcg_vZWgXuI4'; // 你的可发布密钥

export const supabase = createClient(supabaseUrl, supabaseAnonKey);