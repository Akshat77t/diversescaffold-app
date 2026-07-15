import { supabaseAdmin } from "../../lib/supabaseAdmin";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { participantId, responses } = req.body || {};
  if (!participantId || !responses) return res.status(400).json({ error: "Missing fields" });

  const { error } = await supabaseAdmin
    .from("questionnaire_responses")
    .upsert(
      {
        participant_id: participantId,
        item_1_freewrite: responses.item_1_freewrite,
        item_2_drivers: responses.item_2_drivers,
        item_3_convention: responses.item_3_convention,
        item_4_attraction: responses.item_4_attraction,
        item_5_rejection: responses.item_5_rejection,
        item_6_voice: responses.item_6_voice,
        attention_check_passed: true,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "participant_id" }
    );

  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}