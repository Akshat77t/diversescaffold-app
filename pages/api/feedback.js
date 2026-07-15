import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { generateFeedback } from "../../lib/feedback";
import { GENERIC_SYSTEM_PROMPT } from "../../lib/config";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { sessionId, draftText } = req.body || {};
  if (!sessionId || !draftText) return res.status(400).json({ error: "Missing sessionId or draftText" });

  const { data: session, error: sErr } = await supabaseAdmin
    .from("sessions")
    .select("id, condition, participant_id, scenario_id")
    .eq("id", sessionId)
    .maybeSingle();

  if (sErr || !session) return res.status(400).json({ error: "Session not found" });

  const { data: scenario } = await supabaseAdmin
    .from("scenarios").select("prompt_text").eq("id", session.scenario_id).maybeSingle();

  let systemPrompt;
  if (session.condition === "generic") {
    systemPrompt = GENERIC_SYSTEM_PROMPT;
  } else {
    const { data: profile, error: profErr } = await supabaseAdmin
      .from("profiles")
      .select("final_system_prompt")
      .eq("participant_id", session.participant_id)
      .maybeSingle();
    if (profErr || !profile?.final_system_prompt) {
      return res.status(400).json({ error: "Personalised prompt missing for participant" });
    }
    systemPrompt = profile.final_system_prompt;
  }

  let feedbackText;
  try {
    feedbackText = await generateFeedback({
      systemPrompt,
      scenarioText: scenario?.prompt_text || "",
      draftText,
    });
  } catch (e) {
    return res.status(502).json({ error: `Feedback generation failed: ${e.message}` });
  }

  const { error: waErr } = await supabaseAdmin
    .from("writing_artifacts")
    .upsert(
      {
        session_id: sessionId,
        draft_text: draftText,
        draft_submitted_at: new Date().toISOString(),
        ai_feedback_text: feedbackText,
        ai_feedback_generated_at: new Date().toISOString(),
      },
      { onConflict: "session_id" }
    );

  if (waErr) return res.status(500).json({ error: `Artifact store failed: ${waErr.message}` });

  return res.status(200).json({ feedbackText });
}