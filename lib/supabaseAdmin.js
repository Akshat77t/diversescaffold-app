import { createClient } from "@supabase/supabase-js";

// SERVER-ONLY client. Uses the service role key, which bypasses RLS entirely.
// This is the only code path allowed to read/write final_system_prompt and to
// create participant rows (there is deliberately no INSERT policy for
// participants -- enrolment must go through the server).
//
// Importing this into any client-side file would leak the service role key.
// Only import it inside pages/api/* route handlers.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);