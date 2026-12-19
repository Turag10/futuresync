import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

/** true when both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are provided */
export const supabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

/**
 * Supabase client — only valid when `supabaseConfigured` is true.
 * Always check before calling methods.
 */
export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
