import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_leads_priority" AS ENUM('Low', 'Medium', 'High', 'Urgent');
  CREATE TYPE "public"."enum_lead_activities_type" AS ENUM('created', 'assigned', 'status_changed', 'priority_changed', 'note_added', 'demo_scheduled', 'demo_rescheduled', 'demo_cancelled', 'demo_completed', 'follow_up_created', 'follow_up_completed', 'archived', 'restored');
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Pending' BEFORE 'Contacted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Demo Scheduled' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Demo Confirmed' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Demo Completed' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Rescheduled' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Cancelled' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'No Show' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Follow-up Required' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Trial Requested' BEFORE 'Converted';
  ALTER TYPE "public"."enum_leads_status" ADD VALUE 'Lost';
  CREATE TABLE "lead_activities" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" integer NOT NULL,
  	"type" "enum_lead_activities_type" NOT NULL,
  	"actor_id" integer,
  	"from_value" varchar,
  	"to_value" varchar,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "leads" ADD COLUMN "priority" "enum_leads_priority" DEFAULT 'Medium' NOT NULL;
  ALTER TABLE "leads" ADD COLUMN "next_follow_up_at" timestamp(3) with time zone;
  ALTER TABLE "leads" ADD COLUMN "last_contacted_at" timestamp(3) with time zone;
  ALTER TABLE "leads" ADD COLUMN "final_outcome" varchar;
  ALTER TABLE "leads" ADD COLUMN "archived_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "lead_activities_id" integer;
  ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "lead_activities_lead_idx" ON "lead_activities" USING btree ("lead_id");
  CREATE INDEX "lead_activities_type_idx" ON "lead_activities" USING btree ("type");
  CREATE INDEX "lead_activities_actor_idx" ON "lead_activities" USING btree ("actor_id");
  CREATE INDEX "lead_activities_updated_at_idx" ON "lead_activities" USING btree ("updated_at");
  CREATE INDEX "lead_activities_created_at_idx" ON "lead_activities" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_lead_activities_fk" FOREIGN KEY ("lead_activities_id") REFERENCES "public"."lead_activities"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "leads_priority_idx" ON "leads" USING btree ("priority");
  CREATE INDEX "leads_next_follow_up_at_idx" ON "leads" USING btree ("next_follow_up_at");
  CREATE INDEX "leads_archived_at_idx" ON "leads" USING btree ("archived_at");
  CREATE INDEX "payload_locked_documents_rels_lead_activities_id_idx" ON "payload_locked_documents_rels" USING btree ("lead_activities_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "lead_activities" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "lead_activities" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_lead_activities_fk";
  
  ALTER TABLE "leads" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "leads" ALTER COLUMN "status" SET DEFAULT 'New'::text;
  DROP TYPE "public"."enum_leads_status";
  CREATE TYPE "public"."enum_leads_status" AS ENUM('New', 'Contacted', 'Qualified', 'Disqualified', 'Converted');
  ALTER TABLE "leads" ALTER COLUMN "status" SET DEFAULT 'New'::"public"."enum_leads_status";
  ALTER TABLE "leads" ALTER COLUMN "status" SET DATA TYPE "public"."enum_leads_status" USING "status"::"public"."enum_leads_status";
  DROP INDEX "leads_priority_idx";
  DROP INDEX "leads_next_follow_up_at_idx";
  DROP INDEX "leads_archived_at_idx";
  DROP INDEX "payload_locked_documents_rels_lead_activities_id_idx";
  ALTER TABLE "leads" DROP COLUMN "priority";
  ALTER TABLE "leads" DROP COLUMN "next_follow_up_at";
  ALTER TABLE "leads" DROP COLUMN "last_contacted_at";
  ALTER TABLE "leads" DROP COLUMN "final_outcome";
  ALTER TABLE "leads" DROP COLUMN "archived_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "lead_activities_id";
  DROP TYPE "public"."enum_leads_priority";
  DROP TYPE "public"."enum_lead_activities_type";`)
}
