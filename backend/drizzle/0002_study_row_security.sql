DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'notiva_study') THEN
    CREATE ROLE notiva_study NOLOGIN;
  END IF;
END
$$;--> statement-breakpoint
ALTER TABLE "attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "questions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quizzes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "attempts_owner" ON "attempts" AS PERMISSIVE FOR ALL TO "notiva_study" USING ("attempts"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))) WITH CHECK ("attempts"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), '')) and exists (
      select 1 from "quizzes" where "quizzes"."id" = "attempts"."quiz_id" and "quizzes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))
    ));--> statement-breakpoint
CREATE POLICY "notes_owner" ON "notes" AS PERMISSIVE FOR ALL TO "notiva_study" USING ("notes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))) WITH CHECK ("notes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), '')));--> statement-breakpoint
CREATE POLICY "questions_quiz_owner" ON "questions" AS PERMISSIVE FOR ALL TO "notiva_study" USING (exists (
    select 1 from "quizzes" where "quizzes"."id" = "questions"."quiz_id" and "quizzes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))
  )) WITH CHECK (exists (
    select 1 from "quizzes" where "quizzes"."id" = "questions"."quiz_id" and "quizzes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))
  ));--> statement-breakpoint
CREATE POLICY "quizzes_owner" ON "quizzes" AS PERMISSIVE FOR ALL TO "notiva_study" USING ("quizzes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))) WITH CHECK ("quizzes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), '')) and exists (
      select 1 from "notes" where "notes"."id" = "quizzes"."note_id" and "notes"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))
    ));--> statement-breakpoint
CREATE POLICY "ai_usage_owner" ON "ai_usage" AS PERMISSIVE FOR ALL TO "notiva_study" USING ("ai_usage"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), ''))) WITH CHECK ("ai_usage"."user_id" = (select nullif(current_setting('app.clerk_user_id', true), '')));--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO notiva_study;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes, public.quizzes, public.ai_usage TO notiva_study;--> statement-breakpoint
GRANT SELECT, INSERT ON public.questions, public.attempts TO notiva_study;--> statement-breakpoint
CREATE SCHEMA notiva_private;--> statement-breakpoint
GRANT USAGE ON SCHEMA notiva_private TO notiva_study;--> statement-breakpoint
CREATE FUNCTION notiva_private.read_ai_quota()
RETURNS TABLE ("startsAt" timestamptz, "resetsAt" timestamptz, used integer, "projectUsed" integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  WITH day AS (
    SELECT date_trunc('day', statement_timestamp() AT TIME ZONE 'America/Los_Angeles') AS midnight
  ), limits AS (
    SELECT midnight AT TIME ZONE 'America/Los_Angeles' AS starts_at,
      (midnight + interval '1 day') AT TIME ZONE 'America/Los_Angeles' AS resets_at
    FROM day
  )
  SELECT limits.starts_at, limits.resets_at,
    count(usage.id) FILTER (WHERE usage.user_id = current_setting('app.clerk_user_id', true))::integer,
    count(usage.id)::integer
  FROM limits LEFT JOIN public.ai_usage AS usage ON usage.created_at >= limits.starts_at
    AND usage.created_at < limits.resets_at AND usage.status <> 'cancelled'
  WHERE nullif(current_setting('app.clerk_user_id', true), '') IS NOT NULL
  GROUP BY limits.starts_at, limits.resets_at;
$$;--> statement-breakpoint
CREATE FUNCTION notiva_private.recover_study_jobs()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  UPDATE public.notes SET status = 'failed', updated_at = statement_timestamp(),
    error_message = 'Transcription was interrupted. Upload your photos again.'
    WHERE status = 'processing';
  UPDATE public.quizzes SET status = 'failed', updated_at = statement_timestamp(),
    error_message = 'Generation was interrupted. Return to your notes to try again.'
    WHERE status = 'processing';
  UPDATE public.ai_usage SET status = 'cancelled' WHERE status = 'reserved';
  UPDATE public.ai_usage SET status = 'failed' WHERE status = 'running';
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION notiva_private.read_ai_quota(), notiva_private.recover_study_jobs() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION notiva_private.read_ai_quota(), notiva_private.recover_study_jobs() TO notiva_study;
