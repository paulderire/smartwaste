-- One-time production admin bootstrap for PostgreSQL.
-- Replace the three values below before running this script.
-- Requires the SWCMS schema to have been migrated and pgcrypto to be available.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $bootstrap_admin$
DECLARE
  v_name text := 'REPLACE_WITH_ADMIN_NAME';
  v_email text := lower('REPLACE_WITH_ADMIN_EMAIL');
  v_password text := 'REPLACE_WITH_UNIQUE_PASSWORD_12+_CHARS';
  v_role_id integer;
BEGIN
  IF v_name LIKE 'REPLACE_WITH_%'
     OR v_email LIKE 'replace_with_%'
     OR v_password LIKE 'REPLACE_WITH_%'
     OR length(v_password) < 12 THEN
    RAISE EXCEPTION 'Edit v_name, v_email, and v_password in scripts/bootstrap-admin.sql first (password must be at least 12 characters).';
  END IF;

  IF EXISTS (SELECT 1 FROM users WHERE lower(email) = v_email) THEN
    RAISE EXCEPTION 'An account with email % already exists. This script will not promote or overwrite it.', v_email;
  END IF;

  INSERT INTO roles (name, created_at, updated_at)
  VALUES ('ADMIN', NOW(), NOW())
  ON CONFLICT (name) DO NOTHING;

  SELECT id INTO v_role_id FROM roles WHERE name = 'ADMIN';

  INSERT INTO users (name, email, password, role_id, is_active, created_at, updated_at)
  VALUES (v_name, v_email, crypt(v_password, gen_salt('bf', 12)), v_role_id, TRUE, NOW(), NOW());
END;
$bootstrap_admin$;

COMMIT;
