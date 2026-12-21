import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
// null until configured: the app then saves in this browser only.
export const supabase = url && key ? createClient(url, key) : null;
