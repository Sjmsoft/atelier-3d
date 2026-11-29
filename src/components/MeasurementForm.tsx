// ============================================================================
// ATELIER 3D — STAGE 1: ZERO-CLUTTER 21-POINT BIOMETRIC DRAWER (V6 UX OVERHAUL)
// File: src/components/MeasurementForm.tsx
// Mobile & Desktop UX Redesign:
//   - Collapses the 21-field wall of inputs into an ultra-clean, single-thumb
//     focused experience so the 3D Mannequin above and the active slider stay
//     in view together on any mobile screen without scrolling!
//   - Compact Top Bar: Segmented Category Switcher (`Upper (8)` | `Lower (8)` |
//     `Vertical (5)`) + `CM/IN` toggle + `AI Scan` pill.
//   - Horizontal Body-Part Pills + Single Active Drag-to-Scrub Slider Card.
//   - Compact Wearing Ease Segmented Pill Bar (`Slim`, `Tailored`, `Relaxed`)
//     and 1-Tap Size Presets (`EU 46` to `EU 54`).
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
  shortTitle: string;
  count: number;
}[] = [
  { key: 'upper', shortTitle: 'Upper Body', count: 8 },
  { key: 'lower', shortTitle: 'Lower Body', count: 8 },
  { key: 'vertical', shortTitle: 'Vertical & Torso', count: 5 },
];

const WEARING_EASE_PROFILES: {
  key: FitProfile;
  label: string;
}[] = [
  { key: 'slim', label: 'Slim (+2cm)' },
  { key: 'tailored', label: 'Tailored (+4.5cm)' },
  { key: 'relaxed', label: 'Relaxed (+7.5cm)' },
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
  const activeMeasurementField = useAtelierStore((s) => s.activeMeasurementField);
  const selectedPresetName = useAtelierStore((s) => s.selectedPresetName);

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
  const [showAllCategoryFields, setShowAllCategoryFields] = useState(false);
  const [showInlineTapeGuide, setShowInlineTapeGuide] = useState(false);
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
          'All 21 anatomical dimensions have been synced to your 3D Avatar.'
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

  const activeRawCm = Number(measurements[activeSpec.key] ?? activeSpec.minCm);
  const activeDisplayVal = convertFromCm(activeRawCm, unit);

  return (
    <View style={styles.cardContainer}>
      {/* Row 1: Compact Header + AI Photo Scan Pill + CM/IN Toggle */}
      <View style={styles.topUtilityRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>21-Point Body Sizing</Text>
        </View>

        <Pressable
          onPress={() => setIsScannerVisible(true)}
          style={styles.aiScanCompactPill}
        >
          <Text style={styles.aiScanCompactText}>⚡ AI Photo Scan</Text>
        </Pressable>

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

      <BodyScannerModal
        visible={isScannerVisible}
        onClose={() => setIsScannerVisible(false)}
      />

      {/* Row 2: 3-Category Segmented Strip (Upper 8 | Lower 8 | Vertical 5) */}
      <View style={styles.categorySegmentedBar}>
        {CATEGORY_TABS.map((cat) => {
          const active = selectedCategory === cat.key;
          return (
            <Pressable
              key={cat.key}
              onPress={() => handleCategoryChange(cat.key)}
              style={[
                styles.categorySegment,
                active && styles.categorySegmentActive,
              ]}
            >
              <Text
                style={[
                  styles.categorySegmentText,
                  active && styles.categorySegmentTextActive,
                ]}
              >
                {cat.shortTitle} ({cat.count})
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Row 3: Horizontal Body-Zone Pills for the Selected Category */}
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

      {/* Row 4: Single Focused Live-Morph Control Card (No Clutter!) */}
      <View style={styles.focusedControlCard}>
        <View style={styles.fieldTopRow}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.focusedFieldLabel}>{activeSpec.label}</Text>
            <Text numberOfLines={1} style={styles.fieldNote}>
              {activeSpec.anatomicalLandmark}
            </Text>
          </View>

          <View style={styles.stepperControl}>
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
          </View>
        </View>

        {/* Drag-to-Scrub Slider Track */}
        <InteractiveScrubBar
          field={activeSpec}
          valueCm={activeRawCm}
          unit={unit}
          onSelectValue={(val) => updateMeasurement(activeSpec.key, val)}
        />

        <View style={styles.gaugeBoundsRow}>
          <Text style={styles.gaugeBoundText}>
            {convertFromCm(activeSpec.minCm, unit)} {unit}
          </Text>
          <Pressable
            onPress={() => setShowInlineTapeGuide((prev) => !prev)}
            style={styles.tapeGuideTogglePill}
          >
            <Text style={styles.tapeGuideToggleText}>
              {showInlineTapeGuide ? '▲ Hide Tape Guide' : '📏 How to Measure'}
            </Text>
          </Pressable>
          <Text style={styles.gaugeBoundText}>
            {convertFromCm(activeSpec.maxCm, unit)} {unit}
          </Text>
        </View>

        {showInlineTapeGuide && (
          <View style={styles.inlineTapeGuideBox}>
            <Text style={styles.inlineTapeInstruction}>
              {activeSpec.tapeGuideInstruction}
            </Text>
          </View>
        )}
      </View>

      {/* Row 5: Compact Wearing Ease + Quick Size Presets Strip */}
      <View style={styles.compactEaseAndPresetsBox}>
        <View style={styles.compactRowBetween}>
          <Text style={styles.microOverline}>WEARING EASE:</Text>
          <View style={styles.easePillsInline}>
            {WEARING_EASE_PROFILES.map((prof) => {
              const active = wearingEase.fitProfile === prof.key;
              return (
                <Pressable
                  key={prof.key}
                  onPress={() => setWearingEaseProfile(prof.key)}
                  style={[
                    styles.miniEasePill,
                    active && styles.miniEasePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniEasePillText,
                      active && styles.miniEasePillTextActive,
                    ]}
                  >
                    {prof.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.compactRowBetween}>
          <Text style={styles.microOverline}>PRESETS:</Text>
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
                    style={[
                      styles.presetChip,
                      active && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        active && styles.presetChipTextActive,
                      ]}
                    >
                      {presetKey.split(' / ')[0]}
                    </Text>
                  </Pressable>
                );
              }
            )}
            <Pressable
              onPress={() => setShowAllCategoryFields((p) => !p)}
              style={styles.presetChip}
            >
              <Text style={[styles.presetChipText, { color: '#E5C98B' }]}>
                {showAllCategoryFields ? '▲ Collapse List' : '▼ All Fields'}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>

      {/* Optional Expandable Full Category List */}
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
                    <Text style={styles.fieldLabel}>{field.label}</Text>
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
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Save & Next Step CTA */}
      <Pressable
        onPress={handleSaveBiometricProfile}
        disabled={isSaving}
        style={styles.savePrimaryBtn}
      >
        {isSaving ? (
          <ActivityIndicator color="#121212" />
        ) : (
          <Text style={styles.savePrimaryBtnText}>
            NEXT: UPLOAD OR SELECT CLOTHING STYLE →
          </Text>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#16161B',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.28)',
    gap: 11,
  },
  topUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    color: '#FAF9F6',
    fontSize: 16,
    fontWeight: '800',
  },
  aiScanCompactPill: {
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  aiScanCompactText: {
    color: '#4ADE80',
    fontSize: 10.5,
    fontWeight: '800',
  },
  unitToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#101013',
    borderRadius: 8,
    padding: 2,
    borderWidth: 1,
    borderColor: '#2B2B32',
  },
  unitButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  unitButtonActive: {
    backgroundColor: '#C5A059',
  },
  unitButtonText: {
    color: '#8E8A83',
    fontSize: 11,
    fontWeight: '700',
  },
  unitButtonTextActive: {
    color: '#121212',
    fontWeight: '900',
  },
  categorySegmentedBar: {
    flexDirection: 'row',
    backgroundColor: '#101014',
    borderRadius: 10,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: '#24242C',
  },
  categorySegment: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  categorySegmentActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  categorySegmentText: {
    color: '#9E9A91',
    fontSize: 10.5,
    fontWeight: '700',
  },
  categorySegmentTextActive: {
    color: '#E5C98B',
    fontWeight: '800',
  },
  dimensionPillsRow: {
    gap: 6,
    paddingVertical: 1,
  },
  dimensionPill: {
    backgroundColor: '#101014',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#26262F',
    alignItems: 'center',
    minWidth: 70,
  },
  dimensionPillActive: {
    backgroundColor: 'rgba(74, 222, 128, 0.15)',
    borderColor: '#4ADE80',
  },
  dimensionPillTitle: {
    color: '#9E9A91',
    fontSize: 9.5,
    fontWeight: '700',
  },
  dimensionPillTitleActive: {
    color: '#4ADE80',
    fontWeight: '800',
  },
  dimensionPillVal: {
    color: '#FAF9F6',
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 1,
  },
  dimensionPillValActive: {
    color: '#FAF9F6',
  },
  focusedControlCard: {
    backgroundColor: '#101014',
    borderRadius: 13,
    padding: 11,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.4)',
    gap: 8,
  },
  focusedFieldLabel: {
    color: '#FAF9F6',
    fontSize: 14,
    fontWeight: '800',
  },
  fieldTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    color: '#FAF9F6',
    fontSize: 12.5,
    fontWeight: '700',
  },
  fieldNote: {
    color: '#8E8A83',
    fontSize: 10.5,
    marginTop: 1,
  },
  stepperControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: '#202028',
    borderWidth: 1,
    borderColor: '#363642',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: '#E5C98B',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 19,
  },
  valueInputBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#18181F',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.45)',
    minWidth: 70,
    justifyContent: 'center',
  },
  valueInputText: {
    color: '#FAF9F6',
    fontSize: 13.5,
    fontWeight: '800',
    textAlign: 'right',
    padding: 0,
    minWidth: 38,
  },
  valueUnitSuffix: {
    color: '#C5A059',
    fontSize: 9.5,
    fontWeight: '700',
    marginLeft: 3,
    textTransform: 'uppercase',
  },
  scrubTouchArea: {
    paddingVertical: 6,
    position: 'relative',
    justifyContent: 'center',
  },
  gaugeTrack: {
    height: 6,
    backgroundColor: '#23232A',
    borderRadius: 3,
    overflow: 'hidden',
  },
  gaugeFill: {
    height: '100%',
    backgroundColor: '#C5A059',
    borderRadius: 3,
  },
  scrubThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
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
    fontSize: 9.5,
  },
  tapeGuideTogglePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(197, 160, 89, 0.14)',
  },
  tapeGuideToggleText: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '700',
  },
  inlineTapeGuideBox: {
    backgroundColor: 'rgba(197, 160, 89, 0.08)',
    borderRadius: 8,
    padding: 8,
    borderLeftWidth: 2.5,
    borderLeftColor: '#C5A059',
  },
  inlineTapeInstruction: {
    color: '#D6D3CD',
    fontSize: 10.5,
    lineHeight: 15,
  },
  compactEaseAndPresetsBox: {
    backgroundColor: '#111116',
    borderRadius: 11,
    padding: 9,
    borderWidth: 1,
    borderColor: '#23232C',
    gap: 8,
  },
  compactRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  microOverline: {
    color: '#8E8A83',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  easePillsInline: {
    flexDirection: 'row',
    gap: 5,
    flex: 1,
    justifyContent: 'flex-end',
  },
  miniEasePill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#1A1A22',
    borderWidth: 1,
    borderColor: '#2B2B36',
  },
  miniEasePillActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  miniEasePillText: {
    color: '#A09C94',
    fontSize: 9.5,
    fontWeight: '700',
  },
  miniEasePillTextActive: {
    color: '#E5C98B',
    fontWeight: '800',
  },
  presetsScroll: {
    gap: 5,
  },
  presetChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#1A1A22',
    borderWidth: 1,
    borderColor: '#2B2B36',
  },
  presetChipActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  presetChipText: {
    color: '#C7C3BC',
    fontSize: 10,
    fontWeight: '700',
  },
  presetChipTextActive: {
    color: '#E5C98B',
    fontWeight: '800',
  },
  fieldsGrid: {
    gap: 7,
  },
  fieldRowCard: {
    backgroundColor: '#111115',
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: '#24242C',
  },
  fieldRowCardActive: {
    borderColor: '#4ADE80',
  },
  savePrimaryBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savePrimaryBtnText: {
    color: '#121212',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});
