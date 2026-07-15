import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { synthesizeProfile } from "../../lib/synthesize";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { participantId } = req.body || {};
  if (!participantId) return res.status(400).json({ error: "Missing participantId" });

  // Always check first -- return existing profile if already synthesised.
  const { data: existingProfile } = await supabaseAdmin
    .from("profiles")
    .select("generated_profile_text, final_profile_text")
    .eq("participant_id", participantId)
    .maybeSingle();

  if (existingProfile) {
    return res.status(200).json({
      profileText: existingProfile.final_profile_text || existingProfile.generated_profile_text,
    });
  }

  const { data: q, error: qErr } = await supabaseAdmin
    .from("questionnaire_responses")
    .select("*")
    .eq("participant_id", participantId)
    .maybeSingle();

  if (qErr || !q) return res.status(400).json({ error: "Questionnaire not found for participant" });

  let result;
  try {
    result = await synthesizeProfile(q);
  } catch (e) {
    return res.status(502).json({ error: `Synthesis failed: ${e.message}` });
  }

  // Use upsert instead of insert to handle race conditions.
  const { error: insErr } = await supabaseAdmin.from("profiles").upsert(
    {
      participant_id: participantId,
      generated_profile_text: result.profile_text,
      generated_system_prompt: result.system_prompt,
      final_profile_text: result.profile_text,
      final_system_prompt: result.system_prompt,
    },
    { onConflict: "participant_id" }
  );

  if (insErr) return res.status(500).json({ error: `Profile store failed: ${insErr.message}` });

  return res.status(200).json({ profileText: result.profile_text });
}