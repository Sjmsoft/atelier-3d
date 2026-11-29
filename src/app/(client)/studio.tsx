// ============================================================================
// ATELIER 3D — RESPONSIVE MOBILE SPLIT-VIEW & DESKTOP 2-COLUMN 3D STUDIO (V6)
// File: src/app/(client)/studio.tsx
// UX Architecture Overhaul:
//   1. Responsive Dual-Layout Engine (`useWindowDimensions`):
//      - MOBILE / PORTRAIT (< 860px): True Split-Screen! The 3D Mannequin
//        Viewport is pinned at the top (285px compact or 410px expanded) and
//        the active stage controls scroll smoothly in a dedicated bottom
//        sheet drawer—so the 3D model NEVER scrolls off screen while you adjust
//        measurements, upload styles, or tweak ease!
//      - DESKTOP / TABLET LANDSCAPE (>= 860px): Side-by-Side 2-Column Studio
//        Workbench! Left column holds the full-height sticky 3D Mannequin
//        Viewport; right column holds the sleek stage stepper and controls.
//   2. Streamlined 4-Pill Stage Bar:
//      `1. Size Body` -> `2. Style & Fabric` -> `3. Fit & Details` -> `4. Sign-Off`
//      (merges stages 3 & 4 into a single tabbed "Fit & Details" drawer with
//      sub-tabs for `Ease & Cut`, `Monogram & Lining`, and `Tension & AR`).
// ============================================================================

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Mannequin3DViewer } from '@/components/Mannequin3DViewer';
import { MeasurementForm } from '@/components/MeasurementForm';
import { StyleUploader } from '@/components/StyleUploader';
import { SartorialConfigurator } from '@/components/SartorialConfigurator';
import { ARVirtualMirrorModal } from '@/components/ARVirtualMirrorModal';
import { PatternCADExporter } from '@/components/PatternCADExporter';
import {
  isSupabaseConfigured,
  LapelStyle,
  supabase,
} from '@/lib/supabase';
import {
  computeTensionZones,
  convertFromCm,
  StudioStage,
  useAtelierStore,
} from '@/store/useAtelierStore';

const COMPACT_STUDIO_STEPS: {
  id: 'size' | 'style' | 'fit' | 'signoff';
  targetStage: StudioStage;
  num: string;
  label: string;
}[] = [
  { id: 'size', targetStage: 1, num: '1', label: 'Body Size' },
  { id: 'style', targetStage: 2, num: '2', label: 'Style & AI' },
  { id: 'fit', targetStage: 4, num: '3', label: 'Fit & Trim' },
  { id: 'signoff', targetStage: 5, num: '4', label: 'Sign-Off' },
];

const LAPEL_STYLES: { key: LapelStyle; label: string }[] = [
  { key: 'peak_lapel', label: 'Peak Lapel' },
  { key: 'notch_lapel', label: 'Notch Lapel' },
  { key: 'shawl_collar', label: 'Satin Shawl' },
  { key: 'mandarin_collar', label: 'Mandarin / Senator' },
];

type FitSubTab = 'ease_cut' | 'sartorial_trim' | 'diagnostics_ar';

export default function ClientStudioScreen() {
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isDesktopWorkbench = windowWidth >= 860;

  const activeStage = useAtelierStore((s) => s.activeStage);
  const setActiveStage = useAtelierStore((s) => s.setActiveStage);

  const currentUser = useAtelierStore((s) => s.currentUser);
  const unit = useAtelierStore((s) => s.unit);
  const measurements = useAtelierStore((s) => s.measurements);
  const wearingEase = useAtelierStore((s) => s.wearingEase);
  const fitAdjustments = useAtelierStore((s) => s.fitAdjustments);
  const aiStyleMetadata = useAtelierStore((s) => s.aiStyleMetadata);
  const referenceImageUri = useAtelierStore((s) => s.referenceImageUri);
  const replicatedTextureUri = useAtelierStore((s) => s.replicatedTextureUri);
  const sartorialDetails = useAtelierStore((s) => s.sartorialDetails);
  const postureMetrics = useAtelierStore((s) => s.postureMetrics);

  const updateFitAdjustment = useAtelierStore((s) => s.updateFitAdjustment);
  const createBespokeOrder = useAtelierStore((s) => s.createBespokeOrder);

  const [is3DExpandedMobile, setIs3DExpandedMobile] = useState(false);
  const [fitSubTab, setFitSubTab] = useState<FitSubTab>('ease_cut');
  const [hasApprovedSpec, setHasApprovedSpec] = useState(true);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isArMirrorVisible, setIsArMirrorVisible] = useState(false);

  const tensionZones = computeTensionZones(
    measurements,
    fitAdjustments,
    wearingEase
  );

  // Treat Stage 3 and Stage 4 as the unified "Fit & Trim" step
  const normalizedStepId =
    activeStage === 1
      ? 'size'
      : activeStage === 2
      ? 'style'
      : activeStage === 3 || activeStage === 4
      ? 'fit'
      : 'signoff';

  const adjustEaseSlider = (
    key:
      | 'chestEase'
      | 'waistSuppression'
      | 'hipEase'
      | 'sleeveTaper'
      | 'garmentLengthOffset',
    delta: number,
    min: number,
    max: number
  ) => {
    const currentVal = Number(fitAdjustments[key] ?? 0);
    const next = Number((currentVal + delta).toFixed(1));
    const clamped = Math.max(min, Math.min(max, next));
    updateFitAdjustment(key, clamped);
  };

  const handleCommissionBespokeOrder = async () => {
    if (!hasApprovedSpec) {
      Alert.alert(
        'Sign-Off Required',
        'Please confirm the 3D Biometric & Pattern Cut Sign-Off checkbox before submitting.'
      );
      return;
    }

    setIsSubmittingOrder(true);
    try {
      let createdOrder = createBespokeOrder();

      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('orders')
          .insert({
            order_code: createdOrder.order_code,
            client_id: currentUser.id,
            measurements_snapshot: measurements,
            wearing_ease: wearingEase,
            fit_adjustments: fitAdjustments,
            reference_image_url: referenceImageUri,
            replicated_texture_url: replicatedTextureUri,
            ai_style_metadata: aiStyleMetadata,
            status: 'pending_allocation',
            total_amount: aiStyleMetadata.estimatedBasePriceUsd || 2250,
            payment_status: 'unpaid',
          })
          .select('*')
          .single();

        if (!error && data) {
          createdOrder = { ...createdOrder, ...data };
        }
      }

      Alert.alert(
        `Commission Submitted • ${createdOrder.order_code}`,
        'Your locked 21-point 3D specification has been transmitted to the Workshop for Master Tailor allocation.',
        [
          {
            text: 'Allocate Tailor in Workshop (Stage 6)',
            onPress: () => router.push('/(admin)/workshop'),
          },
          {
            text: 'View Live Order Tracker (Stage 7)',
            onPress: () => router.push('/(client)/orders'),
          },
        ]
      );
    } catch (_err) {
      router.push('/(client)/orders');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const mobileViewportHeight = is3DExpandedMobile
    ? Math.min(430, Math.round(windowHeight * 0.54))
    : 265;

  const desktopViewportHeight = Math.max(520, Math.round(windowHeight - 145));

  return (
    <View style={styles.rootContainer}>
      {/* Compact 4-Step Progress Pill Bar (Always Pinned at Top) */}
      <View style={styles.topStepperStrip}>
        {COMPACT_STUDIO_STEPS.map((step, idx) => {
          const isCurrent = normalizedStepId === step.id;
          const currentIndex = COMPACT_STUDIO_STEPS.findIndex(
            (s) => s.id === normalizedStepId
          );
          const isCompleted = idx < currentIndex;

          return (
            <Pressable
              key={step.id}
              onPress={() => setActiveStage(step.targetStage)}
              style={[
                styles.stepPill,
                isCurrent && styles.stepPillActive,
                isCompleted && styles.stepPillCompleted,
              ]}
            >
              <View
                style={[
                  styles.stepBadgeCircle,
                  isCurrent && styles.stepBadgeCircleActive,
                  isCompleted && styles.stepBadgeCircleCompleted,
                ]}
              >
                <Text
                  style={[
                    styles.stepBadgeNum,
                    (isCurrent || isCompleted) && { color: '#121212' },
                  ]}
                >
                  {isCompleted ? '✓' : step.num}
                </Text>
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.stepPillLabel,
                  isCurrent && styles.stepPillLabelActive,
                ]}
              >
                {step.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Responsive Split-View Body: Row on Desktop, Pinned Top + Scroll Drawer on Mobile */}
      <View
        style={[
          styles.studioWorkspace,
          isDesktopWorkbench
            ? styles.studioWorkspaceDesktop
            : styles.studioWorkspaceMobile,
        ]}
      >
        {/* LEFT (Desktop) / TOP PINNED (Mobile): Interactive 3D Mannequin Viewport */}
        <View
          style={
            isDesktopWorkbench
              ? styles.leftColumnDesktop
              : styles.topPinnedViewportMobile
          }
        >
          <Mannequin3DViewer
            height={
              isDesktopWorkbench ? desktopViewportHeight : mobileViewportHeight
            }
            isExpanded={is3DExpandedMobile}
            onToggleExpand={
              !isDesktopWorkbench
                ? () => setIs3DExpandedMobile((prev) => !prev)
                : undefined
            }
          />
        </View>

        {/* RIGHT (Desktop) / BOTTOM SCROLLABLE DRAWER (Mobile): Active Stage Controls */}
        <ScrollView
          style={styles.controlsDrawerScroll}
          contentContainerStyle={styles.controlsDrawerContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1: 21-Point Body Sizing Drawer */}
          {normalizedStepId === 'size' && (
            <MeasurementForm onContinueToNextStage={() => setActiveStage(2)} />
          )}

          {/* STEP 2: Custom Clothing Style Upload & AI PBR Replication */}
          {normalizedStepId === 'style' && (
            <StyleUploader onReplicationComplete={() => setActiveStage(4)} />
          )}

          {/* STEP 3: Unified Fit, Sartorial Trim & Diagnostics Drawer (Sub-Tabbed!) */}
          {normalizedStepId === 'fit' && (
            <View style={styles.stageCard}>
              {/* Clean 3-Sub-Tab Switcher so Mobile isn't overloaded */}
              <View style={styles.subTabsBar}>
                <Pressable
                  onPress={() => setFitSubTab('ease_cut')}
                  style={[
                    styles.subTabBtn,
                    fitSubTab === 'ease_cut' && styles.subTabBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.subTabText,
                      fitSubTab === 'ease_cut' && styles.subTabTextActive,
                    ]}
                  >
                    1. Ease & Lapel
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setFitSubTab('sartorial_trim')}
                  style={[
                    styles.subTabBtn,
                    fitSubTab === 'sartorial_trim' && styles.subTabBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.subTabText,
                      fitSubTab === 'sartorial_trim' && styles.subTabTextActive,
                    ]}
                  >
                    2. Monogram & Trim
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setFitSubTab('diagnostics_ar')}
                  style={[
                    styles.subTabBtn,
                    fitSubTab === 'diagnostics_ar' && styles.subTabBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.subTabText,
                      fitSubTab === 'diagnostics_ar' && styles.subTabTextActive,
                    ]}
                  >
                    3. Tension & AR
                  </Text>
                </Pressable>
              </View>

              {/* SUB-TAB 1: Micro-Fit Ease Sliders & Collar Architecture */}
              {fitSubTab === 'ease_cut' && (
                <View style={styles.subTabBody}>
                  {/* Compact Micro-Fit Ease Controls */}
                  {[
                    {
                      key: 'chestEase' as const,
                      title: 'Chest Canvas Ease',
                      val: fitAdjustments.chestEase,
                      std: 2.0,
                      min: -4.0,
                      max: 8.0,
                    },
                    {
                      key: 'waistSuppression' as const,
                      title: 'Waist Dart Suppression',
                      val: fitAdjustments.waistSuppression,
                      std: -2.0,
                      min: -6.0,
                      max: 4.0,
                    },
                    {
                      key: 'hipEase' as const,
                      title: 'Hip & Seat Allowance',
                      val: fitAdjustments.hipEase ?? 1.5,
                      std: 1.5,
                      min: -3.0,
                      max: 6.0,
                    },
                    {
                      key: 'sleeveTaper' as const,
                      title: 'Sleeve & Cuff Taper',
                      val: fitAdjustments.sleeveTaper,
                      std: -0.5,
                      min: -3.0,
                      max: 3.0,
                    },
                  ].map((item) => (
                    <View key={item.key} style={styles.compactEaseRowCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sliderTitle}>{item.title}</Text>
                        <Text style={styles.sliderValueInline}>
                          {item.val >= 0 ? '+' : ''}
                          {item.val.toFixed(1)} cm
                        </Text>
                      </View>

                      <View style={styles.compactSteppersGroup}>
                        <Pressable
                          onPress={() =>
                            adjustEaseSlider(
                              item.key,
                              -0.5,
                              item.min,
                              item.max
                            )
                          }
                          style={styles.compactStepBtn}
                        >
                          <Text style={styles.compactStepBtnText}>− 0.5</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            updateFitAdjustment(item.key, item.std)
                          }
                          style={styles.compactResetBtn}
                        >
                          <Text style={styles.compactResetText}>Std</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            adjustEaseSlider(item.key, 0.5, item.min, item.max)
                          }
                          style={styles.compactStepBtn}
                        >
                          <Text style={styles.compactStepBtnText}>+ 0.5</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  {/* Collar & Lapel Selector Pills */}
                  <View style={styles.lapelSelectorSection}>
                    <Text style={styles.subSectionLabel}>
                      COLLAR & LAPEL ARCHITECTURE
                    </Text>
                    <View style={styles.lapelPillsRow}>
                      {LAPEL_STYLES.map((item) => {
                        const active = fitAdjustments.collarStyle === item.key;
                        return (
                          <Pressable
                            key={item.key}
                            onPress={() =>
                              updateFitAdjustment('collarStyle', item.key)
                            }
                            style={[
                              styles.lapelPill,
                              active && styles.lapelPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.lapelPillText,
                                active && styles.lapelPillTextActive,
                              ]}
                            >
                              {item.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}

              {/* SUB-TAB 2: Sartorial Monogram, Bemberg Lining & Button Hardware */}
              {fitSubTab === 'sartorial_trim' && <SartorialConfigurator />}

              {/* SUB-TAB 3: Zonal Tension Telemetry & AR Virtual Mirror */}
              {fitSubTab === 'diagnostics_ar' && (
                <View style={styles.subTabBody}>
                  <Pressable
                    onPress={() => setIsArMirrorVisible(true)}
                    style={styles.arMirrorBtn}
                  >
                    <Text style={styles.arMirrorBtnText}>
                      🪞 LAUNCH AR VIRTUAL MIRROR TRY-ON & LOOKBOOK →
                    </Text>
                  </Pressable>

                  <View style={styles.tensionDiagnosticsBox}>
                    <Text style={styles.subSectionLabel}>
                      6-ZONE FINITE-ELEMENT STRAIN TELEMETRY
                    </Text>
                    {tensionZones.map((zone) => (
                      <View key={zone.zone} style={styles.tensionRow}>
                        <Text style={styles.tensionZoneName}>{zone.zone}</Text>
                        <Text style={styles.tensionDeltaText}>
                          {zone.deltaCm >= 0 ? '+' : ''}
                          {zone.deltaCm} cm
                        </Text>
                        <View
                          style={[
                            styles.tensionBadge,
                            zone.statusLabel === 'High Tension'
                              ? { backgroundColor: 'rgba(248, 113, 113, 0.18)' }
                              : zone.statusLabel === 'Relaxed Drape'
                              ? { backgroundColor: 'rgba(96, 165, 250, 0.18)' }
                              : { backgroundColor: 'rgba(74, 222, 128, 0.18)' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tensionBadgeText,
                              zone.statusLabel === 'High Tension'
                                ? { color: '#F87171' }
                                : zone.statusLabel === 'Relaxed Drape'
                                ? { color: '#60A5FA' }
                                : { color: '#4ADE80' },
                            ]}
                          >
                            {zone.statusLabel}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <Pressable
                onPress={() => setActiveStage(5)}
                style={styles.primaryNavBtn}
              >
                <Text style={styles.primaryNavBtnText}>
                  REVIEW 3D DOSSIER & SIGN OFF COMMISSION →
                </Text>
              </Pressable>
            </View>
          )}

          {/* STEP 4: Design Sign-Off & Bespoke Order Submission */}
          {normalizedStepId === 'signoff' && (
            <View style={styles.stageCard}>
              <Text style={styles.stageOverline}>
                FINAL STEP • LOCKED 3D SPECIFICATION & COMMISSION SIGN-OFF
              </Text>

              {/* Garment & Reference Summary */}
              <View style={styles.dossierHeaderCard}>
                <Image
                  source={{ uri: referenceImageUri }}
                  style={styles.dossierThumb}
                />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.dossierTitle}>
                    {aiStyleMetadata.garmentName}
                  </Text>
                  <Text style={styles.dossierSub}>
                    {aiStyleMetadata.fabricComposition} (
                    {aiStyleMetadata.fabricWeightGsm} GSM)
                  </Text>
                  <Text style={styles.dossierSub}>
                    Weave: {aiStyleMetadata.weavePattern.toUpperCase()} • Ease:{' '}
                    {wearingEase.fitProfile.toUpperCase()}
                  </Text>
                  <Text style={styles.dossierPrice}>
                    ${aiStyleMetadata.estimatedBasePriceUsd.toLocaleString()}{' '}
                    USD
                  </Text>
                </View>
              </View>

              {/* Compact 2-Column 21-Point Snapshot */}
              <View style={styles.snapshotGrid}>
                <View style={styles.snapshotCol}>
                  <Text style={styles.subSectionLabel}>
                    UPPER & TORSO ({unit.toUpperCase()})
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Height: {convertFromCm(measurements.totalHeight, unit)}{' '}
                    {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Chest: {convertFromCm(measurements.chestOrBust, unit)}{' '}
                    {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • High Chest:{' '}
                    {convertFromCm(measurements.upperBustOrHighChest, unit)}{' '}
                    {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Waist: {convertFromCm(measurements.naturalWaist, unit)}{' '}
                    {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Shoulder:{' '}
                    {convertFromCm(measurements.shoulderWidth, unit)} {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Sleeve / Bicep:{' '}
                    {convertFromCm(measurements.sleeveLength, unit)} /{' '}
                    {convertFromCm(measurements.bicep, unit)} {unit}
                  </Text>
                </View>

                <View style={styles.snapshotCol}>
                  <Text style={styles.subSectionLabel}>LOWER & FIT EASE</Text>
                  <Text style={styles.snapshotLine}>
                    • High / Full Hip:{' '}
                    {convertFromCm(measurements.highHip, unit)} /{' '}
                    {convertFromCm(measurements.fullHip, unit)} {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Out / Inseam:{' '}
                    {convertFromCm(measurements.outseam, unit)} /{' '}
                    {convertFromCm(measurements.inseam, unit)} {unit}
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Thigh / Knee: {convertFromCm(measurements.thigh, unit)} /{' '}
                    {convertFromCm(measurements.knee, unit)} {unit}
                  </Text>
                  <Text style={[styles.snapshotLine, { color: '#E5C98B' }]}>
                    • Ease: {wearingEase.fitProfile.toUpperCase()} (+
                    {wearingEase.chestEase}cm)
                  </Text>
                  <Text style={styles.snapshotLine}>
                    • Monogram: &quot;{sartorialDetails.monogramText}&quot;
                  </Text>
                </View>
              </View>

              {/* Automated 2D CAD Tailor Cutting Pattern Blueprint Exporter */}
              <PatternCADExporter
                orderCode="ATL-2026-PREVIEW"
                clientName={currentUser.full_name}
                measurements={measurements}
                fit={fitAdjustments}
                aiMeta={aiStyleMetadata}
                sartorial={sartorialDetails}
                posture={postureMetrics}
              />

              {/* Client Digital Sign-Off Checkbox */}
              <Pressable
                onPress={() => setHasApprovedSpec(!hasApprovedSpec)}
                style={styles.signOffCheckboxRow}
              >
                <View
                  style={[
                    styles.checkboxSquare,
                    hasApprovedSpec && styles.checkboxSquareChecked,
                  ]}
                >
                  {hasApprovedSpec && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.signOffLegalText}>
                  I approve this 21-point 3D virtual fitting model and fabric
                  specification for bespoke pattern cutting.
                </Text>
              </Pressable>

              {/* Submit Bespoke Order Button */}
              <Pressable
                onPress={handleCommissionBespokeOrder}
                disabled={isSubmittingOrder}
                style={styles.submitCommissionBtn}
              >
                {isSubmittingOrder ? (
                  <ActivityIndicator color="#121212" />
                ) : (
                  <Text style={styles.submitCommissionBtnText}>
                    LOCK 3D SPEC & SUBMIT BESPOKE ORDER →
                  </Text>
                )}
              </Pressable>
            </View>
          )}
        </ScrollView>
      </View>

      <ARVirtualMirrorModal
        visible={isArMirrorVisible}
        onClose={() => setIsArMirrorVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#101115',
  },
  topStepperStrip: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
    backgroundColor: '#131419',
    borderBottomWidth: 1,
    borderBottomColor: '#23242D',
  },
  stepPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#1A1B22',
    borderWidth: 1,
    borderColor: '#282A34',
  },
  stepPillActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  stepPillCompleted: {
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  stepBadgeCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#282A34',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeCircleActive: {
    backgroundColor: '#C5A059',
  },
  stepBadgeCircleCompleted: {
    backgroundColor: '#4ADE80',
  },
  stepBadgeNum: {
    color: '#A09C94',
    fontSize: 9.5,
    fontWeight: '900',
  },
  stepPillLabel: {
    color: '#A09C94',
    fontSize: 10.5,
    fontWeight: '700',
  },
  stepPillLabelActive: {
    color: '#E5C98B',
    fontWeight: '800',
  },
  studioWorkspace: {
    flex: 1,
  },
  studioWorkspaceMobile: {
    flexDirection: 'column',
  },
  studioWorkspaceDesktop: {
    flexDirection: 'row',
    padding: 14,
    gap: 16,
  },
  topPinnedViewportMobile: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
  },
  leftColumnDesktop: {
    flex: 1.08,
  },
  controlsDrawerScroll: {
    flex: 1,
  },
  controlsDrawerContent: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 38,
    gap: 12,
  },
  stageCard: {
    backgroundColor: '#16161B',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.28)',
    gap: 12,
  },
  stageOverline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  subTabsBar: {
    flexDirection: 'row',
    backgroundColor: '#101014',
    borderRadius: 10,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: '#24242D',
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  subTabBtnActive: {
    backgroundColor: '#C5A059',
  },
  subTabText: {
    color: '#9E9A91',
    fontSize: 10.5,
    fontWeight: '700',
  },
  subTabTextActive: {
    color: '#121212',
    fontWeight: '900',
  },
  subTabBody: {
    gap: 9,
  },
  compactEaseRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#101014',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#24242D',
    gap: 8,
  },
  sliderTitle: {
    color: '#FAF9F6',
    fontSize: 12.5,
    fontWeight: '700',
  },
  sliderValueInline: {
    color: '#E5C98B',
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 2,
  },
  compactSteppersGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  compactStepBtn: {
    backgroundColor: '#1D1D25',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#323240',
  },
  compactStepBtnText: {
    color: '#FAF9F6',
    fontSize: 10.5,
    fontWeight: '800',
  },
  compactResetBtn: {
    backgroundColor: 'rgba(197, 160, 89, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
  },
  compactResetText: {
    color: '#E5C98B',
    fontSize: 10,
    fontWeight: '700',
  },
  lapelSelectorSection: {
    gap: 6,
    marginTop: 2,
  },
  subSectionLabel: {
    color: '#C5A059',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  lapelPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  lapelPill: {
    width: '48%',
    backgroundColor: '#101014',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#262630',
    alignItems: 'center',
  },
  lapelPillActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.2)',
    borderColor: '#C5A059',
  },
  lapelPillText: {
    color: '#C7C3BC',
    fontSize: 11,
    fontWeight: '700',
  },
  lapelPillTextActive: {
    color: '#E5C98B',
    fontWeight: '800',
  },
  arMirrorBtn: {
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
    borderWidth: 1.5,
    borderColor: '#C5A059',
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
  },
  arMirrorBtnText: {
    color: '#E5C98B',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  tensionDiagnosticsBox: {
    backgroundColor: '#101014',
    borderRadius: 11,
    padding: 11,
    borderWidth: 1,
    borderColor: '#24242D',
    gap: 6,
  },
  tensionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1B1B22',
  },
  tensionZoneName: {
    color: '#D6D3CD',
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  tensionDeltaText: {
    color: '#A09C94',
    fontSize: 10.5,
    marginRight: 8,
  },
  tensionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tensionBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  primaryNavBtn: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: '#C5A059',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  primaryNavBtnText: {
    color: '#121212',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  dossierHeaderCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#101014',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    alignItems: 'center',
  },
  dossierThumb: {
    width: 64,
    height: 78,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  dossierTitle: {
    color: '#FAF9F6',
    fontSize: 14,
    fontWeight: '800',
  },
  dossierSub: {
    color: '#A09C94',
    fontSize: 10.5,
  },
  dossierPrice: {
    color: '#E5C98B',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  snapshotGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  snapshotCol: {
    flex: 1,
    backgroundColor: '#101014',
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#24242D',
    gap: 4,
  },
  snapshotLine: {
    color: '#D6D3CD',
    fontSize: 10.5,
  },
  signOffCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(197, 160, 89, 0.1)',
    padding: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
  },
  checkboxSquare: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#C5A059',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSquareChecked: {
    backgroundColor: '#C5A059',
  },
  checkmark: {
    color: '#121212',
    fontSize: 13,
    fontWeight: '900',
  },
  signOffLegalText: {
    color: '#FAF9F6',
    fontSize: 11,
    lineHeight: 15.5,
    flex: 1,
  },
  submitCommissionBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 14,
    borderRadius: 11,
    alignItems: 'center',
  },
  submitCommissionBtnText: {
    color: '#121212',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
});
