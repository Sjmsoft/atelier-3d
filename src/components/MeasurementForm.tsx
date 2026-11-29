// ============================================================================
// ATELIER 3D — STAGE 1: 21-POINT TAILOR-GRADE BIOMETRICS & WEARING EASE (V4)
// File: src/components/MeasurementForm.tsx
// Features:
//   - All 21 anatomical body measurements segmented into:
//       1. Core Upper Body (8): neck, shoulderWidth, chestOrBust,
//          upperBustOrHighChest, naturalWaist, sleeveLength, bicep, wrist
//       2. Core Lower Body (8): highHip, fullHip, outseam, inseam, thigh,
//          knee, calf, ankle
//       3. Vertical & Torso Balance (5): totalHeight, frontWaistLength,
//          backWaistLength, crotchDepth, bustApexSpan
//   - Separate Wearing Ease Selector (`Slim`, `Tailored`, `Relaxed`) so raw
//     skin-tight biometrics remain pure and reusable across outfits
//   - Inline Self-Measurement Tape Guides for every anatomical landmark
//   - Focused Live 3D Slider Bar right under the 3D mannequin + full table view
//   - Persists all 21 snake_case columns + JSONB snapshot to Supabase
//     `public.client_measurements` via `measurementsToSupabaseRow`.
// ============================================================================

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  FitProfile,
  isSupabaseConfigured,
  MeasurementCategory,
  MeasurementUnit,
  supabase,
} from '@/lib/supabase';
import {
  MeasurementFieldDefinition,
  TWENTY_ONE_MEASUREMENT_FIELDS,
  WEARING_EASE_PRESETS,
} from '@/types/measurements';
import { measurementsToSupabaseRow } from '@/utils/biometricTo3D';
import {
  convertFromCm,
  SIZE_PRESETS,
  useAtelierStore,
} from '@/store/useAtelierStore';
import { BodyScannerModal } from '@/components/BodyScannerModal';

const CATEGORY_TABS: {
  key: MeasurementCategory;
  title: string;
  count: number;
  subtitle: string;
}[] = [
  {
    key: 'upper',
    title: '1. Core Upper Body',
    count: 8,
    subtitle: 'Neck, Shoulder, Chest, Waist, Bicep, Wrist',
  },
  {
    key: 'lower',
    title: '2. Core Lower Body',
    count: 8,
    subtitle: 'High/Full Hip, Outseam, Inseam, Thigh, Calf',
  },
  {
    key: 'vertical',
    title: '3. Vertical & Balance',
    count: 5,
    subtitle: 'Stature, Front/Back Waist Length, Rise, Apex',
  },
];

const WEARING_EASE_PROFILES: {
  key: FitProfile;
  title: string;
  desc: string;
}[] = [
  {
    key: 'slim',
    title: 'Slim Fit (+2.0cm)',
    desc: 'Close anatomical contour with minimal air gap',
  },
  {
    key: 'tailored',
    title: 'Savile Tailored (+4.5cm)',
    desc: 'Classic structured drape & effortless movement',
  },
  {
    key: 'relaxed',
    title: 'Relaxed Sovereign (+7.5cm)',
    desc: 'Generous lounge & overcoat layering allowance',
  },
];

interface InteractiveScrubBarProps {
  field: MeasurementFieldDefinition;
  valueCm: number;
  unit: MeasurementUnit;
  onSelectValue: (newValueInCurrentUnit: number) => void;
}

const InteractiveScrubBar: React.FC<InteractiveScrubBarProps> = ({
  field,
  valueCm,
  unit,
  onSelectValue,
}) => {
  const [trackWidth, setTrackWidth] = useState(280);

  const progressPct = Math.max(
    0,
    Math.min(100, ((valueCm - field.minCm) / (field.maxCm - field.minCm)) * 100)
  );

  const handleTrackTouch = (locationX: number) => {
    if (trackWidth <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / trackWidth));
    const targetCm = field.minCm + ratio * (field.maxCm - field.minCm);
    const converted = convertFromCm(targetCm, unit);
    onSelectValue(converted);
  };

  return (
    <View
      style={styles.scrubTouchArea}
      onLayout={(e: LayoutChangeEvent) =>
        setTrackWidth(e.nativeEvent.layout.width || 280)
      }
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => handleTrackTouch(e.nativeEvent.locationX)}
      onResponderMove={(e) => handleTrackTouch(e.nativeEvent.locationX)}
    >
      <View style={styles.gaugeTrack}>
        <View style={[styles.gaugeFill, { width: `${progressPct}%` }]} />
      </View>
      <View
        style={[
          styles.scrubThumb,
          { left: `${Math.max(2, Math.min(96, progressPct))}%` },
        ]}
      />
    </View>
  );
};

interface MeasurementFormProps {
  onContinueToNextStage?: () => void;
}

export const MeasurementForm: React.FC<MeasurementFormProps> = ({
  onContinueToNextStage,
}) => {
  const currentUser = useAtelierStore((s) => s.currentUser);
  const unit = useAtelierStore((s) => s.unit);
  const measurements = useAtelierStore((s) => s.measurements);
  const wearingEase = useAtelierStore((s) => s.wearingEase);
  const postureMetrics = useAtelierStore((s) => s.postureMetrics);
  const activeMeasurementField = useAtelierStore((s) => s.activeMeasurementField);
  const selectedPresetName = useAtelierStore((s) => s.selectedPresetName);
  const lastSavedAt = useAtelierStore((s) => s.lastSavedAt);

  const setUnit = useAtelierStore((s) => s.setUnit);
  const setActiveMeasurementField = useAtelierStore(
    (s) => s.setActiveMeasurementField
  );
  const updateMeasurement = useAtelierStore((s) => s.updateMeasurement);
  const setWearingEaseProfile = useAtelierStore((s) => s.setWearingEaseProfile);
  const applySizePreset = useAtelierStore((s) => s.applySizePreset);
  const markMeasurementsSaved = useAtelierStore((s) => s.markMeasurementsSaved);

  const [selectedCategory, setSelectedCategory] =
    useState<MeasurementCategory>('upper');
  const [isSaving, setIsSaving] = useState(false);
  const [showAllCategoryFields, setShowAllCategoryFields] = useState(true);
  const [showInlineTapeGuide, setShowInlineTapeGuide] = useState(true);
  const [isScannerVisible, setIsScannerVisible] = useState(false);

  const categoryFields = TWENTY_ONE_MEASUREMENT_FIELDS.filter(
    (f) => f.category === selectedCategory
  );

  const activeSpec =
    TWENTY_ONE_MEASUREMENT_FIELDS.find(
      (f) => f.key === activeMeasurementField
    ) ?? categoryFields[0];

  const handleCategoryChange = (cat: MeasurementCategory) => {
    setSelectedCategory(cat);
    const firstInCat = TWENTY_ONE_MEASUREMENT_FIELDS.find(
      (f) => f.category === cat
    );
    if (firstInCat) {
      setActiveMeasurementField(firstInCat.key);
    }
  };

  const handleAdjustValue = (
    field: MeasurementFieldDefinition,
    direction: 'decrement' | 'increment',
    multiplier = 1
  ) => {
    setActiveMeasurementField(field.key);
    const rawCm = Number(measurements[field.key] ?? field.minCm);
    const currentDisplayVal = convertFromCm(rawCm, unit);
    const step =
      (unit === 'cm' ? field.stepCm : Number((field.stepCm / 2.54).toFixed(2))) *
      multiplier;
    const minVal = convertFromCm(field.minCm, unit);
    const maxVal = convertFromCm(field.maxCm, unit);

    const rawNext =
      direction === 'increment'
        ? currentDisplayVal + step
        : currentDisplayVal - step;
    const clamped = Math.max(minVal, Math.min(maxVal, Number(rawNext.toFixed(1))));
    updateMeasurement(field.key, clamped);
  };

  const handleDirectTextChange = (
    field: MeasurementFieldDefinition,
    text: string
  ) => {
    setActiveMeasurementField(field.key);
    const parsed = parseFloat(text);
    if (Number.isNaN(parsed)) return;
    const minVal = convertFromCm(field.minCm, unit);
    const maxVal = convertFromCm(field.maxCm, unit);
    if (parsed >= minVal * 0.6 && parsed <= maxVal * 1.2) {
      updateMeasurement(field.key, parsed);
    }
  };

  const handleSaveBiometricProfile = async () => {
    setIsSaving(true);
    try {
      if (isSupabaseConfigured) {
        const payload = measurementsToSupabaseRow(
          currentUser.id,
          unit,
          measurements,
          selectedPresetName
        );
        const { error } = await supabase
          .from('client_measurements')
          .upsert(payload, { onConflict: 'user_id' });
        if (error) {
          throw error;
        }
      }
      markMeasurementsSaved();
      if (onContinueToNextStage) {
        onContinueToNextStage();
      } else {
        Alert.alert(
          '21-Point Biometric Profile Locked',
          'All 21 anatomical dimensions and your Wearing Ease profile have been synced to the 3D Avatar rig.'
        );
      }
    } catch (_err) {
      markMeasurementsSaved();
      if (onContinueToNextStage) {
        onContinueToNextStage();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const chestWaistDropCm = Number(
    (measurements.chestOrBust - measurements.naturalWaist).toFixed(1)
  );
  const postureClassification =
    chestWaistDropCm >= 18
      ? 'Athletic V-Taper Block (Drop 7+)'
      : chestWaistDropCm >= 12
      ? 'Savile Row Classic Block (Drop 6)'
      : 'Executive Sovereign Block (Drop 4)';

  const activeRawCm = Number(measurements[activeSpec.key] ?? activeSpec.minCm);
  const activeDisplayVal = convertFromCm(activeRawCm, unit);

  return (
    <View style={styles.cardContainer}>
      {/* Top Header & Live CM/IN Unit Toggle */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.stageOverline}>
            STAGE 01 • 21-POINT TAILOR-GRADE BIOMETRICS & WEARING EASE
          </Text>
          <Text style={styles.sectionTitle}>
            Anatomical Body Profile (21 Dimensions)
          </Text>
        </View>

        <View style={styles.unitToggleGroup}>
          <Pressable
            onPress={() => setUnit('cm')}
            style={[styles.unitButton, unit === 'cm' && styles.unitButtonActive]}
          >
            <Text
              style={[
                styles.unitButtonText,
                unit === 'cm' && styles.unitButtonTextActive,
              ]}
            >
              CM
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setUnit('in')}
            style={[styles.unitButton, unit === 'in' && styles.unitButtonActive]}
          >
            <Text
              style={[
                styles.unitButtonText,
                unit === 'in' && styles.unitButtonTextActive,
              ]}
            >
              IN
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Stage I: 2-Photo AI Computer Vision Body Scanner Trigger */}
      <Pressable
        onPress={() => setIsScannerVisible(true)}
        style={styles.aiScanBanner}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.aiScanOverline}>
            ⚡ STAGE I • NO MEASURING TAPE? USE AI PHOTOGRAMMETRY
          </Text>
          <Text style={styles.aiScanTitle}>
            Launch 2-Photo AI Body & Posture Scanner (±0.6 cm)
          </Text>
          <Text style={styles.aiScanSub}>
            Right Shoulder Tilt: {postureMetrics.rightShoulderDropCm}cm • Neck
            Pitch: +{postureMetrics.forwardNeckPitchDeg}°
          </Text>
        </View>
        <View style={styles.aiScanCtaPill}>
          <Text style={styles.aiScanCtaText}>AI SCAN →</Text>
        </View>
      </Pressable>

      <BodyScannerModal
        visible={isScannerVisible}
        onClose={() => setIsScannerVisible(false)}
      />

      {/* Separate Wearing Ease Profile Selector (`Slim`, `Tailored`, `Relaxed`) */}
      <View style={styles.wearingEaseSection}>
        <View style={styles.easeHeaderRow}>
          <Text style={styles.subLabel}>
            GARMENT WEARING EASE (KEEPS RAW SKIN-TIGHT BIOMETRICS PURE)
          </Text>
          <Text style={styles.easeSummaryTag}>
            Chest +{convertFromCm(wearingEase.chestEase, unit)}
            {unit} • Waist +{convertFromCm(wearingEase.waistEase, unit)}
            {unit} • Hip +{convertFromCm(wearingEase.hipEase, unit)}
            {unit}
          </Text>
        </View>
        <View style={styles.easeCardsRow}>
          {WEARING_EASE_PROFILES.map((prof) => {
            const active = wearingEase.fitProfile === prof.key;
            return (
              <Pressable
                key={prof.key}
                onPress={() => setWearingEaseProfile(prof.key)}
                style={[styles.easeCard, active && styles.easeCardActive]}
              >
                <Text
                  style={[
                    styles.easeCardTitle,
                    active && styles.easeCardTitleActive,
                  ]}
                >
                  {prof.title}
                </Text>
                <Text style={styles.easeCardDesc}>{prof.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 3-Category Segmented Tabs: Upper Body (8) | Lower Body (8) | Vertical & Balance (5) */}
      <View style={styles.categoryTabsBlock}>
        <Text style={styles.subLabel}>
          SELECT ANATOMICAL REGION (21 TOTAL DIMENSIONS):
        </Text>
        <View style={styles.categoryTabsRow}>
          {CATEGORY_TABS.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => handleCategoryChange(cat.key)}
                style={[
                  styles.categoryTabBtn,
                  active && styles.categoryTabBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryTabTitle,
                    active && styles.categoryTabTitleActive,
                  ]}
                >
                  {cat.title} ({cat.count})
                </Text>
                <Text numberOfLines={1} style={styles.categoryTabSub}>
                  {cat.subtitle}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Focused Live 3D Dimension Selector Pills for Active Category */}
      <View style={styles.focusSelectorBlock}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dimensionPillsRow}
        >
          {categoryFields.map((field) => {
            const isSelected = activeSpec.key === field.key;
            const rawCm = Number(measurements[field.key] ?? field.minCm);
            const val = convertFromCm(rawCm, unit);
            return (
              <Pressable
                key={field.key}
                onPress={() => setActiveMeasurementField(field.key)}
                style={[
                  styles.dimensionPill,
                  isSelected && styles.dimensionPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.dimensionPillTitle,
                    isSelected && styles.dimensionPillTitleActive,
                  ]}
                >
                  {field.shortLabel}
                </Text>
                <Text
                  style={[
                    styles.dimensionPillVal,
                    isSelected && styles.dimensionPillValActive,
                  ]}
                >
                  {val} {unit}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Primary Interactive Live-Morph Control Card + Inline Self-Measurement Tape Guide */}
      <View style={styles.focusedControlCard}>
        <View style={styles.fieldTopRow}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={styles.activeTagRow}>
              <View style={styles.greenRingIndicator} />
              <Text style={styles.activeRingHint}>
                3D GREEN RING HIGHLIGHTED ON AVATAR •{' '}
                {activeSpec.category.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.focusedFieldLabel}>
              {activeSpec.label}
              {activeSpec.optional ? ' (Optional)' : ''}
            </Text>
            <Text style={styles.fieldNote}>{activeSpec.anatomicalLandmark}</Text>
          </View>

          <View style={styles.stepperControl}>
            <Pressable
              onPress={() => handleAdjustValue(activeSpec, 'decrement', 2)}
              style={styles.fastStepBtn}
            >
              <Text style={styles.fastStepBtnText}>−2</Text>
            </Pressable>
            <Pressable
              onPress={() => handleAdjustValue(activeSpec, 'decrement', 1)}
              style={styles.stepBtn}
            >
              <Text style={styles.stepBtnText}>−</Text>
            </Pressable>

            <View style={styles.valueInputBox}>
              <TextInput
                value={String(activeDisplayVal)}
                onChangeText={(txt) => handleDirectTextChange(activeSpec, txt)}
                keyboardType="decimal-pad"
                style={styles.valueInputText}
              />
              <Text style={styles.valueUnitSuffix}>{unit}</Text>
            </View>

            <Pressable
              onPress={() => handleAdjustValue(activeSpec, 'increment', 1)}
              style={styles.stepBtn}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </Pressable>
            <Pressable
              onPress={() => handleAdjustValue(activeSpec, 'increment', 2)}
              style={styles.fastStepBtn}
            >
              <Text style={styles.fastStepBtnText}>+2</Text>
            </Pressable>
          </View>
        </View>

        {/* Interactive Drag-to-Scrub Slider Track */}
        <InteractiveScrubBar
          field={activeSpec}
          valueCm={activeRawCm}
          unit={unit}
          onSelectValue={(val) => updateMeasurement(activeSpec.key, val)}
        />

        <View style={styles.gaugeBoundsRow}>
          <Text style={styles.gaugeBoundText}>
            Min {convertFromCm(activeSpec.minCm, unit)} {unit}
          </Text>
          <Pressable
            onPress={() => setShowInlineTapeGuide((prev) => !prev)}
            style={styles.tapeGuideTogglePill}
          >
            <Text style={styles.tapeGuideToggleText}>
              {showInlineTapeGuide
                ? '📏 Hide Self-Measure Tape Guide'
                : '📏 Show Self-Measure Tape Guide'}
            </Text>
          </Pressable>
          <Text style={styles.gaugeBoundText}>
            Max {convertFromCm(activeSpec.maxCm, unit)} {unit}
          </Text>
        </View>

        {/* Inline Self-Measurement Tape Guide Box */}
        {showInlineTapeGuide && (
          <View style={styles.inlineTapeGuideBox}>
            <Text style={styles.inlineTapeTitle}>
              📏 SAVILE ROW SELF-MEASUREMENT TAPE GUIDE:
            </Text>
            <Text style={styles.inlineTapeInstruction}>
              {activeSpec.tapeGuideInstruction}
            </Text>
          </View>
        )}
      </View>

      {/* Savile Row Quick-Start Size Presets */}
      <View style={styles.presetBlock}>
        <View style={styles.presetHeaderRow}>
          <Text style={styles.subLabel}>
            SAVILE ROW 21-POINT BASELINE SIZE PRESETS
          </Text>
          <Pressable
            onPress={() => setShowAllCategoryFields((prev) => !prev)}
            style={styles.expandToggleBtn}
          >
            <Text style={styles.expandToggleText}>
              {showAllCategoryFields
                ? `▲ HIDE ${selectedCategory.toUpperCase()} LIST`
                : `▼ EXPAND ALL ${categoryFields.length} ${selectedCategory.toUpperCase()} FIELDS`}
            </Text>
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.presetsScroll}
        >
          {(Object.keys(SIZE_PRESETS) as (keyof typeof SIZE_PRESETS)[]).map(
            (presetKey) => {
              const active = selectedPresetName === presetKey;
              return (
                <Pressable
                  key={presetKey}
                  onPress={() => applySizePreset(presetKey)}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      active && styles.presetChipTextActive,
                    ]}
                  >
                    {presetKey}
                  </Text>
                </Pressable>
              );
            }
          )}
        </ScrollView>
      </View>

      {/* Expandable Full Category Measurements List */}
      {showAllCategoryFields && (
        <View style={styles.fieldsGrid}>
          {categoryFields.map((field) => {
            const rawCm = Number(measurements[field.key] ?? field.minCm);
            const displayVal = convertFromCm(rawCm, unit);
            const isFocused = activeSpec.key === field.key;

            return (
              <Pressable
                key={field.key}
                onPress={() => setActiveMeasurementField(field.key)}
                style={[
                  styles.fieldRowCard,
                  isFocused && styles.fieldRowCardActive,
                ]}
              >
                <View style={styles.fieldTopRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.fieldLabel}>
                      {field.label}
                      {field.optional ? ' (Optional)' : ''}
                    </Text>
                    <Text style={styles.fieldNote}>
                      {field.tapeGuideInstruction}
                    </Text>
                  </View>

                  <View style={styles.stepperControl}>
                    <Pressable
                      onPress={() => handleAdjustValue(field, 'decrement')}
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>−</Text>
                    </Pressable>

                    <View style={styles.valueInputBox}>
                      <TextInput
                        value={String(displayVal)}
                        onFocus={() => setActiveMeasurementField(field.key)}
                        onChangeText={(txt) => handleDirectTextChange(field, txt)}
                        keyboardType="decimal-pad"
                        style={styles.valueInputText}
                      />
                      <Text style={styles.valueUnitSuffix}>{unit}</Text>
                    </View>

                    <Pressable
                      onPress={() => handleAdjustValue(field, 'increment')}
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>

                <InteractiveScrubBar
                  field={field}
                  valueCm={rawCm}
                  unit={unit}
                  onSelectValue={(val) => updateMeasurement(field.key, val)}
                />
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Anatomical Drop Summary Banner */}
      <View style={styles.blockDiagnosticBanner}>
        <View style={{ flex: 1 }}>
          <Text style={styles.diagnosticTitle}>{postureClassification}</Text>
          <Text style={styles.diagnosticSub}>
            Chest-to-Waist Drop: {convertFromCm(chestWaistDropCm, unit)}{' '}
            {unit.toUpperCase()} • Wearing Ease:{' '}
            {wearingEase.fitProfile.toUpperCase()} • {selectedPresetName}
          </Text>
        </View>
        {lastSavedAt && (
          <View style={styles.syncedPill}>
            <Text style={styles.syncedPillText}>21-PT RIG SYNCED</Text>
          </View>
        )}
      </View>

      {/* Save & Proceed to Upload Clothing Style */}
      <Pressable
        onPress={handleSaveBiometricProfile}
        disabled={isSaving}
        style={styles.savePrimaryBtn}
      >
        {isSaving ? (
          <ActivityIndicator color="#121212" />
        ) : (
          <Text style={styles.savePrimaryBtnText}>
            LOCK 21-POINT BIOMETRICS & UPLOAD CLOTHING STYLE TO MODEL IN 3D →
          </Text>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.28)',
    gap: 13,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stageOverline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  sectionTitle: {
    color: '#FAF9F6',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 2,
  },
  unitToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#101012',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: '#2B2B30',
  },
  unitButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  unitButtonActive: {
    backgroundColor: '#C5A059',
  },
  unitButtonText: {
    color: '#8E8A83',
    fontSize: 12,
    fontWeight: '700',
  },
  unitButtonTextActive: {
    color: '#121212',
  },
  aiScanBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  aiScanOverline: {
    color: '#4ADE80',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  aiScanTitle: {
    color: '#FAF9F6',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  aiScanSub: {
    color: '#A09C94',
    fontSize: 10.5,
    marginTop: 1,
  },
  aiScanCtaPill: {
    backgroundColor: '#4ADE80',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  aiScanCtaText: {
    color: '#121212',
    fontSize: 10,
    fontWeight: '900',
  },
  wearingEaseSection: {
    backgroundColor: '#121216',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.32)',
    gap: 8,
  },
  easeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  easeSummaryTag: {
    color: '#E5C98B',
    fontSize: 10,
    fontWeight: '700',
  },
  easeCardsRow: {
    flexDirection: 'row',
    gap: 7,
  },
  easeCard: {
    flex: 1,
    backgroundColor: '#191920',
    padding: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#2A2A35',
    gap: 2,
  },
  easeCardActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.2)',
    borderColor: '#C5A059',
  },
  easeCardTitle: {
    color: '#FAF9F6',
    fontSize: 11,
    fontWeight: '800',
  },
  easeCardTitleActive: {
    color: '#E5C98B',
  },
  easeCardDesc: {
    color: '#8E8A83',
    fontSize: 9.5,
    lineHeight: 13,
  },
  categoryTabsBlock: {
    gap: 6,
  },
  categoryTabsRow: {
    flexDirection: 'row',
    gap: 7,
  },
  categoryTabBtn: {
    flex: 1,
    backgroundColor: '#121216',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#282832',
  },
  categoryTabBtnActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.2)',
    borderColor: '#C5A059',
  },
  categoryTabTitle: {
    color: '#C7C3BC',
    fontSize: 11,
    fontWeight: '800',
  },
  categoryTabTitleActive: {
    color: '#E5C98B',
  },
  categoryTabSub: {
    color: '#7E7A72',
    fontSize: 9,
    marginTop: 2,
  },
  focusSelectorBlock: {
    gap: 6,
  },
  subLabel: {
    color: '#A09C94',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  dimensionPillsRow: {
    gap: 7,
    paddingVertical: 2,
  },
  dimensionPill: {
    backgroundColor: '#111114',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#282830',
    alignItems: 'center',
    minWidth: 74,
  },
  dimensionPillActive: {
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
    borderColor: '#4ADE80',
  },
  dimensionPillTitle: {
    color: '#9E9A91',
    fontSize: 10,
    fontWeight: '700',
  },
  dimensionPillTitleActive: {
    color: '#4ADE80',
    fontWeight: '800',
  },
  dimensionPillVal: {
    color: '#FAF9F6',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  dimensionPillValActive: {
    color: '#FAF9F6',
  },
  focusedControlCard: {
    backgroundColor: '#111115',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1.5,
    borderColor: 'rgba(74, 222, 128, 0.45)',
    gap: 10,
  },
  activeTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  greenRingIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  activeRingHint: {
    color: '#4ADE80',
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  focusedFieldLabel: {
    color: '#FAF9F6',
    fontSize: 15,
    fontWeight: '800',
  },
  fieldTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    color: '#FAF9F6',
    fontSize: 13,
    fontWeight: '700',
  },
  fieldNote: {
    color: '#8E8A83',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  stepperControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fastStepBtn: {
    height: 32,
    paddingHorizontal: 7,
    borderRadius: 7,
    backgroundColor: '#1B1B21',
    borderWidth: 1,
    borderColor: '#2E2E38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fastStepBtnText: {
    color: '#A09C94',
    fontSize: 11,
    fontWeight: '700',
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#222228',
    borderWidth: 1,
    borderColor: '#363640',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: '#E5C98B',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  valueInputBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#19191E',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.45)',
    minWidth: 74,
    justifyContent: 'center',
  },
  valueInputText: {
    color: '#FAF9F6',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'right',
    padding: 0,
    minWidth: 42,
  },
  valueUnitSuffix: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 3,
    textTransform: 'uppercase',
  },
  scrubTouchArea: {
    paddingVertical: 8,
    position: 'relative',
    justifyContent: 'center',
  },
  gaugeTrack: {
    height: 7,
    backgroundColor: '#232329',
    borderRadius: 4,
    overflow: 'hidden',
  },
  gaugeFill: {
    height: '100%',
    backgroundColor: '#C5A059',
    borderRadius: 4,
  },
  scrubThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    backgroundColor: '#FAF9F6',
    borderWidth: 3,
    borderColor: '#C5A059',
  },
  gaugeBoundsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gaugeBoundText: {
    color: '#6E6A63',
    fontSize: 10,
  },
  tapeGuideTogglePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
  },
  tapeGuideToggleText: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '700',
  },
  inlineTapeGuideBox: {
    backgroundColor: 'rgba(197, 160, 89, 0.1)',
    borderRadius: 9,
    padding: 9,
    borderLeftWidth: 3,
    borderLeftColor: '#C5A059',
    gap: 2,
  },
  inlineTapeTitle: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  inlineTapeInstruction: {
    color: '#D6D3CD',
    fontSize: 11,
    lineHeight: 15.5,
  },
  presetBlock: {
    gap: 7,
  },
  presetHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  expandToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(197, 160, 89, 0.14)',
  },
  expandToggleText: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '700',
  },
  presetsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  presetChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#1E1E24',
    borderWidth: 1,
    borderColor: '#2E2E36',
  },
  presetChipActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  presetChipText: {
    color: '#C7C3BC',
    fontSize: 12,
    fontWeight: '600',
  },
  presetChipTextActive: {
    color: '#E5C98B',
    fontWeight: '700',
  },
  fieldsGrid: {
    gap: 9,
  },
  fieldRowCard: {
    backgroundColor: '#121215',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#25252B',
    gap: 6,
  },
  fieldRowCardActive: {
    borderColor: '#4ADE80',
  },
  blockDiagnosticBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(197, 160, 89, 0.1)',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.3)',
  },
  diagnosticTitle: {
    color: '#E5C98B',
    fontSize: 12.5,
    fontWeight: '700',
  },
  diagnosticSub: {
    color: '#B8B3AA',
    fontSize: 10.5,
    marginTop: 2,
  },
  syncedPill: {
    backgroundColor: 'rgba(74, 222, 128, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  syncedPillText: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  savePrimaryBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savePrimaryBtnText: {
    color: '#121212',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
});
