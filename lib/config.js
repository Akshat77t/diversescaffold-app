// Central config so experimental constants live in exactly one place.

// Set to whichever current Sonnet model string your API key uses.
export const MODEL = "claude-sonnet-4-6";

// Condition A (Generic AI) system prompt -- verbatim from the proposal.
// This is the control. The ONLY thing that differs between conditions is the
// system prompt; the user-facing feedback request is identical (see lib/feedback.js).
export const GENERIC_SYSTEM_PROMPT = "You are a helpful creative writing assistant.";

// Verification step limits (proposal: max 3 minutes, ceiling of 3 edits).
export const VERIFICATION_SECONDS = 180;
export const MAX_EDITS = 3;

// Washout between session 1 and session 2.
export const WASHOUT_DAYS = 7;

// Free-write bounds (proposal: 120-200 words).
export const FREEWRITE_MIN_WORDS = 120;
export const FREEWRITE_MAX_WORDS = 200;