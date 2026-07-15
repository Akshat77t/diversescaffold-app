import { supabaseAdmin } from "../../lib/supabaseAdmin";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { sessionId, revisionText, voiceAuthenticityLikert } = req.body || {};
  if (!sessionId || !revisionText || !voiceAuthenticityLikert) {
    return res.status(400).json({ error: "Missing sessionId, revisionText, or rating" });
  }
  if (![1, 2, 3, 4, 5].includes(voiceAuthenticityLikert)) {
    return res.status(400).json({ error: "Rating must be 1-5" });
  }

  const { error: waErr } = await supabaseAdmin
    .from("writing_artifacts")
    .update({
      revision_text: revisionText,
      revision_submitted_at: new Date().toISOString(),
    })
    .eq("session_id", sessionId);

  if (waErr) return res.status(500).json({ error: `Revision store failed: ${waErr.message}` });

  const { error: rErr } = await supabaseAdmin
    .from("ratings")
    .upsert(
      { session_id: sessionId, voice_authenticity_likert: voiceAuthenticityLikert, rated_at: new Date().toISOString() },
      { onConflict: "session_id" }
    );

  if (rErr) return res.status(500).json({ error: `Rating store failed: ${rErr.message}` });

  const { error: sErr } = await supabaseAdmin
    .from("sessions")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", sessionId);

  if (sErr) return res.status(500).json({ error: `Session complete failed: ${sErr.message}` });

  return res.status(200).json({ ok: true });
}