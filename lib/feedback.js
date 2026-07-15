import { MODEL } from "./config";

// ============================================================
// Feedback generation for the writing task.
//
// EXPERIMENTALLY CRITICAL: the system prompt is the ONLY variable between
// conditions. The user-facing request below is IDENTICAL in both conditions.
// So this function takes the active system prompt as a parameter and never
// branches on condition internally -- one code path, no drift.
//
//   generic condition:      systemPrompt = GENERIC_SYSTEM_PROMPT
//   personalised condition: systemPrompt = participant's final_system_prompt
//
// Both are resolved SERVER-SIDE in pages/api/feedback.js; the client never
// learns which one is active.
// ============================================================

// Identical across conditions. This is where "observations and suggestions,
// not rewrites" lives, so it applies even to the minimal generic prompt.
function buildFeedbackRequest(scenarioText, draftText) {
  return `A writer is working on the opening paragraph of a short story for this scenario:

"${scenarioText}"

Here is their draft:

"""
${draftText}
"""

Give them one round of feedback: observations about what is working and specific, actionable suggestions for their revision. Do NOT rewrite their text or provide a rewritten version. Offer observations and suggestions only, in a few short paragraphs.`;
}

export async function generateFeedback({ systemPrompt, scenarioText, draftText }) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1200,
      system: systemPrompt,
      messages: [
        { role: "user", content: buildFeedbackRequest(scenarioText, draftText) },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  return data.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}