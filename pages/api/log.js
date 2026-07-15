import { supabaseAdmin } from "../../lib/supabaseAdmin";

// POST /api/log
// Body: { participantId, eventType, metadata }
// Fire-and-forget event logging. Never blocks the participant flow.

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { participantId, eventType, metadata } = req.body || {};
  if (!participantId || !eventType) return res.status(400).json({ error: "Missing fields" });

  await supabaseAdmin.from("event_logs").insert({
    participant_id: participantId,
    event_type: eventType,
    metadata: metadata || {},
  });

  return res.status(200).json({ ok: true });
}