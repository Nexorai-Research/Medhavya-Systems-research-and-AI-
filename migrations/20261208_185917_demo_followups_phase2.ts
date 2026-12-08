import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_demo_schedules_status" AS ENUM('Scheduled', 'Confirmed', 'Rescheduled', 'Cancelled', 'Completed', 'No Show');
  CREATE TYPE "public"."enum_demo_schedules_attendance" AS ENUM('Pending', 'Attended', 'Did Not Attend');
  CREATE TYPE "public"."enum_follow_ups_type" AS ENUM('Call', 'Email', 'WhatsApp', 'Meeting', 'Send Proposal', 'Other');
  CREATE TYPE "public"."enum_follow_ups_status" AS ENUM('Pending', 'Completed', 'Cancelled');
  CREATE TABLE "demo_schedules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" integer NOT NULL,
  	"scheduled_at" timestamp(3) with time zone NOT NULL,
  	"duration_minutes" numeric DEFAULT 30 NOT NULL,
  	"timezone" varchar DEFAULT 'Asia/Kolkata' NOT NULL,
  	"meeting_link" varchar,
  	"host_id" integer,
  	"status" "enum_demo_schedules_status" DEFAULT 'Scheduled' NOT NULL,
  	"attendance" "enum_demo_schedules_attendance" DEFAULT 'Pending' NOT NULL,
  	"reminder_sent_at" timestamp(3) with time zone,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "follow_ups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" integer NOT NULL,
  	"type" "enum_follow_ups_type" DEFAULT 'Call' NOT NULL,
  	"assigned_to_id" integer,
  	"due_at" timestamp(3) with time zone NOT NULL,
  	"status" "enum_follow_ups_status" DEFAULT 'Pending' NOT NULL,
  	"notes" varchar,
  	"next_action" varchar,
  	"completed_at" timestamp(3) with time zone,
  	"reminder_sent_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "demo_schedules_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "follow_ups_id" integer;
  ALTER TABLE "demo_schedules" ADD CONSTRAINT "demo_schedules_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "demo_schedules" ADD CONSTRAINT "demo_schedules_host_id_users_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_assigned_to_id_users_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "demo_schedules_lead_idx" ON "demo_schedules" USING btree ("lead_id");
  CREATE INDEX "demo_schedules_scheduled_at_idx" ON "demo_schedules" USING btree ("scheduled_at");
  CREATE INDEX "demo_schedules_host_idx" ON "demo_schedules" USING btree ("host_id");
  CREATE INDEX "demo_schedules_status_idx" ON "demo_schedules" USING btree ("status");
  CREATE INDEX "demo_schedules_updated_at_idx" ON "demo_schedules" USING btree ("updated_at");
  CREATE INDEX "demo_schedules_created_at_idx" ON "demo_schedules" USING btree ("created_at");
  CREATE INDEX "follow_ups_lead_idx" ON "follow_ups" USING btree ("lead_id");
  CREATE INDEX "follow_ups_assigned_to_idx" ON "follow_ups" USING btree ("assigned_to_id");
  CREATE INDEX "follow_ups_due_at_idx" ON "follow_ups" USING btree ("due_at");
  CREATE INDEX "follow_ups_status_idx" ON "follow_ups" USING btree ("status");
  CREATE INDEX "follow_ups_updated_at_idx" ON "follow_ups" USING btree ("updated_at");
  CREATE INDEX "follow_ups_created_at_idx" ON "follow_ups" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_demo_schedules_fk" FOREIGN KEY ("demo_schedules_id") REFERENCES "public"."demo_schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_follow_ups_fk" FOREIGN KEY ("follow_ups_id") REFERENCES "public"."follow_ups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_demo_schedules_id_idx" ON "payload_locked_documents_rels" USING btree ("demo_schedules_id");
  CREATE INDEX "payload_locked_documents_rels_follow_ups_id_idx" ON "payload_locked_documents_rels" USING btree ("follow_ups_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "demo_schedules" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "follow_ups" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "demo_schedules" CASCADE;
  DROP TABLE "follow_ups" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_demo_schedules_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_follow_ups_fk";
  
  DROP INDEX "payload_locked_documents_rels_demo_schedules_id_idx";
  DROP INDEX "payload_locked_documents_rels_follow_ups_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "demo_schedules_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "follow_ups_id";
  DROP TYPE "public"."enum_demo_schedules_status";
  DROP TYPE "public"."enum_demo_schedules_attendance";
  DROP TYPE "public"."enum_follow_ups_type";
  DROP TYPE "public"."enum_follow_ups_status";`)
}
