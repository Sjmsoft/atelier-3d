-- ============================================================================
-- ATELIER 3D — BESPOKE FASHION & VIRTUAL FITTING STUDIO
-- Migration: 001_initial_schema.sql
-- Database: Supabase PostgreSQL 15+
-- Includes: Core Tables, Triggers, Row-Level Security (RLS), Storage Policies,
--           and Realtime Publication bindings.
-- ============================================================================

-- Enable UUID generation extension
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
    CREATE TYPE public.payment_status AS ENUM ('unpaid', 'paid');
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

COMMENT ON TABLE public.profiles IS 'Bespoke studio users: clients, master tailors, and workshop admins.';

-- Automatically provision a profile row when a new auth.users entry is created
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
-- 3. CLIENT BIOMETRIC MEASUREMENTS TABLE (public.client_measurements)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.client_measurements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
    unit public.measurement_unit NOT NULL DEFAULT 'cm',
    measurements JSONB NOT NULL DEFAULT '{
        "height": 178,
        "chest": 100,
        "waist": 84,
        "hips": 98,
        "shoulderWidth": 46,
        "sleeveLength": 64,
        "neck": 40,
        "inseam": 82
    }'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_measurements_user_id
    ON public.client_measurements(user_id);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_client_measurements_updated_at ON public.client_measurements;
CREATE TRIGGER trg_client_measurements_updated_at
    BEFORE UPDATE ON public.client_measurements
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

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
    fit_adjustments JSONB NOT NULL DEFAULT '{
        "chestEase": 2.0,
        "waistSuppression": -1.5,
        "sleeveTaper": 0.0,
        "collarStyle": "peak_lapel",
        "garmentLengthOffset": 0.0
    }'::jsonb,
    reference_image_url TEXT NOT NULL,
    replicated_texture_url TEXT,
    ai_style_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status public.order_status NOT NULL DEFAULT 'pending_allocation',
    expected_delivery_date DATE,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 1850.00,
    payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
    payment_reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_client_id ON public.orders(client_id);
CREATE INDEX IF NOT EXISTS idx_orders_assigned_tailor_id ON public.orders(assigned_tailor_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

-- ============================================================================
-- 5. HELPER FUNCTIONS FOR ROLE-BASED ACCESS CONTROL (RBAC)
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

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 6.1 Profiles Policies
DROP POLICY IF EXISTS "Profiles are readable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are readable by authenticated users"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile or admins can update any" ON public.profiles;
CREATE POLICY "Users can update their own profile or admins can update any"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id OR public.current_user_role() = 'admin')
    WITH CHECK (auth.uid() = id OR public.current_user_role() = 'admin');

-- 6.2 Client Measurements Policies
DROP POLICY IF EXISTS "Clients read own measurements; tailors and admins read all" ON public.client_measurements;
CREATE POLICY "Clients read own measurements; tailors and admins read all"
    ON public.client_measurements
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id
        OR public.current_user_role() IN ('admin', 'tailor')
    );

DROP POLICY IF EXISTS "Clients can insert their own measurements" ON public.client_measurements;
CREATE POLICY "Clients can insert their own measurements"
    ON public.client_measurements
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Clients can update their own measurements" ON public.client_measurements;
CREATE POLICY "Clients can update their own measurements"
    ON public.client_measurements
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 6.3 Orders Policies
DROP POLICY IF EXISTS "Clients read own orders, tailors read assigned, admins read all" ON public.orders;
CREATE POLICY "Clients read own orders, tailors read assigned, admins read all"
    ON public.orders
    FOR SELECT
    TO authenticated
    USING (
        client_id = auth.uid()
        OR assigned_tailor_id = auth.uid()
        OR public.current_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "Clients can create their own orders" ON public.orders;
CREATE POLICY "Clients can create their own orders"
    ON public.orders
    FOR INSERT
    TO authenticated
    WITH CHECK (
        client_id = auth.uid()
        OR public.current_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "Clients update own orders (payment), tailors update assigned, admins update all" ON public.orders;
CREATE POLICY "Clients update own orders (payment), tailors update assigned, admins update all"
    ON public.orders
    FOR UPDATE
    TO authenticated
    USING (
        client_id = auth.uid()
        OR assigned_tailor_id = auth.uid()
        OR public.current_user_role() = 'admin'
    )
    WITH CHECK (
        client_id = auth.uid()
        OR assigned_tailor_id = auth.uid()
        OR public.current_user_role() = 'admin'
    );

-- ============================================================================
-- 7. STORAGE BUCKETS & RLS POLICIES
--    Buckets: reference_photos, generated_textures, garment_models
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

-- Public Read Policies for Buckets
DROP POLICY IF EXISTS "Public read access for reference_photos" ON storage.objects;
CREATE POLICY "Public read access for reference_photos"
    ON storage.objects FOR SELECT
    USING (bucket_id IN ('reference_photos', 'generated_textures', 'garment_models'));

-- Authenticated Upload Policies
DROP POLICY IF EXISTS "Authenticated users can upload to reference_photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload to reference_photos"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id IN ('reference_photos', 'generated_textures', 'garment_models'));

DROP POLICY IF EXISTS "Authenticated users can update own storage objects" ON storage.objects;
CREATE POLICY "Authenticated users can update own storage objects"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (bucket_id IN ('reference_photos', 'generated_textures', 'garment_models'));

-- ============================================================================
-- 8. SUPABASE REALTIME PUBLICATION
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
