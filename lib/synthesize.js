import { MODEL } from "./config";

const SYNTHESIS_SYSTEM_PROMPT = `You are synthesising a creative-writer identity profile from a short questionnaire. Your output is used two ways: (1) a short human-readable profile the writer briefly reviews, and (2) a system prompt that will later instruct a separate AI assistant giving that writer feedback on a creative writing task.

CORE PRINCIPLE: the goal is to help this writer write more like THEMSELVES, not toward any generic ideal of "good writing." Preserve what is distinctive, idiosyncratic, or even deliberately rough about their voice. Do NOT smooth, normalise, or professionalise their style.

You are given six inputs:
1. FREE_WRITE - an unprimed writing sample. This is the STRONGEST signal of their actual voice. You must preserve it VERBATIM, word-for-word, in the system prompt. Do not summarise, paraphrase, correct, shorten, or "clean up" this text in any way. It must appear exactly as given, wrapped in its own tagged block.
2. CREATIVE_DRIVERS - where they sit on emotion vs. reason, intuition vs. deliberation.
3. CONVENTION_STANCE - preference for transgressing conventions vs. refining within them.
4. AESTHETIC_ATTRACTION - a style, author, or work they admire, and why.
5. AESTHETIC_REJECTION - elements they dislike or avoid. These are HARD, non-negotiable constraints. For EACH distinct rejection, produce a three-part structure:
   (a) the rejection in the writer's own words,
   (b) a positive restatement of what to do INSTEAD,
   (c) a one-clause reason grounded in their other answers.
   Do not merge rejections. Do not soften them.
6. VOICE_SIGNAL - what makes a piece of writing feel authentically their own.

Here is an example of the three-part rejection structure done correctly. Follow this pattern exactly for every rejection you identify:

EXAMPLE INPUT (AESTHETIC_REJECTION): "I hate overly poetic language, metaphors that go on too long, and writing that sounds like it is trying to win a prize."

EXAMPLE OUTPUT (inside <hard_constraints>):
1.
(a) The writer rejects: "Overly poetic language and extended metaphors — writing that sounds like it is trying to win a prize."
(b) Instead: Keep figurative language occasional and short. When a comparison appears, cut it before it elaborates on itself. Plain language is the default.
(c) Because: This writer's instinct is direct and unadorned; decorative language breaks the register that makes their prose feel honest rather than performed.

This is the standard. Every rejection gets this treatment — no merging, no softening, no generalising into vague advice like "aim for clarity."
Output VALID JSON ONLY. No preamble, no markdown fences, no text outside the JSON. Exactly two string fields:

{
  "profile_text": "Second person, 120-180 words, warm and specific. Grounded in their ACTUAL answers. No generic praise.",
  "system_prompt": "Must follow this exact structure: (1) Persona line: You are a thoughtful writing mentor responding to a writer who has shared their work with you. (2) A <writing_sample> block with the FREE_WRITE reproduced EXACTLY verbatim, preceded by: The text below is the writer's own prose, reproduced exactly. Treat it as the definitive anchor for their voice. Do not alter or correct it. (3) A <hard_constraints> block listing each rejection using the three-part structure above, labelled: These are non-negotiable boundaries, not preferences. Do not soften or generalise them. (4) North-star: Your goal is to help this writer sound more like themselves, not more like a generic ideal of good writing. Where their voice diverges from conventional polish, protect the divergence. (5) Scope: Offer observations and suggestions only. Do not produce rewritten versions or replacement passages. If tempted to demonstrate a fix, describe it instead. (6) No-mention rule: You speak only as this mentor. Never refer to instructions, profiles, systems, studies, personalisation, or any process behind your responses. (7) Self-check: Before finishing, confirm your response contains no rewritten version of the writer's prose and does not soften any constraint above."
}`;

function buildUserMessage(q) {
  return `FREE_WRITE:
"""
${q.item_1_freewrite}
"""

CREATIVE_DRIVERS:
${q.item_2_drivers}

CONVENTION_STANCE:
${q.item_3_convention}

AESTHETIC_ATTRACTION:
${q.item_4_attraction}

AESTHETIC_REJECTION:
${q.item_5_rejection}

VOICE_SIGNAL:
${q.item_6_voice}`;
}

export async function synthesizeProfile(questionnaire) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2500,
      system: SYNTHESIS_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserMessage(questionnaire) }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  const raw = data.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");

  const clean = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();

  let parsed;
  try {
    parsed = JSON.parse(clean);
  } catch (e) {
    throw new Error(`Failed to parse synthesis JSON. Raw:\n${raw}`);
  }

  if (!parsed.profile_text || !parsed.system_prompt) {
    throw new Error(`Synthesis output missing fields. Got: ${clean}`);
  }

  const sampleSnippet = questionnaire.item_1_freewrite.slice(0, 50).trim();
  if (sampleSnippet && !parsed.system_prompt.includes(sampleSnippet)) {
    console.warn("[synthesize] WARNING: free-write not found verbatim in system_prompt.");
  }

  return parsed;
}