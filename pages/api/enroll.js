import { supabaseAdmin } from "../../lib/supabaseAdmin";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { accessToken, resumeCode } = req.body || {};
  if (!accessToken) return res.status(400).json({ error: "Missing accessToken" });

  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(accessToken);
  if (userErr || !userData?.user) {
    return res.status(401).json({ error: "Invalid access token" });
  }
  const authUserId = userData.user.id;

  const { data: existing } = await supabaseAdmin
    .from("participants")
    .select("id, anon_code, resume_token")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (existing) {
    return res.status(200).json({
      participantId: existing.id,
      anonCode: existing.anon_code,
      resumeToken: existing.resume_token,
      resumed: true,
    });
  }

  // Returning participant on a fresh browser (localStorage lost, or a different
  // device): if a valid resume token is supplied, re-bind that original
  // participant record to this browser's new anonymous auth user, rather than
  // creating a duplicate participant and restarting the study.
  if (resumeCode) {
    const { data: byToken } = await supabaseAdmin
      .from("participants")
      .select("id, anon_code, resume_token")
      .eq("resume_token", resumeCode)
      .maybeSingle();

    if (byToken) {
      const { error: rebindErr } = await supabaseAdmin
        .from("participants")
        .update({ auth_user_id: authUserId })
        .eq("id", byToken.id);

      if (rebindErr) return res.status(500).json({ error: `Resume failed: ${rebindErr.message}` });

      return res.status(200).json({
        participantId: byToken.id,
        anonCode: byToken.anon_code,
        resumeToken: byToken.resume_token,
        resumed: true,
      });
    }
    // Unknown token: fall through and enroll as a new participant.
  }

  const { data: created, error: createErr } = await supabaseAdmin
    .from("participants")
    .insert({
      anon_code: `pending-${authUserId.slice(0, 8)}`,
      order_assignment: "generic_first",
      scenario_pairing_id: 0,
      auth_user_id: authUserId,
    })
    .select("id, resume_token")
    .single();

  if (createErr) return res.status(500).json({ error: `Create failed: ${createErr.message}` });

  const { data: slot, error: slotErr } = await supabaseAdmin.rpc("claim_next_assignment_slot", {
    p_participant_id: created.id,
  });

  if (slotErr || !slot || slot.length === 0) {
    await supabaseAdmin.from("participants").delete().eq("id", created.id);
    return res.status(409).json({ error: "No assignment slots remaining -- study is full." });
  }

  const { order_assignment, scenario_pairing_id } = slot[0];
  const anonCode = `P-${String(created.id).slice(0, 8)}`;

  const { error: updErr } = await supabaseAdmin
    .from("participants")
    .update({ order_assignment, scenario_pairing_id, anon_code: anonCode })
    .eq("id", created.id);

  if (updErr) return res.status(500).json({ error: `Assignment update failed: ${updErr.message}` });

  return res.status(200).json({ participantId: created.id, anonCode, resumeToken: created.resume_token, resumed: false });
}