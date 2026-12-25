import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

function isValidSupabaseConfig(url: string, key: string): boolean {
  if (!url || !key) return false;
  if (url.includes("your-project") || url.includes("placeholder")) return false;
  if (key.startsWith("your_") || key.includes("placeholder")) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/** true only when real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are provided */
export const supabaseConfigured = isValidSupabaseConfig(supabaseUrl, supabaseAnonKey);

/**
 * Supabase client — only valid when `supabaseConfigured` is true.
 * Always check before calling methods.
 */
export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
