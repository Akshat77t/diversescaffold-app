-- Durable participant resume token.
--
-- Why: participant identity previously lived ONLY in the browser's anonymous
-- Supabase auth session (localStorage). Any loss of that state -- a different
-- device/browser, incognito, cleared data, or Safari ITP's automatic 7-day
-- eviction of script-writable storage -- made a returning participant look
-- brand new, creating a duplicate participant and restarting them at Session 1.
-- Since the washout is 7 days, participants were essentially guaranteed to hit
-- the Safari eviction window.
--
-- This adds an unguessable token that travels in the return URL (?p=<token>),
-- so a returning participant can be re-bound to their original record on any
-- browser. See pages/api/enroll.js.
--
-- Run this in the Supabase SQL editor. It is additive and backfills existing
-- rows automatically (each existing row gets its own random token because the
-- default is volatile and ADD COLUMN rewrites the table).

alter table participants
  add column if not exists resume_token uuid not null default gen_random_uuid();

create unique index if not exists participants_resume_token_key
  on participants (resume_token);
