ALTER TABLE "notes" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_request_unique" UNIQUE("user_id","request_id");--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_request_unique" UNIQUE("user_id","request_id");