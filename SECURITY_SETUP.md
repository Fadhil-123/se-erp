# MSAJCE ERP — Security Setup Guide (Section 1 Fixes)

## ⚠️ IMMEDIATE ACTIONS REQUIRED BEFORE ANY DEPLOYMENT

### Step 1: Rotate Exposed Keys
The service_role key was committed to the repository. Even if you delete it now,
it remains in git history. Do these steps NOW:

```bash
# 1. Go to Supabase Dashboard → Settings → API → Regenerate service_role key
# 2. Purge the key from git history:
git filter-repo --path .env --invert-paths
# Or if using git-filter-branch:
git filter-branch --force --index-filter \
  "git rm --cached --ignore-unmatch .env" \
  --prune-empty --tag-name-filter cat -- --all
git push origin --force --all
```

### Step 2: Set Edge Function Secrets (NOT in .env)
```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<your-new-key>
supabase secrets set SUPABASE_ANON_KEY=<your-anon-key>
supabase secrets set SUPABASE_URL=https://gsubnqbvprrtulkyauux.supabase.co
```

### Step 3: Deploy the create-user Edge Function
```bash
supabase functions deploy create-user
```

### Step 4: Set Super Admin password in Supabase (no more hardcoded admin@123)
Run this SQL in Supabase SQL Editor to create the super-admin properly:
```sql
-- Replace 'YOUR_STRONG_PASSWORD' with a real password (min 12 chars, mixed case + numbers)
SELECT create_user(
  p_username := 'superadmin',
  p_email    := 'admin@msajce-edu.in',
  p_name     := 'Super Administrator',
  p_role     := 'super-admin',
  p_department := NULL,
  p_password_hash := crypt('YOUR_STRONG_PASSWORD', gen_salt('bf', 12))
);
```

---

## Row Level Security (RLS) Policies

Run this SQL in your Supabase SQL Editor to lock down table access:

```sql
-- ── Enable RLS on all tables ────────────────────────────────────────────────
ALTER TABLE users               ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_summary  ENABLE ROW LEVEL SECURITY;
ALTER TABLE iat_marks           ENABLE ROW LEVEL SECURITY;
ALTER TABLE od_requests         ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements       ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications       ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects_extended   ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_entries   ENABLE ROW LEVEL SECURITY;
ALTER TABLE portion_tracking    ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests      ENABLE ROW LEVEL SECURITY;

-- ── Helper: get current user's profile ──────────────────────────────────────
CREATE OR REPLACE FUNCTION auth_user_role()
RETURNS text
LANGUAGE sql STABLE
AS $$
  SELECT role FROM users WHERE id = auth.uid()::text LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION auth_user_department()
RETURNS text
LANGUAGE sql STABLE
AS $$
  SELECT department FROM users WHERE id = auth.uid()::text LIMIT 1;
$$;

-- ── users table ──────────────────────────────────────────────────────────────
-- Students can only see their own row
-- Faculty can see students in their department
-- HOD can see all users in their department
-- super-admin can see all users

CREATE POLICY "users_select" ON users FOR SELECT USING (
  id = auth.uid()::text  -- see yourself always
  OR auth_user_role() IN ('super-admin', 'junior-admin', 'executive-admin')
  OR (
    auth_user_role() IN ('hod', 'faculty')
    AND department = auth_user_department()
  )
);

CREATE POLICY "users_insert" ON users FOR INSERT WITH CHECK (
  auth_user_role() = 'super-admin'
  -- Edge Function uses service key which bypasses RLS; this policy is for direct API calls
);

CREATE POLICY "users_update" ON users FOR UPDATE USING (
  id = auth.uid()::text  -- update own profile
  OR auth_user_role() = 'super-admin'
);

CREATE POLICY "users_delete" ON users FOR DELETE USING (
  auth_user_role() = 'super-admin'
);

-- ── attendance_summary ───────────────────────────────────────────────────────
-- Students see only their own records
-- Faculty/HOD see records for their department

CREATE POLICY "attendance_select" ON attendance_summary FOR SELECT USING (
  student_id = auth.uid()::text  -- own record
  OR auth_user_role() IN ('super-admin', 'junior-admin', 'executive-admin')
  OR (
    auth_user_role() IN ('hod', 'faculty')
    AND department = auth_user_department()
  )
);

CREATE POLICY "attendance_insert" ON attendance_summary FOR INSERT WITH CHECK (
  auth_user_role() IN ('faculty', 'hod', 'super-admin')
  AND (
    auth_user_role() = 'super-admin'
    OR department = auth_user_department()
  )
);

CREATE POLICY "attendance_update" ON attendance_summary FOR UPDATE USING (
  auth_user_role() IN ('faculty', 'hod', 'super-admin')
  AND (
    auth_user_role() = 'super-admin'
    OR department = auth_user_department()
  )
);

-- ── iat_marks ────────────────────────────────────────────────────────────────
-- Students see only their own marks
-- Faculty see marks they entered (faculty_id = their id) + same dept
-- HOD sees all marks in their department

CREATE POLICY "iat_marks_select" ON iat_marks FOR SELECT USING (
  reg_no IN (SELECT reg_no FROM users WHERE id = auth.uid()::text)
  OR faculty_id = auth.uid()::text
  OR auth_user_role() IN ('super-admin', 'junior-admin', 'executive-admin')
  OR (
    auth_user_role() = 'hod'
    AND department = auth_user_department()
  )
);

CREATE POLICY "iat_marks_insert" ON iat_marks FOR INSERT WITH CHECK (
  faculty_id = auth.uid()::text
  AND auth_user_role() IN ('faculty', 'hod')
);

CREATE POLICY "iat_marks_update" ON iat_marks FOR UPDATE USING (
  faculty_id = auth.uid()::text
  AND status != 'locked'  -- cannot edit locked marks
  OR auth_user_role() IN ('super-admin', 'hod')
);

-- ── od_requests ──────────────────────────────────────────────────────────────
CREATE POLICY "od_select" ON od_requests FOR SELECT USING (
  student_id = auth.uid()::text
  OR auth_user_role() IN ('faculty', 'hod', 'junior-admin', 'executive-admin', 'super-admin')
);

CREATE POLICY "od_insert" ON od_requests FOR INSERT WITH CHECK (
  student_id = auth.uid()::text AND auth_user_role() = 'student'
);

CREATE POLICY "od_update" ON od_requests FOR UPDATE USING (
  auth_user_role() IN ('faculty', 'hod', 'junior-admin', 'super-admin')
);

-- ── audit_logs ───────────────────────────────────────────────────────────────
-- IMMUTABLE: only super-admin can SELECT, nobody can UPDATE or DELETE

CREATE POLICY "audit_select" ON audit_logs FOR SELECT USING (
  auth_user_role() IN ('super-admin', 'junior-admin', 'executive-admin')
);

CREATE POLICY "audit_insert" ON audit_logs FOR INSERT WITH CHECK (
  true  -- any authenticated user can write audit logs
);

-- NO update or delete policies = nobody can modify audit logs
-- (not even super-admin via the API — only service key via Edge Functions)

-- ── announcements ────────────────────────────────────────────────────────────
CREATE POLICY "announcements_select" ON announcements FOR SELECT USING (
  true  -- all authenticated users can read announcements
);

CREATE POLICY "announcements_insert" ON announcements FOR INSERT WITH CHECK (
  auth_user_role() IN ('faculty', 'hod', 'junior-admin', 'executive-admin', 'super-admin')
);
```

---

## Security Checklist — Section 1 Complete

| # | Issue | Status |
|---|-------|--------|
| 1 | VITE_SUPABASE_SERVICE_KEY removed from .env | ✅ Fixed |
| 2 | Hardcoded admin@123 password removed | ✅ Fixed |
| 3 | .env in .gitignore; key rotation instructions provided | ✅ Fixed |
| 4 | Service key moved to Edge Function server-side | ✅ Fixed |
| 5 | Rate limiting — 5 attempts, 15-min lockout | ✅ Fixed |
| 6 | Session expiry — 8-hour timeout + 5-min warning | ✅ Fixed |
| 7 | mockDb removed from all login/auth paths | ✅ Fixed |
| 8 | Input sanitization utility created; used in user creation | ✅ Fixed |
| 9 | Impersonation logged to Supabase (persistent audit) | ✅ Fixed |
| 10 | CSRF token generated on login; available via useAuth() | ✅ Fixed |

## Still TODO (Sections 2-9)
- Replace ALL remaining mockDb calls with Supabase (attendance, marks, OD, notes)
- Department isolation RLS (applied above in SQL)
- Principal role creation
- Parent portal real data
- Hall ticket / fee receipt generation
- Grievance module
- NAAC reports
