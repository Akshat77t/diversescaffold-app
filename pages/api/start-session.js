import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { WASHOUT_DAYS } from "../../lib/config";

function conditionFor(order, sessionNumber) {
  if (order === "generic_first") return sessionNumber === 1 ? "generic" : "personalised";
  return sessionNumber === 1 ? "personalised" : "generic";
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { participantId, sessionNumber } = req.body || {};
  if (!participantId || ![1, 2].includes(sessionNumber)) {
    return res.status(400).json({ error: "Missing participantId or invalid sessionNumber" });
  }

  const { data: participant, error: pErr } = await supabaseAdmin
    .from("participants")
    .select("order_assignment, scenario_pairing_id")
    .eq("id", participantId)
    .maybeSingle();

  if (pErr || !participant) return res.status(400).json({ error: "Participant not found" });

  // If session already exists, return it immediately.
  const { data: existingSession } = await supabaseAdmin
    .from("sessions")
    .select("id, scenario_id, completed_at")
    .eq("participant_id", participantId)
    .eq("session_number", sessionNumber)
    .maybeSingle();

  if (existingSession) {
    const { data: sc } = await supabaseAdmin
      .from("scenarios").select("prompt_text").eq("id", existingSession.scenario_id).maybeSingle();
    return res.status(200).json({
      sessionId: existingSession.id,
      scenarioText: sc?.prompt_text || "",
      alreadyCompleted: !!existingSession.completed_at,
    });
  }

  if (sessionNumber === 2) {
    const { data: s1 } = await supabaseAdmin
      .from("sessions")
      .select("completed_at")
      .eq("participant_id", participantId)
      .eq("session_number", 1)
      .maybeSingle();

    if (!s1 || !s1.completed_at) {
      return res.status(400).json({ error: "Session 1 not completed yet." });
    }
    const readyAt = new Date(new Date(s1.completed_at).getTime() + WASHOUT_DAYS * 86400000);
    if (new Date() < readyAt) {
      return res.status(403).json({
        error: "washout",
        readyAt: readyAt.toISOString(),
        message: `Please come back after ${readyAt.toDateString()} to complete session 2.`,
      });
    }
  }

  const condition = conditionFor(participant.order_assignment, sessionNumber);

  const { data: scenario, error: scErr } = await supabaseAdmin
    .from("scenarios")
    .select("id, prompt_text")
    .eq("pairing_id", participant.scenario_pairing_id)
    .eq("session_slot", sessionNumber)
    .maybeSingle();

  if (scErr || !scenario) return res.status(500).json({ error: "Scenario lookup failed" });

  // Insert with duplicate handling — the double-call race condition
  // means a second request may arrive before the first completes.
  let sessionId;
  const { data: inserted, error: insertErr } = await supabaseAdmin
    .from("sessions")
    .insert({
      participant_id: participantId,
      condition,
      session_number: sessionNumber,
      scenario_id: scenario.id,
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      // Duplicate key — another call already created it, fetch it.
      const { data: existing } = await supabaseAdmin
        .from("sessions")
        .select("id")
        .eq("participant_id", participantId)
        .eq("session_number", sessionNumber)
        .single();
      sessionId = existing.id;
    } else {
      return res.status(500).json({ error: `Session create failed: ${insertErr.message}` });
    }
  } else {
    sessionId = inserted.id;
  }

  return res.status(200).json({
    sessionId,
    scenarioText: scenario.prompt_text,
    alreadyCompleted: false,
  });
}