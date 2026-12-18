-- NOT EXECUTED. Needs approval before it is applied (DDL). Written 2026-12-18 by Bolt.
-- Adds the "already sent" marker used by the quiz-bonus-reminder edge function.
-- Note: quiz_leads already has reminder_draft_at (older, unrelated to this function); this is a separate column.
alter table public.quiz_leads add column if not exists reminder_sent_at timestamptz;

-- Partial index keeps the daily lookup cheap even when the table grows.
create index if not exists quiz_leads_reminder_due_idx
  on public.quiz_leads (bonus_expires_at)
  where marketing_consent and not unsubscribed and reminder_sent_at is null;

-- Rollback:
--   drop index if exists public.quiz_leads_reminder_due_idx;
--   alter table public.quiz_leads drop column if exists reminder_sent_at;
