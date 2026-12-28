CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "saved_view" DROP CONSTRAINT "saved_view_team_id_team_id_fk";
--> statement-breakpoint
DROP INDEX "issue_parent_idx";--> statement-breakpoint
ALTER TABLE "saved_view" ADD CONSTRAINT "saved_view_org_team_fk" FOREIGN KEY ("organization_id","team_id") REFERENCES "public"."team_settings"("organization_id","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issue_org_team_state_order_idx" ON "issue" USING btree ("organization_id","team_id","state_id","order_key","number");--> statement-breakpoint
CREATE INDEX "issue_org_parent_idx" ON "issue" USING btree ("organization_id","parent_id");