// ============================================================================
// ATELIER 3D — TYPED SUPABASE CLIENT & 21-POINT DATABASE CONTRACTS (V4)
// File: src/lib/supabase.ts
// Re-exports all domain interfaces from `src/types/measurements.ts` and
// `src/types/order.ts` and binds the typed Supabase PostgreSQL client.
// ============================================================================

import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import {
  CoreLowerMeasurements,
  CoreUpperMeasurements,
  FitProfile,
  MeasurementCategory,
  Measurements,
  MeasurementUnit,
  VerticalTailoringMeasurements,
  WearingEase,
} from '@/types/measurements';

import {
  ButtonHardwareStyle,
  ClientMeasurementRecord,
  FitAdjustments,
  FitTensionLevel,
  FitTensionZone,
  GarmentSilhouette,
  LapelStyle,
  Order,
  OrderStatus,
  PaymentStatus,
  PostureAsymmetryMetrics,
  SartorialDetails,
  ShoulderStructureStyle,
  StyleMetadata,
  Tailor3DPinAnnotation,
  TailorProfile,
  UserRole,
  WeavePattern,
  WorkshopBasteCheckIn,
} from '@/types/order';

export type {
  CoreUpperMeasurements,
  CoreLowerMeasurements,
  VerticalTailoringMeasurements,
  Measurements,
  MeasurementUnit,
  MeasurementCategory,
  FitProfile,
  WearingEase,
  UserRole,
  OrderStatus,
  PaymentStatus,
  GarmentSilhouette,
  LapelStyle,
  WeavePattern,
  ButtonHardwareStyle,
  ShoulderStructureStyle,
  FitAdjustments,
  FitTensionLevel,
  FitTensionZone,
  PostureAsymmetryMetrics,
  SartorialDetails,
  Tailor3DPinAnnotation,
  WorkshopBasteCheckIn,
};

// Backwards-compatible aliases used across components
export type BiometricMeasurements = Measurements;
export type AIStyleMetadata = StyleMetadata;
export type ProfileRow = TailorProfile;
export type ClientMeasurementsRow = ClientMeasurementRecord;
export type OrderRow = Order;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          full_name: string;
          role: UserRole;
          specialty?: string | null;
          phone?: string | null;
          expo_push_token?: string | null;
          workshop_station?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: UserRole;
          specialty?: string | null;
          phone?: string | null;
          expo_push_token?: string | null;
          workshop_station?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      client_measurements: {
        Row: ClientMeasurementsRow;
        Insert: {
          id?: string;
          user_id: string;
          label?: string;
          unit: MeasurementUnit;
          neck?: number;
          shoulder_width?: number;
          chest_or_bust?: number;
          upper_bust_or_high_chest?: number;
          natural_waist?: number;
          sleeve_length?: number;
          bicep?: number;
          wrist?: number;
          high_hip?: number;
          full_hip?: number;
          outseam?: number;
          inseam?: number;
          thigh?: number;
          knee?: number;
          calf?: number;
          ankle?: number;
          front_waist_length?: number;
          back_waist_length?: number;
          bust_apex_span?: number | null;
          crotch_depth?: number;
          total_height?: number;
          measurements: BiometricMeasurements;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          label?: string;
          unit?: MeasurementUnit;
          neck?: number;
          shoulder_width?: number;
          chest_or_bust?: number;
          upper_bust_or_high_chest?: number;
          natural_waist?: number;
          sleeve_length?: number;
          bicep?: number;
          wrist?: number;
          high_hip?: number;
          full_hip?: number;
          outseam?: number;
          inseam?: number;
          thigh?: number;
          knee?: number;
          calf?: number;
          ankle?: number;
          front_waist_length?: number;
          back_waist_length?: number;
          bust_apex_span?: number | null;
          crotch_depth?: number;
          total_height?: number;
          measurements?: BiometricMeasurements;
          updated_at?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: OrderRow;
        Insert: {
          id?: string;
          order_code?: string;
          client_id: string;
          assigned_tailor_id?: string | null;
          measurements_snapshot: BiometricMeasurements;
          wearing_ease?: WearingEase;
          fit_adjustments: FitAdjustments;
          reference_image_url: string;
          replicated_texture_url?: string | null;
          ai_style_metadata: AIStyleMetadata;
          status?: OrderStatus;
          expected_delivery_date?: string | null;
          total_amount: number;
          payment_status?: PaymentStatus;
          payment_reference?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_code?: string;
          client_id?: string;
          assigned_tailor_id?: string | null;
          measurements_snapshot?: BiometricMeasurements;
          wearing_ease?: WearingEase;
          fit_adjustments?: FitAdjustments;
          reference_image_url?: string;
          replicated_texture_url?: string | null;
          ai_style_metadata?: AIStyleMetadata;
          status?: OrderStatus;
          expected_delivery_date?: string | null;
          total_amount?: number;
          payment_status?: PaymentStatus;
          payment_reference?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      user_role: UserRole;
      measurement_unit: MeasurementUnit;
      order_status: OrderStatus;
      payment_status: PaymentStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://atelier3d-bespoke.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF0ZWxpZXIzZC1iZXNwb2tlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA0MTkyMDAsImV4cCI6MjA0NTk5NTIwMH0.atelier3d_public_anon_signature';

export const isSupabaseConfigured = Boolean(
  process.env.EXPO_PUBLIC_SUPABASE_URL &&
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.EXPO_PUBLIC_SUPABASE_URL.includes('atelier3d-bespoke.supabase.co')
);

const safeAuthStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return null;
    }
    return AsyncStorage.getItem(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return;
    }
    await AsyncStorage.setItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return;
    }
    await AsyncStorage.removeItem(key);
  },
};

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: safeAuthStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
