-- Custom SQL: constraints Drizzle cannot express (blueprint sections 6.14 and 8.4).

-- 1) Grade bands of one scale can never overlap (needs btree_gist).
ALTER TABLE "grades"
  ADD CONSTRAINT "grades_no_overlap"
  EXCLUDE USING gist (
    "grading_scale_id" WITH =,
    numrange("min_percent", "max_percent", '[]') WITH &&
  );--> statement-breakpoint

-- 2) Gap-free, race-safe counters (student_code:2026, receipt:2026, employee_id ...).
CREATE OR REPLACE FUNCTION next_sequence_value(p_key text) RETURNS bigint
LANGUAGE sql AS $$
  INSERT INTO number_sequences (key, last_value, updated_at)
  VALUES (p_key, 1, now())
  ON CONFLICT (key) DO UPDATE
    SET last_value = number_sequences.last_value + 1, updated_at = now()
  RETURNING last_value;
$$;--> statement-breakpoint

-- 3) Audit log hash chain. Each row stores the previous row's hash, so silent
--    tampering or deletion breaks the chain. An advisory lock serialises inserts
--    so the chain has no forks. Verify by following prev_hash links.
CREATE OR REPLACE FUNCTION activity_logs_chain() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_prev text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('activity_logs_chain'));
  SELECT row_hash INTO v_prev FROM activity_logs ORDER BY id DESC LIMIT 1;
  NEW.prev_hash := v_prev;
  NEW.row_hash := encode(
    sha256(convert_to(
      concat_ws('|',
        coalesce(v_prev, ''),
        NEW.id::text,
        NEW.occurred_at::text,
        coalesce(NEW.actor_user_id::text, ''),
        coalesce(NEW.actor_username, ''),
        coalesce(NEW.actor_role, ''),
        NEW.action,
        NEW.module,
        coalesce(NEW.record_type, ''),
        coalesce(NEW.record_id, ''),
        coalesce(NEW.summary, ''),
        coalesce(NEW.old_data::text, ''),
        coalesce(NEW.new_data::text, '')
      ), 'UTF8')),
    'hex');
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER activity_logs_chain_trg
  BEFORE INSERT ON activity_logs
  FOR EACH ROW EXECUTE FUNCTION activity_logs_chain();--> statement-breakpoint

-- 4) Audit log is append-only: a second barrier on top of revoked privileges.
CREATE OR REPLACE FUNCTION activity_logs_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'activity_logs is append-only (% is not allowed)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;--> statement-breakpoint

CREATE TRIGGER activity_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON activity_logs
  FOR EACH ROW EXECUTE FUNCTION activity_logs_immutable();--> statement-breakpoint

CREATE TRIGGER activity_logs_no_truncate
  BEFORE TRUNCATE ON activity_logs
  FOR EACH STATEMENT EXECUTE FUNCTION activity_logs_immutable();