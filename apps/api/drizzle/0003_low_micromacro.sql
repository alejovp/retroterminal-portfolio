CREATE TABLE "chat_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"thinking_ms" integer,
	"input_tokens" integer,
	"output_tokens" integer,
	"reasoning_tokens" integer,
	"finish_reason" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "chat_events_created_at_idx" ON "chat_events" USING btree ("created_at");