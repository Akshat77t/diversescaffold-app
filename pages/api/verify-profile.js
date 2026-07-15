import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { synthesizeProfile } from "../../lib/synthesize";

// POST /api/verify-profile
// Body: { participantId, finalProfileText, verificationStartedAt, verificationEndedAt, editsMade }
//
// Saves the verified profile. If the participant made edits, re-synthesises
// the system prompt from the edited profile text so the downstream feedback
// call reflects their corrections.

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { participantId, finalProfileText, verificationStartedAt, verificationEndedAt, editsMade } = req.body || {};
  if (!participantId || !finalProfileText) return res.status(400).json({ error: "Missing required fields" });

  // Load the current profile to get the original system prompt.
  const { data: profile, error: profErr } = await supabaseAdmin
    .from("profiles")
    .select("generated_system_prompt, generated_profile_text")
    .eq("participant_id", participantId)
    .maybeSingle();

  if (profErr || !profile) return res.status(400).json({ error: "Profile not found" });

  // If edits were made, load the questionnaire and re-synthesise with the
  // corrected profile text injected, so the system prompt reflects corrections.
  let finalSystemPrompt = profile.generated_system_prompt;

  if (editsMade > 0) {
    try {
      const { data: q } = await supabaseAdmin
        .from("questionnaire_responses")
        .select("*")
        .eq("participant_id", participantId)
        .maybeSingle();

      if (q) {
        // Re-synthesise with the corrected profile as additional context.
        const reSynth = await synthesizeProfile({
          ...q,
          item_1_freewrite: q.item_1_freewrite,
          _corrected_profile: finalProfileText,
        });
        finalSystemPrompt = reSynth.system_prompt;
      }
    } catch (_) {
      // If re-synthesis fails, fall back to original system prompt.
    }
  }

  const { error: updErr } = await supabaseAdmin
    .from("profiles")
    .update({
      final_profile_text: finalProfileText,
      final_system_prompt: finalSystemPrompt,
      verification_started_at: verificationStartedAt,
      verification_ended_at: verificationEndedAt,
      edits_made: editsMade || 0,
    })
    .eq("participant_id", participantId);

  if (updErr) return res.status(500).json({ error: `Profile update failed: ${updErr.message}` });

  return res.status(200).json({ ok: true });
}