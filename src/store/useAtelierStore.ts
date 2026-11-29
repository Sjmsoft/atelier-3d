// ============================================================================
// ATELIER 3D — 21-POINT BIOMETRIC, WEARING EASE & 3D WORKFLOW STORE (V4)
// File: src/store/useAtelierStore.ts
// Purpose:  High-frequency Zustand store driving 60fps Three.js morph targets
//           from 21 anatomical body measurements + separate WearingEase
//           (`slim` | `tailored` | `relaxed`), AI style replication, and
//           end-to-end bespoke order tracking.
// ============================================================================

import { create } from 'zustand';
import {
  AIStyleMetadata,
  BiometricMeasurements,
  FitAdjustments,
  FitProfile,
  FitTensionZone,
  MeasurementUnit,
  OrderRow,
  OrderStatus,
  PaymentStatus,
  PostureAsymmetryMetrics,
  ProfileRow,
  SartorialDetails,
  Tailor3DPinAnnotation,
  UserRole,
  WearingEase,
  WorkshopBasteCheckIn,
} from '@/lib/supabase';
import {
  CM_PER_INCH,
  convertLength,
  syncMeasurementsAliases,
  WEARING_EASE_PRESETS,
} from '@/types/measurements';
import {
  BASELINE_EU48_MEASUREMENTS,
  compute21PointTensionZones,
} from '@/utils/biometricTo3D';

export type CameraPreset = 'front' | 'three_quarter' | 'side' | 'back' | 'collar_closeup';
export type StudioStage = 1 | 2 | 3 | 4 | 5;
export type TensionZoneMetrics = FitTensionZone;

export { CM_PER_INCH, WEARING_EASE_PRESETS };

export const SIZE_PRESETS: Record<
  'EU 46 / Slim' | 'EU 48 / Athletic' | 'EU 50 / Regular' | 'EU 52 / Executive' | 'EU 54 / Sovereign',
  BiometricMeasurements
> = {
  'EU 46 / Slim': {
    // Upper (8)
    neck: 38.0,
    shoulderWidth: 43.5,
    chestOrBust: 92.0,
    upperBustOrHighChest: 90.0,
    naturalWaist: 76.0,
    sleeveLength: 62.0,
    bicep: 32.0,
    wrist: 16.5,
    // Lower (8)
    highHip: 85.0,
    fullHip: 92.0,
    outseam: 103.0,
    inseam: 80.0,
    thigh: 54.0,
    knee: 37.0,
    calf: 35.5,
    ankle: 22.0,
    // Vertical (5)
    frontWaistLength: 43.0,
    backWaistLength: 44.0,
    bustApexSpan: 19.5,
    crotchDepth: 25.5,
    totalHeight: 174.0,
    // Aliases
    height: 174.0,
    chest: 92.0,
    waist: 76.0,
    hips: 92.0,
  },
  'EU 48 / Athletic': { ...BASELINE_EU48_MEASUREMENTS },
  'EU 50 / Regular': {
    neck: 41.0,
    shoulderWidth: 47.5,
    chestOrBust: 104.0,
    upperBustOrHighChest: 101.0,
    naturalWaist: 88.0,
    sleeveLength: 65.0,
    bicep: 36.5,
    wrist: 18.0,
    highHip: 95.0,
    fullHip: 101.0,
    outseam: 108.0,
    inseam: 83.5,
    thigh: 60.0,
    knee: 40.5,
    calf: 39.0,
    ankle: 23.5,
    frontWaistLength: 45.5,
    backWaistLength: 46.5,
    bustApexSpan: 21.0,
    crotchDepth: 27.5,
    totalHeight: 182.0,
    height: 182.0,
    chest: 104.0,
    waist: 88.0,
    hips: 101.0,
  },
  'EU 52 / Executive': {
    neck: 42.5,
    shoulderWidth: 49.0,
    chestOrBust: 110.0,
    upperBustOrHighChest: 106.5,
    naturalWaist: 96.0,
    sleeveLength: 66.0,
    bicep: 38.5,
    wrist: 18.8,
    highHip: 101.0,
    fullHip: 106.0,
    outseam: 110.0,
    inseam: 84.5,
    thigh: 63.0,
    knee: 42.0,
    calf: 40.5,
    ankle: 24.5,
    frontWaistLength: 46.5,
    backWaistLength: 47.5,
    bustApexSpan: 22.0,
    crotchDepth: 28.5,
    totalHeight: 185.0,
    height: 185.0,
    chest: 110.0,
    waist: 96.0,
    hips: 106.0,
  },
  'EU 54 / Sovereign': {
    neck: 44.0,
    shoulderWidth: 51.0,
    chestOrBust: 116.0,
    upperBustOrHighChest: 112.0,
    naturalWaist: 104.0,
    sleeveLength: 67.5,
    bicep: 40.5,
    wrist: 19.5,
    highHip: 107.0,
    fullHip: 112.0,
    outseam: 111.5,
    inseam: 85.5,
    thigh: 66.0,
    knee: 43.5,
    calf: 42.0,
    ankle: 25.0,
    frontWaistLength: 47.5,
    backWaistLength: 48.5,
    bustApexSpan: 23.0,
    crotchDepth: 29.5,
    totalHeight: 188.0,
    height: 188.0,
    chest: 116.0,
    waist: 104.0,
    hips: 112.0,
  },
};

export const MASTER_TAILORS_ROSTER: ProfileRow[] = [
  {
    id: 'tailor-savile-01',
    full_name: 'Lord Julian Vance',
    role: 'tailor',
    specialty: 'Master Cutter — Structured Savile Row Chest Canvas & Double-Breasted Silhouettes',
    phone: '+44 20 7946 0192',
    workshop_station: 'Station I • Savile Row Cutting Table A',
    created_at: '2025-01-12T09:00:00Z',
  },
  {
    id: 'tailor-milano-02',
    full_name: 'Maestro Matteo Conti',
    role: 'tailor',
    specialty: 'Neapolitan Spalla Camicia Shoulders & Unstructured Cashmere Drape',
    phone: '+39 02 9475 8821',
    workshop_station: 'Station II • Via Montenapoleone Wing',
    created_at: '2025-02-04T09:00:00Z',
  },
  {
    id: 'tailor-lagos-03',
    full_name: 'Chief Adewale Okonkwo',
    role: 'tailor',
    specialty: 'Ceremonial Mandarin Tunics, Evening Barathea & Hand-Rolled Silk Facings',
    phone: '+234 809 442 8810',
    workshop_station: 'Station III • Victoria Island Bespoke Guild',
    created_at: '2025-03-18T09:00:00Z',
  },
  {
    id: 'tailor-paris-04',
    full_name: 'Madame Céleste Laurent',
    role: 'tailor',
    specialty: 'Haute Couture Eveningwear, Satin Shawl Lapels & Precision Bias Construction',
    phone: '+33 1 42 68 55 19',
    workshop_station: 'Station IV • Place Vendôme Atelier',
    created_at: '2025-04-02T09:00:00Z',
  },
];

export const DEFAULT_AI_METADATA: AIStyleMetadata = {
  garmentName: 'Mayfair Double-Breasted Savile Row Suit',
  silhouette: 'double_breasted_suit',
  dominantColorHex: '#1B2432',
  secondaryColorHex: '#2C3A4E',
  liningColorHex: '#C5A059',
  weavePattern: 'pinstripe',
  fabricComposition: '100% Super 160s Extrafine Australian Merino Wool',
  fabricWeightGsm: 285,
  drapeStiffness: 0.72,
  surfaceRoughness: 0.68,
  metalness: 0.12,
  lapelStyle: 'peak_lapel',
  buttonConfiguration: '6x2_double',
  ventStyle: 'double_side_vents',
  confidenceScore: 0.97,
  tailoringNotes: [
    'Full floating horsehair canvas chest construction with hand-padded lapels',
    'Roped sleevehead crown with 4 functioning horn surgeon cuff buttons',
    'Chalk-stripe alignment across dart suppression and pocket jetting',
    'Bemberg Cupro champagne jacquard interior lining with hand-pick stitching',
  ],
  estimatedBasePriceUsd: 2250,
  pbrRepeatScale: { u: 6, v: 6 },
};

export const DEFAULT_SARTORIAL_DETAILS: SartorialDetails = {
  monogramText: 'A.S.',
  monogramFont: 'savile_script',
  monogramThreadHex: '#C5A059',
  liningColorHex: '#5E1928',
  liningPattern: 'jacquard_paisley',
  buttonHardware: 'polished_brass',
  milaneseLapelThreadHex: '#C5A059',
  shoulderStructure: 'savile_roped_crown',
  pocketStyle: 'slanted_hacking_flaps',
  openJacketLiningView: false,
};

export const DEFAULT_POSTURE_METRICS: PostureAsymmetryMetrics = {
  rightShoulderDropCm: -0.5,
  leftShoulderDropCm: 0.0,
  forwardNeckPitchDeg: 2.2,
  spinalLordosisIndex: 'athletic_arch',
  scanConfidencePct: 98.4,
  scannedAt: null,
};

export const INITIAL_TAILOR_3D_PINS: Tailor3DPinAnnotation[] = [
  {
    id: 'pin-savile-01',
    zone: 'Right Shoulder Acromion',
    position3D: [0.36, 0.65, 0.04],
    authorName: 'Lord Julian Vance',
    note: 'Added 0.5cm horsehair wadding pad on right shoulder crown to level natural acromion drop.',
    recommendedEaseDeltaCm: 0.5,
    clientApproved: true,
    createdAt: '2026-11-27T11:30:00Z',
  },
  {
    id: 'pin-savile-02',
    zone: 'Left Surgeon Cuff',
    position3D: [-0.41, 0.14, 0.05],
    authorName: 'Lord Julian Vance',
    note: 'Widened left surgeon cuff by +0.4cm for Patek/chronograph dress watch clearance.',
    recommendedEaseDeltaCm: 0.4,
    clientApproved: true,
    createdAt: '2026-11-27T14:15:00Z',
  },
];

export const INITIAL_BASTE_CHECKINS: WorkshopBasteCheckIn[] = [
  {
    id: 'baste-01',
    stageLabel: 'Chalk Pattern Draft & Floating Horsehair Canvas Baste',
    imageUrl:
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=80',
    tailorComment:
      'Paper block struck on Cutting Table A. Chalk stripe continuity verified across front darts and peak lapel gorge.',
    timestamp: '2026-11-27T16:40:00Z',
  },
];

const INITIAL_DEMO_ORDERS: OrderRow[] = [
  {
    id: 'ord-2026-8841',
    order_code: 'ATL-2026-8841',
    client_id: 'client-alexander-01',
    assigned_tailor_id: 'tailor-savile-01',
    measurements_snapshot: { ...SIZE_PRESETS['EU 48 / Athletic'] },
    wearing_ease: { ...WEARING_EASE_PRESETS.tailored },
    fit_adjustments: {
      chestEase: 2.0,
      waistSuppression: -2.5,
      hipEase: 1.5,
      sleeveTaper: -0.8,
      collarStyle: 'peak_lapel',
      garmentLengthOffset: 0.5,
    },
    sartorial_details: { ...DEFAULT_SARTORIAL_DETAILS },
    posture_metrics: { ...DEFAULT_POSTURE_METRICS },
    tailor_annotations: [...INITIAL_TAILOR_3D_PINS],
    baste_checkins: [...INITIAL_BASTE_CHECKINS],
    reference_image_url:
      'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=80',
    replicated_texture_url: null,
    ai_style_metadata: DEFAULT_AI_METADATA,
    status: 'in_production',
    expected_delivery_date: '2026-12-18',
    total_amount: 2250.0,
    paid_amount: 0,
    payment_status: 'unpaid',
    payment_reference: null,
    created_at: '2026-11-26T14:20:00Z',
    assigned_tailor: MASTER_TAILORS_ROSTER[0],
    client: {
      id: 'client-alexander-01',
      full_name: 'Alexander Sterling',
      role: 'client',
      specialty: null,
      phone: '+44 7700 900412',
      created_at: '2026-10-01T10:00:00Z',
    },
  },
];

export interface RealtimeDispatchBanner {
  id: string;
  orderCode: string;
  tailorName: string;
  workshopStation: string;
  expectedDeliveryDate: string;
  status: OrderStatus;
  timestamp: string;
}

interface AtelierState {
  currentUser: ProfileRow;
  isAuthenticated: boolean;
  setCurrentUser: (profile: ProfileRow) => void;
  switchActiveRole: (role: UserRole) => void;
  logout: () => void;

  activeStage: StudioStage;
  setActiveStage: (stage: StudioStage) => void;

  // Stage 1: 21-Point Biometrics + Separate WearingEase + AI Photogrammetry
  unit: MeasurementUnit;
  measurements: BiometricMeasurements;
  wearingEase: WearingEase;
  postureMetrics: PostureAsymmetryMetrics;
  activeMeasurementField: keyof BiometricMeasurements;
  selectedPresetName: string;
  lastSavedAt: string | null;
  setUnit: (unit: MeasurementUnit) => void;
  setActiveMeasurementField: (field: keyof BiometricMeasurements) => void;
  updateMeasurement: (
    key: keyof BiometricMeasurements,
    valueInCurrentUnit: number
  ) => void;
  setWearingEaseProfile: (profile: FitProfile) => void;
  updateWearingEase: (key: keyof Omit<WearingEase, 'fitProfile'>, valueCm: number) => void;
  applySizePreset: (presetName: keyof typeof SIZE_PRESETS) => void;
  applyPhotogrammetryScanResults: (
    scannedMeasurements: Partial<BiometricMeasurements>,
    posture: PostureAsymmetryMetrics
  ) => void;
  markMeasurementsSaved: () => void;

  // Stage 2: Custom Clothing Style Upload & AI PBR Replication
  referenceImageUri: string;
  replicatedTextureUri: string | null;
  pbrBumpSvgDataUri: string | null;
  aiStyleMetadata: AIStyleMetadata;
  isAnalyzingStyle: boolean;
  setReferenceImageUri: (uri: string) => void;
  setReplicatedStylePayload: (payload: {
    replicatedTextureUrl: string | null;
    pbrBumpSvgDataUri?: string | null;
    aiStyleMetadata: AIStyleMetadata;
  }) => void;
  setIsAnalyzingStyle: (loading: boolean) => void;

  // Stage 3, 4 & Stage V: Micro-Fit, Sartorial Details, 3D Tailor Pins & Camera
  fitAdjustments: FitAdjustments;
  sartorialDetails: SartorialDetails;
  tailorAnnotations: Tailor3DPinAnnotation[];
  showTensionHeatmap: boolean;
  showWireframeSeamView: boolean;
  showTailor3DPins: boolean;
  autoRotateMannequin: boolean;
  cameraPreset: CameraPreset;
  useWebViewFallback: boolean;
  updateFitAdjustment: <K extends keyof FitAdjustments>(
    key: K,
    value: FitAdjustments[K]
  ) => void;
  updateSartorialDetail: <K extends keyof SartorialDetails>(
    key: K,
    value: SartorialDetails[K]
  ) => void;
  toggleTensionHeatmap: () => void;
  toggleWireframeSeamView: () => void;
  toggleTailor3DPins: () => void;
  toggleAutoRotate: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleWebViewFallback: () => void;

  // Stage 5, 6, 7, 8: Orders, Tailor Pins, Baste Photos & Escrow
  orders: OrderRow[];
  masterTailors: ProfileRow[];
  latestDispatchBanner: RealtimeDispatchBanner | null;
  dismissDispatchBanner: () => void;
  setOrders: (orders: OrderRow[]) => void;
  upsertOrderFromRealtime: (order: OrderRow) => void;
  createBespokeOrder: (customOrder?: Partial<OrderRow>) => OrderRow;
  recommissionExistingOrder: (sourceOrder: OrderRow) => OrderRow;
  allocateMasterTailor: (params: {
    orderId: string;
    tailorId: string;
    expectedDeliveryDate: string;
    status?: OrderStatus;
  }) => OrderRow | null;
  addTailor3DPinToOrder: (
    orderId: string,
    pin: Omit<Tailor3DPinAnnotation, 'id' | 'createdAt'>
  ) => void;
  approveTailorPin: (orderId: string, pinId: string) => void;
  addWorkshopBasteCheckIn: (
    orderId: string,
    checkIn: Omit<WorkshopBasteCheckIn, 'id' | 'timestamp'>
  ) => void;
  advanceOrderProductionStage: (
    orderId: string,
    nextStatus: OrderStatus
  ) => OrderRow | null;
  markOrderPaid: (
    orderId: string,
    paymentReference: string,
    paymentStatus?: PaymentStatus,
    amountPaid?: number
  ) => OrderRow | null;
}

export function convertFromCm(valueCm: number, unit: MeasurementUnit): number {
  return convertLength(valueCm, 'cm', unit);
}

export function convertToCm(value: number, unit: MeasurementUnit): number {
  return convertLength(value, unit, 'cm');
}

export function computeTensionZones(
  measurements: BiometricMeasurements,
  fit: FitAdjustments,
  wearingEase: WearingEase = WEARING_EASE_PRESETS.tailored
): TensionZoneMetrics[] {
  return compute21PointTensionZones(measurements, wearingEase, fit);
}

export const useAtelierStore = create<AtelierState>((set, get) => ({
  currentUser: {
    id: 'client-alexander-01',
    full_name: 'Alexander Sterling',
    role: 'client',
    specialty: null,
    phone: '+44 7700 900412',
    created_at: new Date().toISOString(),
  },
  isAuthenticated: true,

  setCurrentUser: (profile) => set({ currentUser: profile, isAuthenticated: true }),

  switchActiveRole: (role) =>
    set((state) => {
      if (role === 'admin') {
        return {
          currentUser: {
            id: 'admin-savile-director',
            full_name: 'Victoria Kensington (Atelier Director)',
            role: 'admin',
            specialty: 'Head of Bespoke Production & Quality Assurance',
            phone: '+44 20 7946 0800',
            created_at: state.currentUser.created_at,
          },
        };
      }
      if (role === 'tailor') {
        return {
          currentUser: MASTER_TAILORS_ROSTER[0],
        };
      }
      return {
        currentUser: {
          id: 'client-alexander-01',
          full_name: 'Alexander Sterling',
          role: 'client',
          specialty: null,
          phone: '+44 7700 900412',
          created_at: state.currentUser.created_at,
        },
      };
    }),

  logout: () => set({ isAuthenticated: false }),

  activeStage: 1,
  setActiveStage: (stage) => set({ activeStage: stage }),

  unit: 'cm',
  measurements: { ...SIZE_PRESETS['EU 48 / Athletic'] },
  wearingEase: { ...WEARING_EASE_PRESETS.tailored },
  postureMetrics: { ...DEFAULT_POSTURE_METRICS },
  activeMeasurementField: 'chestOrBust',
  selectedPresetName: 'EU 48 / Athletic',
  lastSavedAt: new Date().toISOString(),

  setUnit: (unit) => set({ unit }),

  setActiveMeasurementField: (field) => set({ activeMeasurementField: field }),

  updateMeasurement: (key, valueInCurrentUnit) =>
    set((state) => {
      const canonicalCm = convertToCm(valueInCurrentUnit, state.unit);
      const updated = syncMeasurementsAliases(
        {
          ...state.measurements,
          [key]: canonicalCm,
        },
        state.measurements
      );
      return {
        activeMeasurementField: key,
        measurements: updated,
        selectedPresetName: 'Bespoke 21-Point Custom Profile',
      };
    }),

  setWearingEaseProfile: (profile) =>
    set({
      wearingEase: { ...WEARING_EASE_PRESETS[profile] },
    }),

  updateWearingEase: (key, valueCm) =>
    set((state) => ({
      wearingEase: {
        ...state.wearingEase,
        [key]: Number(valueCm.toFixed(1)),
      },
    })),

  applySizePreset: (presetName) =>
    set({
      measurements: { ...SIZE_PRESETS[presetName] },
      selectedPresetName: presetName,
      lastSavedAt: new Date().toISOString(),
    }),

  applyPhotogrammetryScanResults: (scannedMeasurements, posture) =>
    set((state) => ({
      measurements: syncMeasurementsAliases(
        scannedMeasurements,
        state.measurements
      ),
      postureMetrics: { ...posture },
      selectedPresetName: `AI Photogrammetry Scan (${posture.scanConfidencePct}%)`,
      lastSavedAt: new Date().toISOString(),
    })),

  markMeasurementsSaved: () => set({ lastSavedAt: new Date().toISOString() }),

  referenceImageUri:
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=80',
  replicatedTextureUri: null,
  pbrBumpSvgDataUri: null,
  aiStyleMetadata: DEFAULT_AI_METADATA,
  isAnalyzingStyle: false,

  setReferenceImageUri: (uri) => set({ referenceImageUri: uri }),

  setReplicatedStylePayload: (payload) =>
    set((state) => ({
      replicatedTextureUri: payload.replicatedTextureUrl,
      pbrBumpSvgDataUri: payload.pbrBumpSvgDataUri ?? state.pbrBumpSvgDataUri,
      aiStyleMetadata: payload.aiStyleMetadata,
      fitAdjustments: {
        ...state.fitAdjustments,
        collarStyle: payload.aiStyleMetadata.lapelStyle,
      },
    })),

  setIsAnalyzingStyle: (loading) => set({ isAnalyzingStyle: loading }),

  fitAdjustments: {
    chestEase: 2.0,
    waistSuppression: -2.0,
    hipEase: 1.5,
    sleeveTaper: -0.5,
    collarStyle: 'peak_lapel',
    garmentLengthOffset: 0.0,
  },
  sartorialDetails: { ...DEFAULT_SARTORIAL_DETAILS },
  tailorAnnotations: [...INITIAL_TAILOR_3D_PINS],
  showTensionHeatmap: false,
  showWireframeSeamView: false,
  showTailor3DPins: true,
  autoRotateMannequin: true,
  cameraPreset: 'three_quarter',
  useWebViewFallback: false,

  updateFitAdjustment: (key, value) =>
    set((state) => ({
      fitAdjustments: {
        ...state.fitAdjustments,
        [key]: value,
      },
    })),

  updateSartorialDetail: (key, value) =>
    set((state) => ({
      sartorialDetails: {
        ...state.sartorialDetails,
        [key]: value,
      },
    })),

  toggleTensionHeatmap: () =>
    set((state) => ({ showTensionHeatmap: !state.showTensionHeatmap })),

  toggleWireframeSeamView: () =>
    set((state) => ({ showWireframeSeamView: !state.showWireframeSeamView })),

  toggleTailor3DPins: () =>
    set((state) => ({ showTailor3DPins: !state.showTailor3DPins })),

  toggleAutoRotate: () =>
    set((state) => ({ autoRotateMannequin: !state.autoRotateMannequin })),

  setCameraPreset: (preset) => set({ cameraPreset: preset }),

  toggleWebViewFallback: () =>
    set((state) => ({ useWebViewFallback: !state.useWebViewFallback })),

  orders: INITIAL_DEMO_ORDERS,
  masterTailors: MASTER_TAILORS_ROSTER,
  latestDispatchBanner: null,

  dismissDispatchBanner: () => set({ latestDispatchBanner: null }),

  setOrders: (orders) => set({ orders }),

  upsertOrderFromRealtime: (incoming) =>
    set((state) => {
      const enrichedTailor =
        incoming.assigned_tailor ??
        state.masterTailors.find((t) => t.id === incoming.assigned_tailor_id) ??
        null;

      const enrichedOrder: OrderRow = {
        ...incoming,
        assigned_tailor: enrichedTailor,
      };

      const exists = state.orders.some((o) => o.id === enrichedOrder.id);
      const updatedOrders = exists
        ? state.orders.map((o) => (o.id === enrichedOrder.id ? enrichedOrder : o))
        : [enrichedOrder, ...state.orders];

      const banner: RealtimeDispatchBanner | null =
        enrichedTailor && enrichedOrder.expected_delivery_date
          ? {
              id: `${enrichedOrder.id}-${Date.now()}`,
              orderCode: enrichedOrder.order_code,
              tailorName: enrichedTailor.full_name,
              workshopStation:
                enrichedTailor.workshop_station ?? 'Savile Row Bespoke Cutting Room',
              expectedDeliveryDate: enrichedOrder.expected_delivery_date,
              status: enrichedOrder.status,
              timestamp: new Date().toISOString(),
            }
          : state.latestDispatchBanner;

      return {
        orders: updatedOrders,
        latestDispatchBanner: banner,
      };
    }),

  createBespokeOrder: (customOrder) => {
    const state = get();
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const newOrder: OrderRow = {
      id: customOrder?.id ?? `ord-${Date.now()}`,
      order_code: customOrder?.order_code ?? `ATL-2026-${randomCode}`,
      client_id: state.currentUser.id,
      assigned_tailor_id: null,
      measurements_snapshot: { ...state.measurements },
      wearing_ease: { ...state.wearingEase },
      fit_adjustments: { ...state.fitAdjustments },
      sartorial_details: { ...state.sartorialDetails },
      posture_metrics: { ...state.postureMetrics },
      tailor_annotations: [...state.tailorAnnotations],
      baste_checkins: [],
      reference_image_url: state.referenceImageUri,
      replicated_texture_url: state.replicatedTextureUri,
      ai_style_metadata: { ...state.aiStyleMetadata },
      status: 'pending_allocation',
      expected_delivery_date: null,
      total_amount: state.aiStyleMetadata.estimatedBasePriceUsd || 2250,
      paid_amount: 0,
      payment_status: 'unpaid',
      payment_reference: null,
      created_at: new Date().toISOString(),
      assigned_tailor: null,
      client: state.currentUser,
      ...customOrder,
    };

    set((prev) => ({
      orders: [newOrder, ...prev.orders],
    }));

    return newOrder;
  },

  recommissionExistingOrder: (sourceOrder) => {
    const state = get();
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const reOrder: OrderRow = {
      ...sourceOrder,
      id: `ord-${Date.now()}`,
      order_code: `ATL-2026-${randomCode}`,
      status: 'in_production',
      payment_status: 'unpaid',
      paid_amount: 0,
      payment_reference: null,
      created_at: new Date().toISOString(),
      ai_style_metadata: {
        ...state.aiStyleMetadata,
      },
    };
    set((prev) => ({
      orders: [reOrder, ...prev.orders],
    }));
    return reOrder;
  },

  allocateMasterTailor: ({ orderId, tailorId, expectedDeliveryDate, status = 'in_production' }) => {
    const state = get();
    const tailor = state.masterTailors.find((t) => t.id === tailorId) ?? MASTER_TAILORS_ROSTER[0];
    let updatedOrder: OrderRow | null = null;

    const updatedOrders = state.orders.map((order) => {
      if (order.id !== orderId) return order;
      updatedOrder = {
        ...order,
        assigned_tailor_id: tailor.id,
        assigned_tailor: tailor,
        expected_delivery_date: expectedDeliveryDate,
        status,
      };
      return updatedOrder;
    });

    if (updatedOrder) {
      const confirmed: OrderRow = updatedOrder;
      set({
        orders: updatedOrders,
        latestDispatchBanner: {
          id: `${confirmed.id}-${Date.now()}`,
          orderCode: confirmed.order_code,
          tailorName: tailor.full_name,
          workshopStation: tailor.workshop_station ?? 'Station I • Main Cutting Floor',
          expectedDeliveryDate,
          status,
          timestamp: new Date().toISOString(),
        },
      });
    }

    return updatedOrder;
  },

  addTailor3DPinToOrder: (orderId, pin) =>
    set((state) => {
      const fullPin: Tailor3DPinAnnotation = {
        ...pin,
        id: `pin-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      return {
        tailorAnnotations: [fullPin, ...state.tailorAnnotations],
        orders: state.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                tailor_annotations: [fullPin, ...(o.tailor_annotations ?? [])],
              }
            : o
        ),
      };
    }),

  approveTailorPin: (orderId, pinId) =>
    set((state) => ({
      tailorAnnotations: state.tailorAnnotations.map((p) =>
        p.id === pinId ? { ...p, clientApproved: true } : p
      ),
      orders: state.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              tailor_annotations: (o.tailor_annotations ?? []).map((p) =>
                p.id === pinId ? { ...p, clientApproved: true } : p
              ),
            }
          : o
      ),
    })),

  addWorkshopBasteCheckIn: (orderId, checkIn) =>
    set((state) => {
      const entry: WorkshopBasteCheckIn = {
        ...checkIn,
        id: `baste-${Date.now()}`,
        timestamp: new Date().toISOString(),
      };
      return {
        orders: state.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                baste_checkins: [entry, ...(o.baste_checkins ?? [])],
              }
            : o
        ),
      };
    }),

  advanceOrderProductionStage: (orderId, nextStatus) => {
    const state = get();
    let updatedOrder: OrderRow | null = null;

    const updatedOrders = state.orders.map((order) => {
      if (order.id !== orderId) return order;
      updatedOrder = {
        ...order,
        status: nextStatus,
      };
      return updatedOrder;
    });

    if (updatedOrder) {
      const confirmed: OrderRow = updatedOrder;
      const tailor = confirmed.assigned_tailor ?? MASTER_TAILORS_ROSTER[0];
      set({
        orders: updatedOrders,
        latestDispatchBanner: {
          id: `${confirmed.id}-${Date.now()}`,
          orderCode: confirmed.order_code,
          tailorName: tailor.full_name,
          workshopStation: tailor.workshop_station ?? 'Savile Row Main Floor',
          expectedDeliveryDate: confirmed.expected_delivery_date ?? '2026-12-20',
          status: nextStatus,
          timestamp: new Date().toISOString(),
        },
      });
    }

    return updatedOrder;
  },

  markOrderPaid: (orderId, paymentReference, paymentStatus = 'paid', amountPaid) => {
    const state = get();
    let updatedOrder: OrderRow | null = null;

    const updatedOrders = state.orders.map((order) => {
      if (order.id !== orderId) return order;
      const computedPaid =
        amountPaid ??
        (paymentStatus === 'deposit_50_paid'
          ? Number(((order.total_amount * 1.075) / 2).toFixed(2))
          : Number((order.total_amount * 1.075).toFixed(2)));
      updatedOrder = {
        ...order,
        payment_status: paymentStatus,
        paid_amount: computedPaid,
        payment_reference: paymentReference,
      };
      return updatedOrder;
    });

    if (updatedOrder) {
      set({ orders: updatedOrders });
    }

    return updatedOrder;
  },
}));
