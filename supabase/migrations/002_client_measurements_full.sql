-- ============================================================================
-- ATELIER 3D — BESPOKE FASHION & VIRTUAL FITTING STUDIO
-- Migration: 002_client_measurements_full.sql
-- Purpose:  Upgrades `public.client_measurements` to a full 21-point Savile Row
--           anatomical schema (Upper Body, Lower Body, Vertical & Torso Balance)
--           with numeric(6,2) CHECK (> 0) constraints, adds `wearing_ease` to
--           `public.orders`, and installs `set_updated_at()` triggers and RLS.
-- ============================================================================

-- 1. Auto-update timestamp trigger function (`set_updated_at()`)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 2. Upgrade `public.client_measurements` with all 21 snake_case anatomical columns
ALTER TABLE public.client_measurements
    ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT 'Primary Profile',
    -- Core Upper Body (8)
    ADD COLUMN IF NOT EXISTS neck NUMERIC(6,2) NOT NULL DEFAULT 40.00 CHECK (neck > 0),
    ADD COLUMN IF NOT EXISTS shoulder_width NUMERIC(6,2) NOT NULL DEFAULT 46.50 CHECK (shoulder_width > 0),
    ADD COLUMN IF NOT EXISTS chest_or_bust NUMERIC(6,2) NOT NULL DEFAULT 100.00 CHECK (chest_or_bust > 0),
    ADD COLUMN IF NOT EXISTS upper_bust_or_high_chest NUMERIC(6,2) NOT NULL DEFAULT 97.50 CHECK (upper_bust_or_high_chest > 0),
    ADD COLUMN IF NOT EXISTS natural_waist NUMERIC(6,2) NOT NULL DEFAULT 82.00 CHECK (natural_waist > 0),
    ADD COLUMN IF NOT EXISTS sleeve_length NUMERIC(6,2) NOT NULL DEFAULT 64.00 CHECK (sleeve_length > 0),
    ADD COLUMN IF NOT EXISTS bicep NUMERIC(6,2) NOT NULL DEFAULT 34.50 CHECK (bicep > 0),
    ADD COLUMN IF NOT EXISTS wrist NUMERIC(6,2) NOT NULL DEFAULT 17.50 CHECK (wrist > 0),
    -- Core Lower Body (8)
    ADD COLUMN IF NOT EXISTS high_hip NUMERIC(6,2) NOT NULL DEFAULT 91.00 CHECK (high_hip > 0),
    ADD COLUMN IF NOT EXISTS full_hip NUMERIC(6,2) NOT NULL DEFAULT 98.00 CHECK (full_hip > 0),
    ADD COLUMN IF NOT EXISTS outseam NUMERIC(6,2) NOT NULL DEFAULT 106.00 CHECK (outseam > 0),
    ADD COLUMN IF NOT EXISTS inseam NUMERIC(6,2) NOT NULL DEFAULT 82.00 CHECK (inseam > 0),
    ADD COLUMN IF NOT EXISTS thigh NUMERIC(6,2) NOT NULL DEFAULT 58.00 CHECK (thigh > 0),
    ADD COLUMN IF NOT EXISTS knee NUMERIC(6,2) NOT NULL DEFAULT 39.50 CHECK (knee > 0),
    ADD COLUMN IF NOT EXISTS calf NUMERIC(6,2) NOT NULL DEFAULT 37.50 CHECK (calf > 0),
    ADD COLUMN IF NOT EXISTS ankle NUMERIC(6,2) NOT NULL DEFAULT 23.00 CHECK (ankle > 0),
    -- Vertical & Torso Balance (5)
    ADD COLUMN IF NOT EXISTS front_waist_length NUMERIC(6,2) NOT NULL DEFAULT 44.50 CHECK (front_waist_length > 0),
    ADD COLUMN IF NOT EXISTS back_waist_length NUMERIC(6,2) NOT NULL DEFAULT 45.50 CHECK (back_waist_length > 0),
    ADD COLUMN IF NOT EXISTS bust_apex_span NUMERIC(6,2) NULL CHECK (bust_apex_span IS NULL OR bust_apex_span > 0),
    ADD COLUMN IF NOT EXISTS crotch_depth NUMERIC(6,2) NOT NULL DEFAULT 26.50 CHECK (crotch_depth > 0),
    ADD COLUMN IF NOT EXISTS total_height NUMERIC(6,2) NOT NULL DEFAULT 179.00 CHECK (total_height > 0),
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Attach `set_updated_at()` trigger to `public.client_measurements`
DROP TRIGGER IF EXISTS trg_client_measurements_set_updated_at ON public.client_measurements;
CREATE TRIGGER trg_client_measurements_set_updated_at
    BEFORE UPDATE ON public.client_measurements
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Add `wearing_ease` JSONB column to `public.orders`
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS wearing_ease JSONB NOT NULL DEFAULT '{
        "chestEase": 4.0,
        "waistEase": 3.0,
        "hipEase": 4.0,
        "sleeveEase": 2.0,
        "fitProfile": "tailored"
    }'::jsonb;

-- 4. Ensure RLS Policies on `public.client_measurements` allow Client CRUD and Admin/Tailor Read
ALTER TABLE public.client_measurements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clients can delete their own measurements" ON public.client_measurements;
CREATE POLICY "Clients can delete their own measurements"
    ON public.client_measurements
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);
