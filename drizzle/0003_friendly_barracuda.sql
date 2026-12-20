CREATE TABLE "osint_access" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"code_hash" text,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"request_ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notified_at" timestamp with time zone,
	"approved_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "osint_access_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "image_url" text;