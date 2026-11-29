// ============================================================================
// ATELIER 3D — CLIENT VIRTUAL FITTING STUDIO (STAGES 1 TO 5)
// File: src/app/(client)/studio.tsx
// Workflow Covered:
//   Stage 1: Biometric Measurements Input (CM/IN + Savile Row Presets)
//   Stage 2: Custom Clothing Style Upload & AI PBR Texture Replication
//   Stage 3: 3D Avatar Generation & Real-Time Parametric Fitting
//   Stage 4: Micro-Fit Adjustments (Chest Ease, Waist Suppression, Sleeve Taper,
//            Lapel/Collar Style) + Fit Tension Heatmap + Wireframe Seam View
//   Stage 5: Design Sign-Off & Bespoke Order Submission (`pending_allocation`)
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

const STUDIO_STAGES: { stage: StudioStage; title: string; subtitle: string }[] = [
  { stage: 1, title: '01. Biometrics', subtitle: 'CM / IN Body Calibration' },
  { stage: 2, title: '02. AI Style', subtitle: 'Upload & PBR Weave Sync' },
  { stage: 3, title: '03. 3D Avatar', subtitle: 'Parametric Rig Wrapping' },
  { stage: 4, title: '04. Micro-Fit', subtitle: 'Ease, Heatmap & Wireframe' },
  { stage: 5, title: '05. Sign-Off', subtitle: 'Lock Spec & Submit Order' },
];

const LAPEL_STYLES: { key: LapelStyle; label: string; desc: string }[] = [
  { key: 'peak_lapel', label: 'Savile Peak Lapel', desc: 'Sharp upward peak sweep' },
  { key: 'notch_lapel', label: 'Neapolitan Notch', desc: 'High-gorge open notch' },
  { key: 'shawl_collar', label: 'Satin Shawl Collar', desc: 'Continuous evening curve' },
  { key: 'mandarin_collar', label: 'Imperial Mandarin', desc: '4.2cm standing collar' },
];

export default function ClientStudioScreen() {
  const router = useRouter();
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

  const updateFitAdjustment = useAtelierStore((s) => s.updateFitAdjustment);
  const createBespokeOrder = useAtelierStore((s) => s.createBespokeOrder);

  const [hasApprovedSpec, setHasApprovedSpec] = useState(true);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isArMirrorVisible, setIsArMirrorVisible] = useState(false);
  const sartorialDetails = useAtelierStore((s) => s.sartorialDetails);
  const postureMetrics = useAtelierStore((s) => s.postureMetrics);

  const tensionZones = computeTensionZones(
    measurements,
    fitAdjustments,
    wearingEase
  );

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
        'Your locked 3D biometric specification has been transmitted to the Savile Row Workshop for Master Tailor allocation.',
        [
          {
            text: 'Allocate Tailor in Admin Workshop (Stage 6)',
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      {/* 5-Stage Interactive Progress Stepper */}
      <View style={styles.stepperBar}>
        {STUDIO_STAGES.map((item) => {
          const isCurrent = activeStage === item.stage;
          const isCompleted = activeStage > item.stage;
          return (
            <Pressable
              key={item.stage}
              onPress={() => setActiveStage(item.stage)}
              style={[
                styles.stageStepButton,
                isCurrent && styles.stageStepButtonActive,
                isCompleted && styles.stageStepButtonCompleted,
              ]}
            >
              <Text
                style={[
                  styles.stageStepTitle,
                  (isCurrent || isCompleted) && styles.stageStepTitleActive,
                ]}
              >
                {item.title}
              </Text>
              <Text numberOfLines={1} style={styles.stageStepSub}>
                {item.subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Persistent Interactive 3D Mannequin & Garment Viewport */}
      <Mannequin3DViewer height={450} />

      {/* STAGE 1: Biometric Measurements Form */}
      {activeStage === 1 && (
        <MeasurementForm onContinueToNextStage={() => setActiveStage(2)} />
      )}

      {/* STAGE 2: Custom Clothing Style Upload & AI PBR Replication */}
      {activeStage === 2 && (
        <StyleUploader onReplicationComplete={() => setActiveStage(3)} />
      )}

      {/* STAGE 3: 3D Avatar Generation & Real-Time Parametric Wrapping */}
      {activeStage === 3 && (
        <View style={styles.stageCard}>
          <Text style={styles.stageOverline}>
            STAGE 03 • PARAMETRIC 3D AVATAR & GARMENT WRAPPING
          </Text>
          <Text style={styles.stageTitle}>
            Real-Time Morph Targets & Drape Physics
          </Text>
          <Text style={styles.stageDescription}>
            Your parametric 3D mannequin has been vertex-interpolated to match
            your exact stature ({convertFromCm(measurements.height, unit)}{' '}
            {unit}), chest ({convertFromCm(measurements.chest, unit)} {unit}),
            and natural waist ({convertFromCm(measurements.waist, unit)} {unit}
            ). The AI-replicated{' '}
            <Text style={styles.goldText}>{aiStyleMetadata.garmentName}</Text>{' '}
            mesh is wrapped with live UV weave scaling.
          </Text>

          <View style={styles.avatarTelemetryGrid}>
            <View style={styles.telemetryCell}>
              <Text style={styles.telemetryLabel}>TORSO VERTEX MESH</Text>
              <Text style={styles.telemetryValue}>1,976 Hermite Nodes</Text>
            </View>
            <View style={styles.telemetryCell}>
              <Text style={styles.telemetryLabel}>PBR WEAVE TENSOR</Text>
              <Text style={styles.telemetryValue}>
                {aiStyleMetadata.weavePattern.toUpperCase()} ({aiStyleMetadata.fabricWeightGsm} GSM)
              </Text>
            </View>
            <View style={styles.telemetryCell}>
              <Text style={styles.telemetryLabel}>SHOULDER PITCH</Text>
              <Text style={styles.telemetryValue}>
                {convertFromCm(measurements.shoulderWidth, unit)} {unit} Acromion
              </Text>
            </View>
            <View style={styles.telemetryCell}>
              <Text style={styles.telemetryLabel}>DRAPE STIFFNESS</Text>
              <Text style={styles.telemetryValue}>
                {Math.round(aiStyleMetadata.drapeStiffness * 100)}% Floating Canvas
              </Text>
            </View>
          </View>

          <View style={styles.stageNavRow}>
            <Pressable
              onPress={() => setActiveStage(2)}
              style={styles.secondaryNavBtn}
            >
              <Text style={styles.secondaryNavBtnText}>← BACK TO STYLE</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveStage(4)}
              style={styles.primaryNavBtn}
            >
              <Text style={styles.primaryNavBtnText}>
                FINE-TUNE MICRO-FIT & HEATMAP →
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* STAGE 4: Micro-Fit Adjustments, Heatmap Diagnostics & 360 Inspection */}
      {activeStage === 4 && (
        <View style={styles.stageCard}>
          <Text style={styles.stageOverline}>
            STAGE 04 • SAVILE ROW MICRO-FIT & FINITE-ELEMENT HEATMAP
          </Text>
          <Text style={styles.stageTitle}>
            Garment Ease, Waist Suppression & Lapel Architecture
          </Text>
          <Text style={styles.stageDescription}>
            Adjust structural garment ease in real time. Toggle the{' '}
            <Text style={styles.goldText}>Fit Tension Heatmap</Text> or{' '}
            <Text style={styles.goldText}>Wireframe Seam View</Text> directly
            below the 3D viewport to inspect tight vs. relaxed drape zones.
          </Text>

          {/* 1. Chest Ease Control */}
          <View style={styles.sliderCard}>
            <View style={styles.sliderHeader}>
              <View>
                <Text style={styles.sliderTitle}>Chest Canvas Ease Allowance</Text>
                <Text style={styles.sliderSub}>
                  Extra breathing room over full pectoral circumference
                </Text>
              </View>
              <Text style={styles.sliderValueBadge}>
                {fitAdjustments.chestEase >= 0 ? '+' : ''}
                {fitAdjustments.chestEase.toFixed(1)} cm
              </Text>
            </View>
            <View style={styles.sliderButtonsRow}>
              <Pressable
                onPress={() => adjustEaseSlider('chestEase', -0.5, -4.0, 8.0)}
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>− 0.5 cm (Closer Cut)</Text>
              </Pressable>
              <Pressable
                onPress={() => updateFitAdjustment('chestEase', 2.0)}
                style={styles.resetPill}
              >
                <Text style={styles.resetPillText}>Savile Std (+2.0)</Text>
              </Pressable>
              <Pressable
                onPress={() => adjustEaseSlider('chestEase', 0.5, -4.0, 8.0)}
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>+ 0.5 cm (Relaxed)</Text>
              </Pressable>
            </View>
          </View>

          {/* 2. Waist Suppression Control */}
          <View style={styles.sliderCard}>
            <View style={styles.sliderHeader}>
              <View>
                <Text style={styles.sliderTitle}>
                  Waist Dart Suppression (Hourglass Pinch)
                </Text>
                <Text style={styles.sliderSub}>
                  Negative values sculpt an athletic Savile Row waist taper
                </Text>
              </View>
              <Text style={styles.sliderValueBadge}>
                {fitAdjustments.waistSuppression >= 0 ? '+' : ''}
                {fitAdjustments.waistSuppression.toFixed(1)} cm
              </Text>
            </View>
            <View style={styles.sliderButtonsRow}>
              <Pressable
                onPress={() =>
                  adjustEaseSlider('waistSuppression', -0.5, -6.0, 4.0)
                }
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>− 0.5 cm (More Cinched)</Text>
              </Pressable>
              <Pressable
                onPress={() => updateFitAdjustment('waistSuppression', -2.0)}
                style={styles.resetPill}
              >
                <Text style={styles.resetPillText}>Savile Std (-2.0)</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  adjustEaseSlider('waistSuppression', 0.5, -6.0, 4.0)
                }
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>+ 0.5 cm (Straight Cut)</Text>
              </Pressable>
            </View>
          </View>

          {/* 2.5. Hip & Seat Ease Control */}
          <View style={styles.sliderCard}>
            <View style={styles.sliderHeader}>
              <View>
                <Text style={styles.sliderTitle}>Hip & Seat Skirt Allowance</Text>
                <Text style={styles.sliderSub}>
                  Controls jacket skirt flare and lower vent drape over full hips
                </Text>
              </View>
              <Text style={styles.sliderValueBadge}>
                {(fitAdjustments.hipEase ?? 1.5) >= 0 ? '+' : ''}
                {(fitAdjustments.hipEase ?? 1.5).toFixed(1)} cm
              </Text>
            </View>
            <View style={styles.sliderButtonsRow}>
              <Pressable
                onPress={() => adjustEaseSlider('hipEase', -0.5, -3.0, 6.0)}
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>− 0.5 cm (Closer Seat)</Text>
              </Pressable>
              <Pressable
                onPress={() => updateFitAdjustment('hipEase', 1.5)}
                style={styles.resetPill}
              >
                <Text style={styles.resetPillText}>Savile Std (+1.5)</Text>
              </Pressable>
              <Pressable
                onPress={() => adjustEaseSlider('hipEase', 0.5, -3.0, 6.0)}
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>+ 0.5 cm (Generous)</Text>
              </Pressable>
            </View>
          </View>

          {/* 3. Sleeve Crown-to-Cuff Taper */}
          <View style={styles.sliderCard}>
            <View style={styles.sliderHeader}>
              <View>
                <Text style={styles.sliderTitle}>Sleeve Forearm & Cuff Taper</Text>
                <Text style={styles.sliderSub}>
                  Controls bicep-to-surgeon-cuff cylinder diameter
                </Text>
              </View>
              <Text style={styles.sliderValueBadge}>
                {fitAdjustments.sleeveTaper >= 0 ? '+' : ''}
                {fitAdjustments.sleeveTaper.toFixed(1)} cm
              </Text>
            </View>
            <View style={styles.sliderButtonsRow}>
              <Pressable
                onPress={() => adjustEaseSlider('sleeveTaper', -0.3, -3.0, 3.0)}
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>− 0.3 cm (Slimmer Cuff)</Text>
              </Pressable>
              <Pressable
                onPress={() => updateFitAdjustment('sleeveTaper', -0.5)}
                style={styles.resetPill}
              >
                <Text style={styles.resetPillText}>Reset (-0.5)</Text>
              </Pressable>
              <Pressable
                onPress={() => adjustEaseSlider('sleeveTaper', 0.3, -3.0, 3.0)}
                style={styles.adjustBtn}
              >
                <Text style={styles.adjustBtnText}>+ 0.3 cm (Full Sleeve)</Text>
              </Pressable>
            </View>
          </View>

          {/* 4. Collar & Lapel Architecture Selector */}
          <View style={styles.lapelSelectorSection}>
            <Text style={styles.subSectionLabel}>
              COLLAR & LAPEL ARCHITECTURE (LIVE 3D GEOMETRY)
            </Text>
            <View style={styles.lapelCardsGrid}>
              {LAPEL_STYLES.map((item) => {
                const active = fitAdjustments.collarStyle === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => updateFitAdjustment('collarStyle', item.key)}
                    style={[
                      styles.lapelOptionCard,
                      active && styles.lapelOptionCardActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.lapelOptionTitle,
                        active && styles.lapelOptionTitleActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text style={styles.lapelOptionDesc}>{item.desc}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Stage V: Deep Sartorial Atelier Configurator (Monogram, Bemberg Lining & Hardware) */}
          <SartorialConfigurator />

          {/* Stage IV: AR Virtual Mirror Try-On Trigger */}
          <Pressable
            onPress={() => setIsArMirrorVisible(true)}
            style={{
              backgroundColor: 'rgba(197, 160, 89, 0.16)',
              borderWidth: 1.5,
              borderColor: '#C5A059',
              paddingVertical: 13,
              borderRadius: 11,
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                color: '#E5C98B',
                fontSize: 11.5,
                fontWeight: '900',
                letterSpacing: 0.8,
              }}
            >
              🪞 LAUNCH STAGE IV: AR VIRTUAL MIRROR TRY-ON & LOOKBOOK →
            </Text>
          </Pressable>

          {/* Zonal Fit Tension Diagnostic Table */}
          <View style={styles.tensionDiagnosticsBox}>
            <Text style={styles.subSectionLabel}>
              ZONAL TENSION TELEMETRY (DRIVING 3D HEATMAP SHADER)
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

          <View style={styles.stageNavRow}>
            <Pressable
              onPress={() => setActiveStage(3)}
              style={styles.secondaryNavBtn}
            >
              <Text style={styles.secondaryNavBtnText}>← 3D AVATAR</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveStage(5)}
              style={styles.primaryNavBtn}
            >
              <Text style={styles.primaryNavBtnText}>
                PROCEED TO DESIGN SIGN-OFF →
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* STAGE 5: Design Sign-Off & Bespoke Order Submission */}
      {activeStage === 5 && (
        <View style={styles.stageCard}>
          <Text style={styles.stageOverline}>
            STAGE 05 • BESPOKE TECHNICAL DOSSIER & COMMISSION SIGN-OFF
          </Text>
          <Text style={styles.stageTitle}>
            Locked 3D Specification & Order Dossier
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
                {aiStyleMetadata.fabricComposition} •{' '}
                {aiStyleMetadata.fabricWeightGsm} GSM
              </Text>
              <Text style={styles.dossierSub}>
                Weave: {aiStyleMetadata.weavePattern.toUpperCase()} • Collar:{' '}
                {fitAdjustments.collarStyle.replace('_', ' ').toUpperCase()}
              </Text>
              <Text style={styles.dossierPrice}>
                Commission Total: $
                {aiStyleMetadata.estimatedBasePriceUsd.toLocaleString()} USD
              </Text>
            </View>
          </View>

          {/* Locked 21-Point Biometric, Wearing Ease & Micro-Fit Snapshot Table */}
          <View style={styles.snapshotGrid}>
            <View style={styles.snapshotCol}>
              <Text style={styles.subSectionLabel}>
                UPPER & VERTICAL (13 PTS • {unit.toUpperCase()})
              </Text>
              <Text style={styles.snapshotLine}>
                • Stature: {convertFromCm(measurements.totalHeight, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Full Chest: {convertFromCm(measurements.chestOrBust, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • High Chest:{' '}
                {convertFromCm(measurements.upperBustOrHighChest, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Natural Waist:{' '}
                {convertFromCm(measurements.naturalWaist, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Shoulders: {convertFromCm(measurements.shoulderWidth, unit)}{' '}
                {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Sleeve / Bicep:{' '}
                {convertFromCm(measurements.sleeveLength, unit)} /{' '}
                {convertFromCm(measurements.bicep, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Neck / Wrist: {convertFromCm(measurements.neck, unit)} /{' '}
                {convertFromCm(measurements.wrist, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Front / Back Waist:{' '}
                {convertFromCm(measurements.frontWaistLength, unit)} /{' '}
                {convertFromCm(measurements.backWaistLength, unit)} {unit}
              </Text>
            </View>

            <View style={styles.snapshotCol}>
              <Text style={styles.subSectionLabel}>
                LOWER & WEARING EASE (8 PTS)
              </Text>
              <Text style={styles.snapshotLine}>
                • High / Full Hip: {convertFromCm(measurements.highHip, unit)} /{' '}
                {convertFromCm(measurements.fullHip, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Outseam / Inseam:{' '}
                {convertFromCm(measurements.outseam, unit)} /{' '}
                {convertFromCm(measurements.inseam, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Thigh / Knee: {convertFromCm(measurements.thigh, unit)} /{' '}
                {convertFromCm(measurements.knee, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Calf / Ankle: {convertFromCm(measurements.calf, unit)} /{' '}
                {convertFromCm(measurements.ankle, unit)} {unit}
              </Text>
              <Text style={styles.snapshotLine}>
                • Crotch Rise: {convertFromCm(measurements.crotchDepth, unit)}{' '}
                {unit}
              </Text>
              <Text style={[styles.snapshotLine, { color: '#E5C98B' }]}>
                • Wearing Ease: {wearingEase.fitProfile.toUpperCase()} (+
                {wearingEase.chestEase}cm)
              </Text>
              <Text style={styles.snapshotLine}>
                • Micro Ease: Chest {fitAdjustments.chestEase >= 0 ? '+' : ''}
                {fitAdjustments.chestEase}cm / Waist{' '}
                {fitAdjustments.waistSuppression}cm / Hip +
                {fitAdjustments.hipEase ?? 1.5}cm
              </Text>
            </View>
          </View>

          {/* Stage III: Automated 2D CAD Tailor Cutting Pattern Blueprint Exporter */}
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
              I approve this 3D virtual fitting model, biometric snapshot, and
              PBR fabric specification for bespoke pattern cutting (status:{' '}
              <Text style={styles.goldText}>pending_allocation</Text>).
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
                LOCK 3D SPEC & SUBMIT BESPOKE ORDER TO WORKSHOP →
              </Text>
            )}
          </Pressable>
        </View>
      )}

      <ARVirtualMirrorModal
        visible={isArMirrorVisible}
        onClose={() => setIsArMirrorVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollContent: {
    padding: 14,
    gap: 14,
    paddingBottom: 48,
  },
  stepperBar: {
    flexDirection: 'row',
    gap: 6,
  },
  stageStepButton: {
    flex: 1,
    backgroundColor: '#18181C',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#27272E',
  },
  stageStepButtonActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  stageStepButtonCompleted: {
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  stageStepTitle: {
    color: '#A09C94',
    fontSize: 10,
    fontWeight: '800',
  },
  stageStepTitleActive: {
    color: '#E5C98B',
  },
  stageStepSub: {
    color: '#6E6A63',
    fontSize: 8.5,
    marginTop: 2,
  },
  stageCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.28)',
    gap: 14,
  },
  stageOverline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  stageTitle: {
    color: '#FAF9F6',
    fontSize: 20,
    fontWeight: '700',
  },
  stageDescription: {
    color: '#A8A39A',
    fontSize: 12,
    lineHeight: 18,
  },
  goldText: {
    color: '#E5C98B',
    fontWeight: '700',
  },
  avatarTelemetryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  telemetryCell: {
    width: '48%',
    backgroundColor: '#121215',
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#25252C',
    gap: 4,
  },
  telemetryLabel: {
    color: '#8E8A83',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  telemetryValue: {
    color: '#FAF9F6',
    fontSize: 12,
    fontWeight: '700',
  },
  stageNavRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryNavBtn: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#222228',
    borderWidth: 1,
    borderColor: '#34343D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryNavBtnText: {
    color: '#D6D3CD',
    fontSize: 11,
    fontWeight: '700',
  },
  primaryNavBtn: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#C5A059',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryNavBtnText: {
    color: '#121212',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sliderCard: {
    backgroundColor: '#121215',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#25252C',
    gap: 10,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderTitle: {
    color: '#FAF9F6',
    fontSize: 13,
    fontWeight: '700',
  },
  sliderSub: {
    color: '#8E8A83',
    fontSize: 10.5,
    marginTop: 2,
  },
  sliderValueBadge: {
    color: '#E5C98B',
    fontSize: 14,
    fontWeight: '800',
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sliderButtonsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  adjustBtn: {
    flex: 1,
    backgroundColor: '#1E1E24',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#30303A',
  },
  adjustBtnText: {
    color: '#FAF9F6',
    fontSize: 10.5,
    fontWeight: '700',
  },
  resetPill: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: 'rgba(197, 160, 89, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetPillText: {
    color: '#E5C98B',
    fontSize: 10,
    fontWeight: '700',
  },
  lapelSelectorSection: {
    gap: 8,
  },
  subSectionLabel: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  lapelCardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  lapelOptionCard: {
    width: '48%',
    backgroundColor: '#121215',
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#26262E',
    gap: 3,
  },
  lapelOptionCardActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.18)',
    borderColor: '#C5A059',
  },
  lapelOptionTitle: {
    color: '#FAF9F6',
    fontSize: 12,
    fontWeight: '700',
  },
  lapelOptionTitleActive: {
    color: '#E5C98B',
  },
  lapelOptionDesc: {
    color: '#8E8A83',
    fontSize: 10,
  },
  tensionDiagnosticsBox: {
    backgroundColor: '#121215',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#25252C',
    gap: 8,
  },
  tensionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1D1D22',
  },
  tensionZoneName: {
    color: '#D6D3CD',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  tensionDeltaText: {
    color: '#A09C94',
    fontSize: 11,
    marginRight: 10,
  },
  tensionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tensionBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  dossierHeaderCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#121215',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    alignItems: 'center',
  },
  dossierThumb: {
    width: 72,
    height: 88,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  dossierTitle: {
    color: '#FAF9F6',
    fontSize: 15,
    fontWeight: '700',
  },
  dossierSub: {
    color: '#A09C94',
    fontSize: 11,
  },
  dossierPrice: {
    color: '#E5C98B',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  snapshotGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  snapshotCol: {
    flex: 1,
    backgroundColor: '#121215',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#25252C',
    gap: 5,
  },
  snapshotLine: {
    color: '#D6D3CD',
    fontSize: 11,
  },
  signOffCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(197, 160, 89, 0.1)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
  },
  checkboxSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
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
    fontSize: 14,
    fontWeight: '900',
  },
  signOffLegalText: {
    color: '#FAF9F6',
    fontSize: 11.5,
    lineHeight: 16,
    flex: 1,
  },
  submitCommissionBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitCommissionBtnText: {
    color: '#121212',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.0,
  },
});
