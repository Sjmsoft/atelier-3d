// ============================================================================
// ATELIER 3D — ORDER, AI STYLE METADATA, TAILOR & 3D TENSION TYPES
// File: src/types/order.ts
// Purpose:  Centralizes bespoke Order lifecycle interfaces, AI Style Metadata,
//           Master Tailor profiles, and 3D Fit Tension Zone telemetry.
// ============================================================================

import {
  Measurements,
  MeasurementUnit,
  WearingEase,
} from '@/types/measurements';

export type UserRole = 'client' | 'tailor' | 'admin';

export type OrderStatus =
  | 'pending_allocation'
  | 'in_production'
  | 'quality_check'
  | 'dispatched'
  | 'delivered';

export type PaymentStatus = 'unpaid' | 'deposit_50_paid' | 'paid';

export type GarmentSilhouette =
  | 'double_breasted_suit'
  | 'single_breasted_blazer'
  | 'tuxedo'
  | 'overcoat'
  | 'mandarin_tunic';

export type LapelStyle =
  | 'peak_lapel'
  | 'notch_lapel'
  | 'shawl_collar'
  | 'mandarin_collar';

export type WeavePattern =
  | 'herringbone'
  | 'houndstooth'
  | 'twill'
  | 'pinstripe'
  | 'barathea';

export type ButtonHardwareStyle =
  | 'polished_brass'
  | 'savile_dark_horn'
  | 'mother_of_pearl'
  | 'silk_covered_formal';

export type ShoulderStructureStyle =
  | 'savile_roped_crown'
  | 'neapolitan_spalla_camicia'
  | 'structured_pagoda';

export type FitAdjustments = {
  chestEase: number; // -4.0 cm to +8.0 cm micro-offset
  waistSuppression: number; // -6.0 cm to +4.0 cm micro-offset
  hipEase?: number; // -3.0 cm to +6.0 cm micro-offset
  sleeveTaper: number; // -3.0 cm to +3.0 cm
  collarStyle: LapelStyle;
  garmentLengthOffset: number; // -4.0 cm to +6.0 cm
};

export type StyleMetadata = {
  garmentName: string;
  silhouette: GarmentSilhouette;
  dominantColorHex: string;
  secondaryColorHex: string;
  liningColorHex: string;
  weavePattern: WeavePattern;
  fabricComposition: string;
  fabricWeightGsm: number;
  drapeStiffness: number;
  surfaceRoughness: number;
  metalness: number;
  lapelStyle: LapelStyle;
  buttonConfiguration: '2x1_single' | '6x2_double' | '1x1_tuxedo' | '4_button_mandarin';
  ventStyle: 'double_side_vents' | 'single_center_vent' | 'ventless';
  confidenceScore: number;
  tailoringNotes: string[];
  estimatedBasePriceUsd: number;
  pbrRepeatScale: { u: number; v: number };
};

export type FitTensionLevel = 'relaxed' | 'ideal' | 'snug' | 'tight';

export type FitTensionZone = {
  id: 'chest' | 'waist' | 'hips' | 'shoulders' | 'sleeves' | 'thighs';
  zone:
    | 'Chest & Pectoral'
    | 'Waist & Cinched Dart'
    | 'Hips & Seat'
    | 'Shoulder & Deltoid'
    | 'Sleeve & Bicep Crown'
    | 'Upper Thigh & Rise';
  tensionLevel: FitTensionLevel;
  strainRatio: number; // -1.0 (relaxed drape) to +1.0 (tight strain)
  statusLabel: 'Sculpted Balance' | 'High Tension' | 'Relaxed Drape' | 'Tailored Ease';
  deltaCm: number;
  colorHex: string;
};

export type TailorProfile = {
  id: string;
  full_name: string;
  role: UserRole;
  specialty: string | null;
  phone: string | null;
  expo_push_token?: string | null;
  workshop_station?: string | null;
  created_at: string;
};

export type PostureAsymmetryMetrics = {
  rightShoulderDropCm: number;
  leftShoulderDropCm: number;
  forwardNeckPitchDeg: number;
  spinalLordosisIndex: 'balanced' | 'athletic_arch' | 'stooped_forward';
  scanConfidencePct: number;
  scannedAt: string | null;
};

export type SartorialDetails = {
  monogramText: string;
  monogramFont: 'savile_script' | 'roman_serif' | 'imperial_block';
  monogramThreadHex: string;
  liningColorHex: string;
  liningPattern: 'jacquard_paisley' | 'solid_bemberg_silk' | 'champagne_piped';
  buttonHardware: ButtonHardwareStyle;
  milaneseLapelThreadHex: string;
  shoulderStructure: ShoulderStructureStyle;
  pocketStyle: 'slanted_hacking_flaps' | 'jetted_formal' | 'neapolitan_patch';
  openJacketLiningView: boolean;
};

export type Tailor3DPinAnnotation = {
  id: string;
  zone:
    | 'Right Shoulder Acromion'
    | 'Chest Canvas Gorge'
    | 'Natural Waist Dart'
    | 'Left Surgeon Cuff'
    | 'Collar Neck Band';
  position3D: [number, number, number];
  authorName: string;
  note: string;
  recommendedEaseDeltaCm: number;
  clientApproved: boolean;
  createdAt: string;
};

export type WorkshopBasteCheckIn = {
  id: string;
  stageLabel: string;
  imageUrl: string;
  tailorComment: string;
  timestamp: string;
};

export type Order = {
  id: string;
  order_code: string;
  client_id: string;
  assigned_tailor_id: string | null;
  measurements_snapshot: Measurements;
  wearing_ease?: WearingEase;
  fit_adjustments: FitAdjustments;
  sartorial_details?: SartorialDetails;
  posture_metrics?: PostureAsymmetryMetrics;
  tailor_annotations?: Tailor3DPinAnnotation[];
  baste_checkins?: WorkshopBasteCheckIn[];
  reference_image_url: string;
  replicated_texture_url: string | null;
  ai_style_metadata: StyleMetadata;
  status: OrderStatus;
  expected_delivery_date: string | null;
  total_amount: number;
  paid_amount?: number;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  created_at: string;
  assigned_tailor?: TailorProfile | null;
  client?: TailorProfile | null;
};

export type ClientMeasurementRecord = {
  id: string;
  user_id: string;
  label: string;
  unit: MeasurementUnit;
  neck: number;
  shoulder_width: number;
  chest_or_bust: number;
  upper_bust_or_high_chest: number;
  natural_waist: number;
  sleeve_length: number;
  bicep: number;
  wrist: number;
  high_hip: number;
  full_hip: number;
  outseam: number;
  inseam: number;
  thigh: number;
  knee: number;
  calf: number;
  ankle: number;
  front_waist_length: number;
  back_waist_length: number;
  bust_apex_span: number | null;
  crotch_depth: number;
  total_height: number;
  measurements: Measurements;
  created_at?: string;
  updated_at: string;
};
