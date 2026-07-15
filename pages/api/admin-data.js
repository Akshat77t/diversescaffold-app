import { supabaseAdmin } from "../../lib/supabaseAdmin";

const ADMIN_PASSWORD = 'diversescaffold2026';

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  
  const { password } = req.body || {};
  if (password !== ADMIN_PASSWORD) return res.status(401).json({ error: "Unauthorized" });

  const { data: participants } = await supabaseAdmin
    .from("participants")
    .select("id, anon_code, order_assignment, created_at")
    .order("created_at");

  if (!participants) return res.status(500).json({ error: "Failed to fetch participants" });

  const result = await Promise.all(participants.map(async p => {
    const { data: sessions } = await supabaseAdmin
      .from("sessions")
      .select("session_number, started_at, completed_at")
      .eq("participant_id", p.id);

    const { data: ratings } = await supabaseAdmin
      .from("ratings")
      .select("voice_authenticity_likert, session_id")
      .in("session_id", (sessions || []).map(s => s.id).filter(Boolean));

    const s1 = sessions?.find(s => s.session_number === 1);
    const s2 = sessions?.find(s => s.session_number === 2);

    return {
      anon_code: p.anon_code,
      order_assignment: p.order_assignment,
      session1_started: !!s1,
      session1_completed: !!s1?.completed_at,
      session1_completed_at: s1?.completed_at || null,
      session2_started: !!s2,
      session2_completed: !!s2?.completed_at,
      rating1: ratings?.find(r => r.session_id === s1?.id)?.voice_authenticity_likert || null,
      rating2: ratings?.find(r => r.session_id === s2?.id)?.voice_authenticity_likert || null,
    };
  }));

  return res.status(200).json({ participants: result });
}