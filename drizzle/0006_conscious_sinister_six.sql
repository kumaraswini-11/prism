CREATE TYPE "public"."cycle_status" AS ENUM('upcoming', 'active', 'completed');--> statement-breakpoint
CREATE TABLE "cycle" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"team_id" text NOT NULL,
	"number" integer NOT NULL,
	"name" text,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"status" "cycle_status" DEFAULT 'upcoming' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cycle_team_number_unique" UNIQUE("team_id","number"),
	CONSTRAINT "cycle_team_id_unique" UNIQUE("team_id","id"),
	CONSTRAINT "cycle_date_order" CHECK ("cycle"."starts_on" < "cycle"."ends_on")
);
--> statement-breakpoint
ALTER TABLE "issue" ADD COLUMN "cycle_id" text;--> statement-breakpoint
ALTER TABLE "team_settings" ADD COLUMN "cycle_cadence_weeks" integer;--> statement-breakpoint
ALTER TABLE "team_settings" ADD COLUMN "cycle_auto_create" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "team_settings" ADD COLUMN "last_cycle_number" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cycle" ADD CONSTRAINT "cycle_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle" ADD CONSTRAINT "cycle_organization_id_team_id_team_settings_organization_id_team_id_fk" FOREIGN KEY ("organization_id","team_id") REFERENCES "public"."team_settings"("organization_id","team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cycle_one_active_per_team" ON "cycle" USING btree ("team_id") WHERE "cycle"."status" = 'active';--> statement-breakpoint
CREATE INDEX "cycle_org_team_status_idx" ON "cycle" USING btree ("organization_id","team_id","status");--> statement-breakpoint
ALTER TABLE "issue" ADD CONSTRAINT "issue_team_id_cycle_id_cycle_team_id_id_fk" FOREIGN KEY ("team_id","cycle_id") REFERENCES "public"."cycle"("team_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issue_org_cycle_idx" ON "issue" USING btree ("organization_id","cycle_id");