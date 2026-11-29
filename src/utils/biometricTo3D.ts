// ============================================================================
// ATELIER 3D — 21-POINT BIOMETRIC TO 3D PARAMETRIC MAPPING & TENSION ENGINE
// File: src/utils/biometricTo3D.ts
// Purpose:  Pure mathematical utility that maps all 21 anatomical body
//           measurements (`totalHeight`, `shoulderWidth`, `chestOrBust`,
//           `upperBustOrHighChest`, `naturalWaist`, `highHip`, `fullHip`,
//           `inseam`, `outseam`, `sleeveLength`, `bicep`, `wrist`, `thigh`,
//           `knee`, `calf`, `ankle`, `frontWaistLength`, `backWaistLength`,
//           `crotchDepth`, `neck`) + `WearingEase` + `FitAdjustments` into:
//             1. Normalized 3D rig bone/mesh scale factors at 60 FPS
//             2. 6-Zone Finite-Element Fit Tension Heatmap metrics
//             3. Snake_case <-> camelCase Supabase column mappers
// ============================================================================

import {
  Measurements,
  MeasurementUnit,
  syncMeasurementsAliases,
  WearingEase,
  WEARING_EASE_PRESETS,
} from '@/types/measurements';
import {
  ClientMeasurementRecord,
  FitAdjustments,
  FitTensionLevel,
  FitTensionZone,
} from '@/types/order';

export interface Parametric3DRigScales {
  heightScale: number;
  torsoVerticalBalance: number;
  neckScale: number;
  shoulderSpanScale: number;
  highChestScale: number;
  fullChestScale: number;
  waistScale: number;
  highHipScale: number;
  fullHipScale: number;
  sleeveLengthScale: number;
  bicepRadiusScale: number;
  wristRadiusScale: number;
  inseamLengthScale: number;
  thighRadiusScale: number;
  kneeRadiusScale: number;
  calfRadiusScale: number;
  ankleRadiusScale: number;
  crotchRiseOffset: number;
  // Garment shell effective radii (Body + WearingEase + Micro-Fit Adjustments)
  garmentChestMultiplier: number;
  garmentWaistMultiplier: number;
  garmentHipMultiplier: number;
  garmentShoulderMultiplier: number;
  garmentSleeveRadiusMultiplier: number;
}

/**
 * Baseline Savile Row EU 48 / Athletic Reference Mannequin (in canonical cm)
 */
export const BASELINE_EU48_MEASUREMENTS: Measurements = {
  // Core Upper Body (8)
  neck: 39.5,
  shoulderWidth: 46.5,
  chestOrBust: 100.0,
  upperBustOrHighChest: 97.5,
  naturalWaist: 81.0,
  sleeveLength: 64.0,
  bicep: 34.5,
  wrist: 17.5,
  // Core Lower Body (8)
  highHip: 90.0,
  fullHip: 96.0,
  outseam: 106.0,
  inseam: 82.0,
  thigh: 57.5,
  knee: 39.0,
  calf: 37.5,
  ankle: 23.0,
  // Vertical & Torso Balance (5)
  frontWaistLength: 44.5,
  backWaistLength: 45.5,
  bustApexSpan: 20.5,
  crotchDepth: 26.5,
  totalHeight: 179.0,
  // Legacy synchronized aliases
  height: 179.0,
  chest: 100.0,
  waist: 81.0,
  hips: 96.0,
};

/**
 * Computes normalized 3D scale factors for both the inner anatomical mannequin
 * and the outer tailored garment mesh from the 21 measurements + wearing ease.
 */
export function mapBiometricsTo3DRig(
  measurements: Measurements,
  wearingEase: WearingEase = WEARING_EASE_PRESETS.tailored,
  fitAdjustments?: FitAdjustments
): Parametric3DRigScales {
  const b = BASELINE_EU48_MEASUREMENTS;

  const heightScale = measurements.totalHeight / b.totalHeight;
  const torsoVerticalBalance =
    (measurements.frontWaistLength + measurements.backWaistLength) /
    (b.frontWaistLength + b.backWaistLength);

  const neckScale = measurements.neck / b.neck;
  const shoulderSpanScale = measurements.shoulderWidth / b.shoulderWidth;
  const highChestScale =
    measurements.upperBustOrHighChest / b.upperBustOrHighChest;
  const fullChestScale = measurements.chestOrBust / b.chestOrBust;
  const waistScale = measurements.naturalWaist / b.naturalWaist;
  const highHipScale = measurements.highHip / b.highHip;
  const fullHipScale = measurements.fullHip / b.fullHip;

  const sleeveLengthScale = measurements.sleeveLength / b.sleeveLength;
  const bicepRadiusScale = measurements.bicep / b.bicep;
  const wristRadiusScale = measurements.wrist / b.wrist;

  const inseamLengthScale = measurements.inseam / b.inseam;
  const thighRadiusScale = measurements.thigh / b.thigh;
  const kneeRadiusScale = measurements.knee / b.knee;
  const calfRadiusScale = measurements.calf / b.calf;
  const ankleRadiusScale = measurements.ankle / b.ankle;
  const crotchRiseOffset = (measurements.crotchDepth - b.crotchDepth) * 0.008;

  // Combine WearingEase preset + Stage 4 Micro-Fit adjustments
  const totalChestEaseCm =
    wearingEase.chestEase + (fitAdjustments?.chestEase ?? 0);
  const totalWaistEaseCm =
    wearingEase.waistEase + (fitAdjustments?.waistSuppression ?? 0);
  const totalHipEaseCm =
    wearingEase.hipEase +
    (fitAdjustments?.hipEase ?? (fitAdjustments?.chestEase ?? 0) * 0.5);
  const totalSleeveEaseCm =
    wearingEase.sleeveEase + (fitAdjustments?.sleeveTaper ?? 0);

  return {
    heightScale,
    torsoVerticalBalance,
    neckScale,
    shoulderSpanScale,
    highChestScale,
    fullChestScale,
    waistScale,
    highHipScale,
    fullHipScale,
    sleeveLengthScale,
    bicepRadiusScale,
    wristRadiusScale,
    inseamLengthScale,
    thighRadiusScale,
    kneeRadiusScale,
    calfRadiusScale,
    ankleRadiusScale,
    crotchRiseOffset,
    garmentChestMultiplier:
      fullChestScale * (1.032 + totalChestEaseCm * 0.009),
    garmentWaistMultiplier:
      waistScale * (1.028 + totalWaistEaseCm * 0.011),
    garmentHipMultiplier:
      fullHipScale * (1.032 + totalHipEaseCm * 0.008),
    garmentShoulderMultiplier:
      shoulderSpanScale * (1.04 + totalChestEaseCm * 0.003),
    garmentSleeveRadiusMultiplier:
      bicepRadiusScale * (1.04 + totalSleeveEaseCm * 0.025),
  };
}

/**
 * Computes 6-Zone Finite-Element Fit Tension Heatmap metrics combining the
 * 21-point measurements, WearingEase profile, and Stage 4 Micro-Fit offsets.
 */
export function compute21PointTensionZones(
  measurements: Measurements,
  wearingEase: WearingEase = WEARING_EASE_PRESETS.tailored,
  fit: FitAdjustments
): FitTensionZone[] {
  const effectiveChestEase = wearingEase.chestEase + fit.chestEase;
  const effectiveWaistEase = wearingEase.waistEase + fit.waistSuppression;
  const effectiveHipEase =
    wearingEase.hipEase + (fit.hipEase ?? fit.chestEase * 0.5);
  const effectiveSleeveEase = wearingEase.sleeveEase + fit.sleeveTaper;

  // Benchmarks: Ideal total chest ease ~ 5.5 cm, waist ~ 1.5 cm, hip ~ 4.5 cm, sleeve ~ 2.0 cm
  const chestStrain = Math.max(-1, Math.min(1, (5.2 - effectiveChestEase) / 6.0));
  const waistStrain = Math.max(-1, Math.min(1, (1.5 - effectiveWaistEase) / 5.0));
  const hipStrain = Math.max(
    -1,
    Math.min(
      1,
      (4.2 - effectiveHipEase) / 5.5 +
        (measurements.fullHip - measurements.chestOrBust) / 60
    )
  );
  const shoulderStrain = Math.max(
    -1,
    Math.min(
      1,
      (measurements.shoulderWidth - 46.5) / 11 - effectiveChestEase * 0.05
    )
  );
  const sleeveStrain = Math.max(
    -1,
    Math.min(
      1,
      (2.0 - effectiveSleeveEase) / 3.5 + (measurements.bicep - 34.5) / 25
    )
  );
  const thighStrain = Math.max(
    -1,
    Math.min(
      1,
      (measurements.thigh - 57.5) / 18 - effectiveHipEase * 0.06
    )
  );

  const classifyStrain = (
    s: number
  ): {
    level: FitTensionLevel;
    label: FitTensionZone['statusLabel'];
    color: string;
  } => {
    if (s > 0.38) {
      return { level: 'tight', label: 'High Tension', color: '#F87171' };
    }
    if (s > 0.16) {
      return { level: 'snug', label: 'Tailored Ease', color: '#E5C98B' };
    }
    if (s < -0.35) {
      return { level: 'relaxed', label: 'Relaxed Drape', color: '#60A5FA' };
    }
    return { level: 'ideal', label: 'Sculpted Balance', color: '#4ADE80' };
  };

  const cInfo = classifyStrain(chestStrain);
  const wInfo = classifyStrain(waistStrain);
  const hInfo = classifyStrain(hipStrain);
  const shInfo = classifyStrain(shoulderStrain);
  const slInfo = classifyStrain(sleeveStrain);
  const thInfo = classifyStrain(thighStrain);

  return [
    {
      id: 'chest',
      zone: 'Chest & Pectoral',
      tensionLevel: cInfo.level,
      strainRatio: Number(chestStrain.toFixed(2)),
      statusLabel: cInfo.label,
      deltaCm: Number(effectiveChestEase.toFixed(1)),
      colorHex: cInfo.color,
    },
    {
      id: 'waist',
      zone: 'Waist & Cinched Dart',
      tensionLevel: wInfo.level,
      strainRatio: Number(waistStrain.toFixed(2)),
      statusLabel: wInfo.label,
      deltaCm: Number(effectiveWaistEase.toFixed(1)),
      colorHex: wInfo.color,
    },
    {
      id: 'hips',
      zone: 'Hips & Seat',
      tensionLevel: hInfo.level,
      strainRatio: Number(hipStrain.toFixed(2)),
      statusLabel: hInfo.label,
      deltaCm: Number(effectiveHipEase.toFixed(1)),
      colorHex: hInfo.color,
    },
    {
      id: 'shoulders',
      zone: 'Shoulder & Deltoid',
      tensionLevel: shInfo.level,
      strainRatio: Number(shoulderStrain.toFixed(2)),
      statusLabel: shInfo.label,
      deltaCm: Number((effectiveChestEase * 0.4).toFixed(1)),
      colorHex: shInfo.color,
    },
    {
      id: 'sleeves',
      zone: 'Sleeve & Bicep Crown',
      tensionLevel: slInfo.level,
      strainRatio: Number(sleeveStrain.toFixed(2)),
      statusLabel: slInfo.label,
      deltaCm: Number(effectiveSleeveEase.toFixed(1)),
      colorHex: slInfo.color,
    },
    {
      id: 'thighs',
      zone: 'Upper Thigh & Rise',
      tensionLevel: thInfo.level,
      strainRatio: Number(thighStrain.toFixed(2)),
      statusLabel: thInfo.label,
      deltaCm: Number((effectiveHipEase * 0.6).toFixed(1)),
      colorHex: thInfo.color,
    },
  ];
}

/**
 * Serializes a 21-point `Measurements` object into the exact snake_case
 * columns required by `public.client_measurements` in Supabase PostgreSQL.
 */
export function measurementsToSupabaseRow(
  userId: string,
  unit: MeasurementUnit,
  m: Measurements,
  label = 'Primary Profile'
): Omit<ClientMeasurementRecord, 'id' | 'created_at'> {
  return {
    user_id: userId,
    label,
    unit,
    neck: m.neck,
    shoulder_width: m.shoulderWidth,
    chest_or_bust: m.chestOrBust,
    upper_bust_or_high_chest: m.upperBustOrHighChest,
    natural_waist: m.naturalWaist,
    sleeve_length: m.sleeveLength,
    bicep: m.bicep,
    wrist: m.wrist,
    high_hip: m.highHip,
    full_hip: m.fullHip,
    outseam: m.outseam,
    inseam: m.inseam,
    thigh: m.thigh,
    knee: m.knee,
    calf: m.calf,
    ankle: m.ankle,
    front_waist_length: m.frontWaistLength,
    back_waist_length: m.backWaistLength,
    bust_apex_span: m.bustApexSpan ?? null,
    crotch_depth: m.crotchDepth,
    total_height: m.totalHeight,
    measurements: m,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Hydrates a 21-point `Measurements` object from a Supabase `client_measurements` row.
 */
export function supabaseRowToMeasurements(
  row: Partial<ClientMeasurementRecord>
): Measurements {
  const base = row.measurements
    ? syncMeasurementsAliases(row.measurements, BASELINE_EU48_MEASUREMENTS)
    : BASELINE_EU48_MEASUREMENTS;

  return syncMeasurementsAliases(
    {
      neck: row.neck ?? base.neck,
      shoulderWidth: row.shoulder_width ?? base.shoulderWidth,
      chestOrBust: row.chest_or_bust ?? base.chestOrBust,
      upperBustOrHighChest:
        row.upper_bust_or_high_chest ?? base.upperBustOrHighChest,
      naturalWaist: row.natural_waist ?? base.naturalWaist,
      sleeveLength: row.sleeve_length ?? base.sleeveLength,
      bicep: row.bicep ?? base.bicep,
      wrist: row.wrist ?? base.wrist,
      highHip: row.high_hip ?? base.highHip,
      fullHip: row.full_hip ?? base.fullHip,
      outseam: row.outseam ?? base.outseam,
      inseam: row.inseam ?? base.inseam,
      thigh: row.thigh ?? base.thigh,
      knee: row.knee ?? base.knee,
      calf: row.calf ?? base.calf,
      ankle: row.ankle ?? base.ankle,
      frontWaistLength: row.front_waist_length ?? base.frontWaistLength,
      backWaistLength: row.back_waist_length ?? base.backWaistLength,
      bustApexSpan: row.bust_apex_span ?? base.bustApexSpan,
      crotchDepth: row.crotch_depth ?? base.crotchDepth,
      totalHeight: row.total_height ?? base.totalHeight,
    },
    BASELINE_EU48_MEASUREMENTS
  );
}
