import { createClient, type SupabaseClient } from "@supabase/supabase-js";
let client: SupabaseClient | undefined;
export function authClient() {
  if (!client) client = createClient("https://aevxrthqstdorlizpmzl.supabase.co", "sb_publishable_gdVP9JA8LNTGJtSIUa81Ng_SUyrqW4R", { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
  return client;
}
export const callbackUrl = "https://vexscan.github.io/auth/callback";
