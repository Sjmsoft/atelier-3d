-- ============================================================================
-- ATELIER 3D — ONE-CLICK COMPLETE SUPABASE SQL EDITOR SETUP
-- File: supabase/full_setup_run_in_sql_editor.sql
-- Instructions:
--   1. Open your Supabase Project Dashboard -> SQL Editor -> "New query"
--   2. Copy and paste this entire file and click "Run"
--   3. It will idempotently create all Enums, Tables (profiles, 21-point
--      client_measurements, orders), Triggers, RLS Policies, Storage Buckets
--      (reference_photos, generated_textures, garment_models), and Realtime
--      subscriptions.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMS & CUSTOM TYPES
-- ============================================================================
DO $$ BEGIN
    CREATE TYPE public.user_role AS ENUM ('client', 'tailor', 'admin');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.measurement_unit AS ENUM ('cm', 'in');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.order_status AS ENUM (
        'pending_allocation',
        'in_production',
        'quality_check',
        'dispatched',
        'delivered'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.payment_status AS ENUM ('unpaid', 'deposit_50_paid', 'paid');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 2. PROFILES TABLE (public.profiles)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'client',
    specialty TEXT,
    phone TEXT,
    expo_push_token TEXT,
    workshop_station TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role, specialty, phone)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'client'),
        NEW.raw_user_meta_data->>'specialty',
        NEW.raw_user_meta_data->>'phone'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 3. 21-POINT CLIENT BIOMETRIC MEASUREMENTS TABLE (public.client_measurements)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.client_measurements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
    label TEXT NOT NULL DEFAULT 'Primary Profile',
    unit public.measurement_unit NOT NULL DEFAULT 'cm',
    -- Core Upper Body (8)
    neck NUMERIC(6,2) NOT NULL DEFAULT 39.50 CHECK (neck > 0),
    shoulder_width NUMERIC(6,2) NOT NULL DEFAULT 46.50 CHECK (shoulder_width > 0),
    chest_or_bust NUMERIC(6,2) NOT NULL DEFAULT 100.00 CHECK (chest_or_bust > 0),
    upper_bust_or_high_chest NUMERIC(6,2) NOT NULL DEFAULT 97.50 CHECK (upper_bust_or_high_chest > 0),
    natural_waist NUMERIC(6,2) NOT NULL DEFAULT 81.00 CHECK (natural_waist > 0),
    sleeve_length NUMERIC(6,2) NOT NULL DEFAULT 64.00 CHECK (sleeve_length > 0),
    bicep NUMERIC(6,2) NOT NULL DEFAULT 34.50 CHECK (bicep > 0),
    wrist NUMERIC(6,2) NOT NULL DEFAULT 17.50 CHECK (wrist > 0),
    -- Core Lower Body (8)
    high_hip NUMERIC(6,2) NOT NULL DEFAULT 90.00 CHECK (high_hip > 0),
    full_hip NUMERIC(6,2) NOT NULL DEFAULT 96.00 CHECK (full_hip > 0),
    outseam NUMERIC(6,2) NOT NULL DEFAULT 106.00 CHECK (outseam > 0),
    inseam NUMERIC(6,2) NOT NULL DEFAULT 82.00 CHECK (inseam > 0),
    thigh NUMERIC(6,2) NOT NULL DEFAULT 57.50 CHECK (thigh > 0),
    knee NUMERIC(6,2) NOT NULL DEFAULT 39.00 CHECK (knee > 0),
    calf NUMERIC(6,2) NOT NULL DEFAULT 37.50 CHECK (calf > 0),
    ankle NUMERIC(6,2) NOT NULL DEFAULT 23.00 CHECK (ankle > 0),
    -- Vertical & Torso Balance (5)
    front_waist_length NUMERIC(6,2) NOT NULL DEFAULT 44.50 CHECK (front_waist_length > 0),
    back_waist_length NUMERIC(6,2) NOT NULL DEFAULT 45.50 CHECK (back_waist_length > 0),
    bust_apex_span NUMERIC(6,2) NULL CHECK (bust_apex_span IS NULL OR bust_apex_span > 0),
    crotch_depth NUMERIC(6,2) NOT NULL DEFAULT 26.50 CHECK (crotch_depth > 0),
    total_height NUMERIC(6,2) NOT NULL DEFAULT 179.00 CHECK (total_height > 0),
    -- Complete JSONB Snapshot for 1-Step 3D Hydration
    measurements JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_measurements_user_id
    ON public.client_measurements(user_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_measurements_set_updated_at ON public.client_measurements;
CREATE TRIGGER trg_client_measurements_set_updated_at
    BEFORE UPDATE ON public.client_measurements
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. BESPOKE ORDERS TABLE (public.orders)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.generate_atelier_order_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    yr TEXT := to_char(NOW(), 'YYYY');
    rand_digits TEXT := lpad(floor(random() * 9000 + 1000)::text, 4, '0');
BEGIN
    RETURN 'ATL-' || yr || '-' || rand_digits;
END;
$$;

CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code TEXT NOT NULL UNIQUE DEFAULT public.generate_atelier_order_code(),
    client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    assigned_tailor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    measurements_snapshot JSONB NOT NULL,
    wearing_ease JSONB NOT NULL DEFAULT '{
        "chestEase": 4.5,
        "waistEase": 3.0,
        "hipEase": 4.0,
        "sleeveEase": 2.2,
        "fitProfile": "tailored"
    }'::jsonb,
    fit_adjustments JSONB NOT NULL DEFAULT '{
        "chestEase": 2.0,
        "waistSuppression": -1.5,
        "hipEase": 1.5,
        "sleeveTaper": 0.0,
        "collarStyle": "peak_lapel",
        "garmentLengthOffset": 0.0
    }'::jsonb,
    reference_image_url TEXT NOT NULL,
    replicated_texture_url TEXT,
    ai_style_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status public.order_status NOT NULL DEFAULT 'pending_allocation',
    expected_delivery_date DATE,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 2250.00,
    payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
    payment_reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_client_id ON public.orders(client_id);
CREATE INDEX IF NOT EXISTS idx_orders_assigned_tailor_id ON public.orders(assigned_tailor_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles are readable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are readable by authenticated users"
    ON public.profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile or admins can update any" ON public.profiles;
CREATE POLICY "Users can update their own profile or admins can update any"
    ON public.profiles FOR UPDATE TO authenticated
    USING (auth.uid() = id OR public.current_user_role() = 'admin')
    WITH CHECK (auth.uid() = id OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "Clients read own measurements; tailors and admins read all" ON public.client_measurements;
CREATE POLICY "Clients read own measurements; tailors and admins read all"
    ON public.client_measurements FOR SELECT TO authenticated
    USING (auth.uid() = user_id OR public.current_user_role() IN ('admin', 'tailor'));

DROP POLICY IF EXISTS "Clients can insert their own measurements" ON public.client_measurements;
CREATE POLICY "Clients can insert their own measurements"
    ON public.client_measurements FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Clients can update their own measurements" ON public.client_measurements;
CREATE POLICY "Clients can update their own measurements"
    ON public.client_measurements FOR UPDATE TO authenticated
    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Clients can delete their own measurements" ON public.client_measurements;
CREATE POLICY "Clients can delete their own measurements"
    ON public.client_measurements FOR DELETE TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Clients read own orders, tailors read assigned, admins read all" ON public.orders;
CREATE POLICY "Clients read own orders, tailors read assigned, admins read all"
    ON public.orders FOR SELECT TO authenticated
    USING (client_id = auth.uid() OR assigned_tailor_id = auth.uid() OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "Clients can create their own orders" ON public.orders;
CREATE POLICY "Clients can create their own orders"
    ON public.orders FOR INSERT TO authenticated
    WITH CHECK (client_id = auth.uid() OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "Clients update own orders (payment), tailors update assigned, admins update all" ON public.orders;
CREATE POLICY "Clients update own orders (payment), tailors update assigned, admins update all"
    ON public.orders FOR UPDATE TO authenticated
    USING (client_id = auth.uid() OR assigned_tailor_id = auth.uid() OR public.current_user_role() = 'admin')
    WITH CHECK (client_id = auth.uid() OR assigned_tailor_id = auth.uid() OR public.current_user_role() = 'admin');

-- ============================================================================
-- 6. STORAGE BUCKETS & RLS POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('reference_photos', 'reference_photos', true, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('generated_textures', 'generated_textures', true, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
    ('garment_models', 'garment_models', true, 52428800, ARRAY['model/gltf-binary', 'model/gltf+json', 'application/octet-stream'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read access for reference_photos" ON storage.objects;
CREATE POLICY "Public read access for reference_photos"
    ON storage.objects FOR SELECT
    USING (bucket_id IN ('reference_photos', 'generated_textures', 'garment_models'));

DROP POLICY IF EXISTS "Authenticated users can upload to reference_photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload to reference_photos"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id IN ('reference_photos', 'generated_textures', 'garment_models'));

DROP POLICY IF EXISTS "Authenticated users can update own storage objects" ON storage.objects;
CREATE POLICY "Authenticated users can update own storage objects"
    ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id IN ('reference_photos', 'generated_textures', 'garment_models'));

-- ============================================================================
-- 7. SUPABASE REALTIME PUBLICATION & API ROLE GRANTS
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'orders'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;


