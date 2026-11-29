// ============================================================================
// ATELIER 3D — 21-POINT TAILOR-GRADE BIOMETRIC MEASUREMENTS & WEARING EASE
// File: src/types/measurements.ts
// Purpose:  Separates raw skin-tight anatomical measurements (21 dimensions
//           across Upper Body, Lower Body, and Vertical & Torso Balance) from
//           garment WearingEase (`slim` | `tailored` | `relaxed`), with live
//           CM <-> IN conversion utilities and inline self-measurement guides.
// ============================================================================

export type MeasurementUnit = 'cm' | 'in';
export type MeasurementCategory = 'upper' | 'lower' | 'vertical';
export type FitProfile = 'slim' | 'tailored' | 'relaxed';

/**
 * 1. Core Upper Body (8 anatomical dimensions stored canonically in cm)
 */
export type CoreUpperMeasurements = {
  neck: number;
  shoulderWidth: number;
  chestOrBust: number;
  upperBustOrHighChest: number;
  naturalWaist: number;
  sleeveLength: number;
  bicep: number;
  wrist: number;
};

/**
 * 2. Core Lower Body (8 anatomical dimensions stored canonically in cm)
 */
export type CoreLowerMeasurements = {
  highHip: number;
  fullHip: number;
  outseam: number;
  inseam: number;
  thigh: number;
  knee: number;
  calf: number;
  ankle: number;
};

/**
 * 3. Vertical & Torso Balance (5 anatomical dimensions stored canonically in cm)
 */
export type VerticalTailoringMeasurements = {
  frontWaistLength: number;
  backWaistLength: number;
  bustApexSpan?: number | null;
  crotchDepth: number;
  totalHeight: number;
};

/**
 * Composite 21-Point Measurements Interface
 * Also keeps backwards-compatible aliases (`height`, `chest`, `waist`, `hips`)
 * synchronized so any 8-point or 21-point consumer works seamlessly.
 */
export type Measurements = CoreUpperMeasurements &
  CoreLowerMeasurements &
  VerticalTailoringMeasurements & {
    height: number; // synchronized alias for totalHeight
    chest: number; // synchronized alias for chestOrBust
    waist: number; // synchronized alias for naturalWaist
    hips: number; // synchronized alias for fullHip
  };

/**
 * Separate Wearing Ease specification so skin-tight biometrics remain pure
 * and reusable across shirts, double-breasted suits, and overcoats.
 */
export type WearingEase = {
  chestEase: number; // cm added over skin-tight chestOrBust
  waistEase: number; // cm added over skin-tight naturalWaist
  hipEase: number; // cm added over skin-tight fullHip
  sleeveEase: number; // cm added over skin-tight bicep/wrist
  fitProfile: FitProfile;
};

export const WEARING_EASE_PRESETS: Record<FitProfile, WearingEase> = {
  slim: {
    chestEase: 2.0,
    waistEase: 1.0,
    hipEase: 2.0,
    sleeveEase: 1.0,
    fitProfile: 'slim',
  },
  tailored: {
    chestEase: 4.5,
    waistEase: 3.0,
    hipEase: 4.0,
    sleeveEase: 2.2,
    fitProfile: 'tailored',
  },
  relaxed: {
    chestEase: 7.5,
    waistEase: 6.0,
    hipEase: 6.5,
    sleeveEase: 3.8,
    fitProfile: 'relaxed',
  },
};

export const CM_PER_INCH = 2.54;

/**
 * Converts a length value between `'cm'` and `'in'` with 1-decimal precision.
 */
export function convertLength(
  value: number,
  from: MeasurementUnit,
  to: MeasurementUnit
): number {
  if (from === to) return Number(value.toFixed(1));
  if (from === 'cm' && to === 'in') {
    return Number((value / CM_PER_INCH).toFixed(1));
  }
  return Number((value * CM_PER_INCH).toFixed(1));
}

/**
 * Ensures legacy 4-key aliases (`height`, `chest`, `waist`, `hips`) and the
 * canonical 21-point keys (`totalHeight`, `chestOrBust`, `naturalWaist`, `fullHip`)
 * are always 100% synchronized.
 */
export function syncMeasurementsAliases(
  partial: Partial<Measurements>,
  fallback: Measurements
): Measurements {
  const totalHeight =
    partial.totalHeight ?? partial.height ?? fallback.totalHeight;
  const chestOrBust =
    partial.chestOrBust ?? partial.chest ?? fallback.chestOrBust;
  const naturalWaist =
    partial.naturalWaist ?? partial.waist ?? fallback.naturalWaist;
  const fullHip = partial.fullHip ?? partial.hips ?? fallback.fullHip;

  return {
    ...fallback,
    ...partial,
    totalHeight,
    chestOrBust,
    naturalWaist,
    fullHip,
    height: totalHeight,
    chest: chestOrBust,
    waist: naturalWaist,
    hips: fullHip,
  };
}

export interface MeasurementFieldDefinition {
  key: keyof Omit<Measurements, 'height' | 'chest' | 'waist' | 'hips'>;
  category: MeasurementCategory;
  shortLabel: string;
  label: string;
  anatomicalLandmark: string;
  tapeGuideInstruction: string;
  minCm: number;
  maxCm: number;
  stepCm: number;
  optional?: boolean;
}

export const TWENTY_ONE_MEASUREMENT_FIELDS: MeasurementFieldDefinition[] = [
  // ==========================================================================
  // CATEGORY 1: CORE UPPER BODY (8)
  // ==========================================================================
  {
    key: 'neck',
    category: 'upper',
    shortLabel: 'Neck',
    label: 'Collar Band (Neck)',
    anatomicalLandmark: 'C7 cervical vertebra to base of throat',
    tapeGuideInstruction:
      'Wrap tape around the base of your neck where a shirt collar rests, keeping one index finger underneath for comfort.',
    minCm: 33,
    maxCm: 52,
    stepCm: 0.5,
  },
  {
    key: 'shoulderWidth',
    category: 'upper',
    shortLabel: 'Shoulder',
    label: 'Point-to-Point Shoulder Width',
    anatomicalLandmark: 'Left acromion bone across dorsal yoke to right acromion',
    tapeGuideInstruction:
      'Measure from the outer tip of your left shoulder bone across the natural curve of your upper back to the right shoulder tip.',
    minCm: 38,
    maxCm: 58,
    stepCm: 0.5,
  },
  {
    key: 'chestOrBust',
    category: 'upper',
    shortLabel: 'Full Chest',
    label: 'Full Chest / Bust Circumference',
    anatomicalLandmark: 'Fullest pectoral prominence & lower scapulae',
    tapeGuideInstruction:
      'Pass the tape horizontally under your arms across the fullest part of your chest/bust with arms relaxed at your sides.',
    minCm: 78,
    maxCm: 142,
    stepCm: 0.5,
  },
  {
    key: 'upperBustOrHighChest',
    category: 'upper',
    shortLabel: 'High Chest',
    label: 'Upper Bust / High Chest',
    anatomicalLandmark: 'Axillary fold (armpit crease) level above full chest',
    tapeGuideInstruction:
      'Wrap the tape directly under your armpits, high across the upper chest above the fullest bust apex.',
    minCm: 74,
    maxCm: 136,
    stepCm: 0.5,
  },
  {
    key: 'naturalWaist',
    category: 'upper',
    shortLabel: 'Waist',
    label: 'Natural Waistline',
    anatomicalLandmark: 'Narrowest torso crease above iliac crest',
    tapeGuideInstruction:
      'Bend slightly to one side to locate your natural waist crease; measure horizontally without pulling the stomach in.',
    minCm: 62,
    maxCm: 132,
    stepCm: 0.5,
  },
  {
    key: 'sleeveLength',
    category: 'upper',
    shortLabel: 'Sleeve',
    label: 'Crown-to-Cuff Sleeve Pitch',
    anatomicalLandmark: 'Acromion seam over bent elbow to ulnar styloid wrist bone',
    tapeGuideInstruction:
      'Bend your arm at 90 degrees; measure from the outer shoulder tip down around the elbow to your wrist bone.',
    minCm: 54,
    maxCm: 74,
    stepCm: 0.5,
  },
  {
    key: 'bicep',
    category: 'upper',
    shortLabel: 'Bicep',
    label: 'Full Bicep Circumference',
    anatomicalLandmark: 'Mid-humeral bicep belly',
    tapeGuideInstruction:
      'Measure around the fullest part of your upper arm halfway between the shoulder and elbow with arm relaxed.',
    minCm: 25,
    maxCm: 52,
    stepCm: 0.5,
  },
  {
    key: 'wrist',
    category: 'upper',
    shortLabel: 'Wrist',
    label: 'Wrist & Surgeon Cuff Bone',
    anatomicalLandmark: 'Distal radius / ulnar styloid process',
    tapeGuideInstruction:
      'Wrap the tape snugly over the prominent wrist bone where your dress watch and shirt cuff sit.',
    minCm: 14,
    maxCm: 24,
    stepCm: 0.5,
  },

  // ==========================================================================
  // CATEGORY 2: CORE LOWER BODY (8)
  // ==========================================================================
  {
    key: 'highHip',
    category: 'lower',
    shortLabel: 'High Hip',
    label: 'High Hip / Pelvic Crest',
    anatomicalLandmark: '8–10 cm below natural waist across anterior superior iliac spine',
    tapeGuideInstruction:
      'Measure horizontally around your upper hip bones (about 8 cm below your natural waist) where trouser waistbands sit.',
    minCm: 72,
    maxCm: 134,
    stepCm: 0.5,
  },
  {
    key: 'fullHip',
    category: 'lower',
    shortLabel: 'Full Hip',
    label: 'Full Hip & Seat Circumference',
    anatomicalLandmark: 'Widest trochanteric & gluteal prominence',
    tapeGuideInstruction:
      'Stand with feet together and wrap the tape horizontally around the fullest part of your seat and hips (pockets empty).',
    minCm: 78,
    maxCm: 142,
    stepCm: 0.5,
  },
  {
    key: 'outseam',
    category: 'lower',
    shortLabel: 'Outseam',
    label: 'Outside Trouser Leg (Outseam)',
    anatomicalLandmark: 'Lateral natural waist down outer thigh to ankle break',
    tapeGuideInstruction:
      'Measure from your natural waist down the outer side of your hip and leg to the top of your shoe heel.',
    minCm: 90,
    maxCm: 124,
    stepCm: 0.5,
  },
  {
    key: 'inseam',
    category: 'lower',
    shortLabel: 'Inseam',
    label: 'Inside Trouser Leg (Inseam)',
    anatomicalLandmark: 'Perineal crotch fork down medial leg to ankle malleolus',
    tapeGuideInstruction:
      'Measure from the highest point of the inner thigh crotch seam straight down to your ankle shoe break.',
    minCm: 68,
    maxCm: 96,
    stepCm: 0.5,
  },
  {
    key: 'thigh',
    category: 'lower',
    shortLabel: 'Thigh',
    label: 'Full Upper Thigh Girth',
    anatomicalLandmark: '3 cm below gluteal fold around proximal femur',
    tapeGuideInstruction:
      'Wrap the tape horizontally around the fullest upper part of your thigh just below the crotch.',
    minCm: 44,
    maxCm: 78,
    stepCm: 0.5,
  },
  {
    key: 'knee',
    category: 'lower',
    shortLabel: 'Knee',
    label: 'Patellar Knee Circumference',
    anatomicalLandmark: 'Center of patella (kneecap)',
    tapeGuideInstruction:
      'Stand with leg straight (not locked) and measure horizontally around the center of your kneecap.',
    minCm: 32,
    maxCm: 52,
    stepCm: 0.5,
  },
  {
    key: 'calf',
    category: 'lower',
    shortLabel: 'Calf',
    label: 'Full Calf Belly Girth',
    anatomicalLandmark: 'Widest gastrocnemius muscle prominence',
    tapeGuideInstruction:
      'Wrap the tape horizontally around the widest part of your lower leg calf muscle.',
    minCm: 30,
    maxCm: 50,
    stepCm: 0.5,
  },
  {
    key: 'ankle',
    category: 'lower',
    shortLabel: 'Ankle',
    label: 'Ankle & Hem Opening',
    anatomicalLandmark: 'Just above medial/lateral malleolus ankle bones',
    tapeGuideInstruction:
      'Measure around the narrowest part of your ankle just above the prominent ankle bones.',
    minCm: 18,
    maxCm: 32,
    stepCm: 0.5,
  },

  // ==========================================================================
  // CATEGORY 3: VERTICAL & TORSO BALANCE (5)
  // ==========================================================================
  {
    key: 'totalHeight',
    category: 'vertical',
    shortLabel: 'Height',
    label: 'Total Stature (Height)',
    anatomicalLandmark: 'Vertex of skull to plantar heel barefoot',
    tapeGuideInstruction:
      'Stand barefoot with heels, shoulders, and head against a wall; measure from floor to the crown of your head.',
    minCm: 150,
    maxCm: 212,
    stepCm: 1.0,
  },
  {
    key: 'frontWaistLength',
    category: 'vertical',
    shortLabel: 'Front Torso',
    label: 'Front Waist Length (HPS to Waist)',
    anatomicalLandmark: 'High Point Shoulder (neck-shoulder junction) over chest to waist',
    tapeGuideInstruction:
      'Measure from the base of the side of your neck straight down over the fullest part of the chest to your natural waist.',
    minCm: 36,
    maxCm: 56,
    stepCm: 0.5,
  },
  {
    key: 'backWaistLength',
    category: 'vertical',
    shortLabel: 'Back Length',
    label: 'Back Waist Length (Nape to Waist)',
    anatomicalLandmark: 'C7 prominent neck vertebra down spine to natural waist level',
    tapeGuideInstruction:
      'Measure from the prominent bone at the base of the back of your neck straight down your spine to the natural waist.',
    minCm: 38,
    maxCm: 58,
    stepCm: 0.5,
  },
  {
    key: 'crotchDepth',
    category: 'vertical',
    shortLabel: 'Rise / Crotch',
    label: 'Seated Crotch Depth (Trouser Rise)',
    anatomicalLandmark: 'Seated upright: natural waist vertically down to chair surface',
    tapeGuideInstruction:
      'Sit upright on a flat hard chair and measure vertically from your natural waist down your side to the chair seat.',
    minCm: 21,
    maxCm: 36,
    stepCm: 0.5,
  },
  {
    key: 'bustApexSpan',
    category: 'vertical',
    shortLabel: 'Apex Span',
    label: 'Chest / Bust Apex Span (Dart Pitch)',
    anatomicalLandmark: 'Horizontal distance between left and right pectoral/bust apexes',
    tapeGuideInstruction:
      'Optional: Measure horizontally across the chest from apex to apex to align front suppression dart peaks.',
    minCm: 15,
    maxCm: 28,
    stepCm: 0.5,
    optional: true,
  },
];
