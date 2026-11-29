// ============================================================================
// ATELIER 3D — INTERACTIVE IN-APP PROFESSIONAL USER GUIDE & CONCIERGE MANUAL
// File: src/components/UserGuideModal.tsx
// Purpose:  Provides a rich, multi-tabbed interactive user manual accessible
//           from anywhere in the app via the top navigation bar ("? GUIDE").
//           Covers:
//             1. Quick Start & 3D Touch Controls
//             2. Entering Body Measurements & Live 3D Ring Feedback
//             3. Uploading Clothing Styles & 3D Garment Modelling
//             4. 8-Stage End-to-End Client & Admin Workshop Walkthrough
//             5. Savile Row Anatomical Measuring Tape Reference Chart
// ============================================================================

import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type GuideTabKey =
  | 'overview'
  | 'measurements'
  | 'style_upload'
  | 'workflow'
  | 'tape_chart';

interface UserGuideModalProps {
  visible: boolean;
  onClose: () => void;
  onJumpToStage?: (stage: 1 | 2 | 3 | 4 | 5) => void;
}

const GUIDE_TABS: { key: GuideTabKey; label: string }[] = [
  { key: 'overview', label: '1. 3D Controls' },
  { key: 'measurements', label: '2. Body Sizing' },
  { key: 'style_upload', label: '3. Style Upload' },
  { key: 'workflow', label: '4. 8-Stage Flow' },
  { key: 'tape_chart', label: '5. How to Measure' },
];

const ANATOMICAL_TAPE_GUIDE = [
  {
    part: 'Full Chest Circumference',
    range: '78 – 142 cm (30.7 – 55.9 in)',
    instruction:
      'Wrap the tape horizontally around the fullest part of your chest and shoulder blades with arms relaxed at your sides.',
    effect3d:
      'Expands upper torso ribcage volume, lapel stance width, and button placement.',
  },
  {
    part: 'Natural Waistline',
    range: '64 – 132 cm (25.2 – 52.0 in)',
    instruction:
      'Measure around the narrowest part of your midsection (above the hip bone) while breathing normally.',
    effect3d:
      'Sculpts the mid-torso hourglass taper and computes your Savile Row Chest-to-Waist Drop.',
  },
  {
    part: 'Seat & Full Hips',
    range: '78 – 140 cm (30.7 – 55.1 in)',
    instruction:
      'Wrap the tape horizontally around the widest prominence of your pelvis and seat with pockets empty.',
    effect3d:
      'Controls jacket skirt flare, vent opening geometry, and upper trouser seat volume.',
  },
  {
    part: 'Point-to-Point Shoulder Width',
    range: '38 – 58 cm (15.0 – 22.8 in)',
    instruction:
      'Measure from the outer tip of your left acromion bone across your upper back to the right acromion bone.',
    effect3d:
      'Positions the roped 3D shoulder crowns and determines upper yoke span.',
  },
  {
    part: 'Total Stature (Height)',
    range: '150 – 212 cm (59.1 – 83.5 in)',
    instruction:
      'Stand barefoot with your back flat against a wall and measure from floor to the crown of your head.',
    effect3d:
      'Scales vertical mannequin proportion and jacket hem-to-trouser ratio.',
  },
  {
    part: 'Crown-to-Cuff Sleeve Pitch',
    range: '54 – 74 cm (21.3 – 29.1 in)',
    instruction:
      'Measure from the top shoulder seam down over a slightly bent elbow to your prominent wrist bone.',
    effect3d:
      'Lengthens or shortens the 3D jacket sleeves and surgeon cuff drop.',
  },
  {
    part: 'Collar Band (Neck)',
    range: '34 – 50 cm (13.4 – 19.7 in)',
    instruction:
      'Measure around the base of your neck where a shirt collar rests, keeping one index finger underneath the tape.',
    effect3d:
      'Adjusts cervical cylinder diameter and Mandarin / lapel collar gorge fit.',
  },
  {
    part: 'Inside Trouser Leg (Inseam)',
    range: '68 – 96 cm (26.8 – 37.8 in)',
    instruction:
      'Measure from the crotch seam intersection straight down the inside leg to your ankle shoe break.',
    effect3d: 'Scales lower trouser cylinder length and stance height.',
  },
];

const EIGHT_STAGES_SUMMARY = [
  {
    num: '01',
    title: 'Biometric Measurements Input',
    role: 'CLIENT • 3D STUDIO',
    desc: 'Toggle CM or IN, tap any body zone pill (Chest, Waist, Hips, Shoulders, Height, Sleeve, Neck, Inseam), and drag the gold slider while watching the glowing green 3D measuring ring morph the avatar at 60 FPS.',
  },
  {
    num: '02',
    title: 'Custom Clothing Upload & AI Replication',
    role: 'CLIENT • 3D STUDIO',
    desc: 'Upload any garment photo from your gallery or camera. The engine extracts dominant fabric colors, contrast weave pattern, and silhouette, wrapping the replicated garment onto your 3D body measurements.',
  },
  {
    num: '03',
    title: '3D Avatar Generation & Layer Modes',
    role: 'CLIENT • 3D STUDIO',
    desc: 'Switch between "1. Styled Garment on Avatar", "2. Bare Body & Tape Rings", and "3. X-Ray Ease Clearance" to inspect how the garment drapes over your exact proportions.',
  },
  {
    num: '04',
    title: 'Micro-Fit Adjustments & Tension Heatmap',
    role: 'CLIENT • 3D STUDIO',
    desc: 'Fine-tune Chest Ease, Waist Suppression, Sleeve Taper, and Lapel Style. Turn on the Finite-Element Fit Tension Heatmap (Blue = Relaxed, Green = Balanced, Red = Tight) and Golden Wireframe Seam View.',
  },
  {
    num: '05',
    title: 'Digital Sign-Off & Order Submission',
    role: 'CLIENT • 3D STUDIO',
    desc: 'Review your locked 3D biometric snapshot and fabric dossier, check the digital approval box, and submit your commission (status: pending_allocation).',
  },
  {
    num: '06',
    title: 'Admin Workshop Tailor Allocation',
    role: 'ADMIN • WORKSHOP PORTAL',
    desc: 'Open the WORKSHOP ADMIN tab, inspect the incoming 3D spec snapshot, assign a specialist Master Tailor (Savile Row, Milano, Lagos, or Paris), and schedule an Expected Delivery Date.',
  },
  {
    num: '07',
    title: 'Real-Time Dispatch Alert & 5-Stage Tracker',
    role: 'CLIENT • ORDERS TAB',
    desc: 'Receive an instant Realtime Dispatch Banner and Expo Push Notification revealing your allocated Master Tailor, cutting station, and a 5-stage live production tracker.',
  },
  {
    num: '08',
    title: 'Paystack / Stripe Checkout & Official PDF Invoice',
    role: 'CLIENT • ORDERS TAB',
    desc: 'Settle your commission via the Paystack or Stripe checkout modal and download/share a print-ready A4 Official Paid Bespoke Tax Invoice & 3D Spec Sheet PDF.',
  },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  visible,
  onClose,
  onJumpToStage,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTabKey>('overview');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalContainer}>
          {/* Top Header */}
          <View style={styles.headerBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.overline}>
                ATELIER 3D • OFFICIAL CONCIERGE & USER MANUAL
              </Text>
              <Text style={styles.title}>
                Interactive Studio & 3D Fitting Guide
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕ CLOSE</Text>
            </Pressable>
          </View>

          {/* Guide Section Tabs */}
          <View style={styles.tabsStrip}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsScroll}
            >
              {GUIDE_TABS.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                  >
                    <Text
                      style={[
                        styles.tabPillText,
                        active && styles.tabPillTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Scrollable Tab Body */}
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
          >
            {/* TAB 1: 3D CONTROLS & VIEWPORT MODES */}
            {activeTab === 'overview' && (
              <View style={styles.sectionBlock}>
                <View style={styles.highlightBanner}>
                  <Text style={styles.highlightTitle}>
                    ✦ Real-Time 60 FPS Parametric 3D Fitting Engine
                  </Text>
                  <Text style={styles.highlightDesc}>
                    The 3D Mannequin at the top of the Studio is not a static
                    animation—its 1,976 anatomical vertices morph mathematically
                    in real time whenever you change a measurement, upload a
                    clothing style, or adjust garment ease.
                  </Text>
                </View>

                <Text style={styles.subHeading}>
                  3D VIEWPORT TOUCH & MOUSE GESTURES
                </Text>
                <View style={styles.cardsGrid}>
                  <View style={styles.infoCard}>
                    <Text style={styles.infoCardBadge}>360° ORBIT</Text>
                    <Text style={styles.infoCardTitle}>
                      Drag Left / Right / Up / Down
                    </Text>
                    <Text style={styles.infoCardDesc}>
                      Swipe across the 3D viewport with one finger (or mouse
                      drag) to inspect the garment from any angle.
                    </Text>
                  </View>

                  <View style={styles.infoCard}>
                    <Text style={styles.infoCardBadge}>PINCH ZOOM</Text>
                    <Text style={styles.infoCardTitle}>
                      Two-Finger Pinch or Camera Presets
                    </Text>
                    <Text style={styles.infoCardDesc}>
                      Pinch with two fingers to zoom in on fabric weaves, or tap
                      Front, 3/4 Studio, Profile, Back Cut, or Lapel & Collar.
                    </Text>
                  </View>
                </View>

                <Text style={styles.subHeading}>
                  3-MODE AVATAR LAYER SWITCHER (TOP OF 3D VIEWER)
                </Text>
                <View style={styles.stepListCard}>
                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>1</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        1. Styled Garment on Avatar
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Displays your uploaded/replicated bespoke clothing style
                        tailored directly over your personalized 3D body
                        measurements.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>2</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        2. Bare Body & Tape Rings
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Hides the garment layer so you can inspect your pure
                        anatomical body mannequin and the circumferential 3D
                        measuring tape rings.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>3</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        3. X-Ray Ease Clearance
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Renders the bespoke garment semi-transparent (58%
                        opacity) over your body so you can visually verify the
                        drape gap and breathing room around your chest and
                        waist.
                      </Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.subHeading}>
                  DIAGNOSTIC SHADERS (BOTTOM OF 3D VIEWER)
                </Text>
                <View style={styles.stepListCard}>
                  <Text style={styles.bulletTitle}>
                    • FIT TENSION HEATMAP (Blue / Green / Red)
                  </Text>
                  <Text style={styles.bulletDesc}>
                    Visualizes fabric strain across your body: Cobalt Blue =
                    Relaxed Drape, Emerald Green = Sculpted Savile Row Balance,
                    Crimson Red = High Tension / Pulling.
                  </Text>
                  <Text style={[styles.bulletTitle, { marginTop: 8 }]}>
                    • WIREFRAME SEAM VIEW (Champagne Gold Mesh)
                  </Text>
                  <Text style={styles.bulletDesc}>
                    Overlays the 3D structural tailor’s pattern grid and dart
                    suppression lines over the fabric.
                  </Text>
                </View>
              </View>
            )}

            {/* TAB 2: ENTERING BODY MEASUREMENTS & LIVE 3D PREVIEW */}
            {activeTab === 'measurements' && (
              <View style={styles.sectionBlock}>
                <View style={styles.highlightBanner}>
                  <Text style={styles.highlightTitle}>
                    ✦ How to Enter Body Measurements & Watch the 3D Avatar Morph
                  </Text>
                  <Text style={styles.highlightDesc}>
                    Designed so you never have to scroll away from the 3D
                    mannequin while entering your measurements.
                  </Text>
                </View>

                <View style={styles.stepListCard}>
                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>A</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        Choose Centimeters (CM) or Inches (IN)
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Tap the CM / IN toggle in Stage 01. Every slider, preset,
                        and 3D HUD readout converts immediately.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>B</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        Tap Any Body Zone Pill Below the 3D Viewer
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Tap Chest, Waist, Hips, Shoulders, Height, Sleeve, Neck,
                        or Inseam. A glowing green 3D measuring ring highlights
                        that exact zone on the 3D avatar above.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>C</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        Drag the Gold Slider, Tap − / +, or Type Directly
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Slide your finger along the gold track (or tap −2, −, +,
                        +2) and watch the 3D body and garment reshape in real
                        time. You can also tap &quot;SHOW ALL 8 MEASUREMENTS
                        LIST&quot; or pick a Savile Row size preset (EU 46 to EU
                        54).
                      </Text>
                    </View>
                  </View>
                </View>

                {onJumpToStage && (
                  <Pressable
                    onPress={() => {
                      onJumpToStage(1);
                      onClose();
                    }}
                    style={styles.actionCtaBtn}
                  >
                    <Text style={styles.actionCtaBtnText}>
                      GO TO STAGE 01: BODY MEASUREMENTS & 3D PREVIEW →
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* TAB 3: UPLOADING A CLOTHING STYLE & 3D MODELLING */}
            {activeTab === 'style_upload' && (
              <View style={styles.sectionBlock}>
                <View style={styles.highlightBanner}>
                  <Text style={styles.highlightTitle}>
                    ✦ How Uploaded Clothing Photos Are Modelled on Your 3D Body
                  </Text>
                  <Text style={styles.highlightDesc}>
                    Upload any photo of a clothing style you love—the app
                    extracts its color palette, texture weave, and silhouette
                    and tailors it directly onto your 3D measurements.
                  </Text>
                </View>

                <View style={styles.stepListCard}>
                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>1</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        Upload Photo from Gallery or Camera
                      </Text>
                      <Text style={styles.bulletDesc}>
                        In Stage 02 (AI Style), tap &quot;Upload Clothing
                        Photo&quot; or &quot;Snap with Camera&quot;. You can
                        also tap any of the 5 Savile Row archival reference
                        photos for instant testing.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>2</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        Automatic Color, Weave & PBR Texture Extraction
                      </Text>
                      <Text style={styles.bulletDesc}>
                        The engine analyzes the garment pixels to extract its
                        dominant fabric color, secondary shadow tone, and weave
                        frequency (Pinstripe, Herringbone, Houndstooth, Twill,
                        or Barathea), and wraps it onto your 3D mannequin.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bulletRow}>
                    <Text style={styles.bulletNum}>3</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>
                        Refine 3D Silhouette, Weave & Direct Photo Projection
                      </Text>
                      <Text style={styles.bulletDesc}>
                        Use the interactive customizer pills to switch the 3D
                        cut between Double-Breasted Suit, Single-Breasted
                        Blazer, Evening Tuxedo, Sovereign Overcoat, or Mandarin
                        Tunic—or toggle &quot;PHOTO TEXTURE: ON&quot; in the 3D
                        header to project your photo directly onto the 3D mesh.
                      </Text>
                    </View>
                  </View>
                </View>

                {onJumpToStage && (
                  <Pressable
                    onPress={() => {
                      onJumpToStage(2);
                      onClose();
                    }}
                    style={styles.actionCtaBtn}
                  >
                    <Text style={styles.actionCtaBtnText}>
                      GO TO STAGE 02: UPLOAD CLOTHING STYLE →
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* TAB 4: FULL 8-STAGE END-TO-END WORKFLOW */}
            {activeTab === 'workflow' && (
              <View style={styles.sectionBlock}>
                <Text style={styles.subHeading}>
                  COMPLETE 8-STAGE CLIENT & WORKSHOP LIFECYCLE
                </Text>
                {EIGHT_STAGES_SUMMARY.map((st) => (
                  <View key={st.num} style={styles.stageRowCard}>
                    <View style={styles.stageBadgeBox}>
                      <Text style={styles.stageBadgeNum}>{st.num}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.stageRoleTag}>{st.role}</Text>
                      <Text style={styles.stageRowTitle}>{st.title}</Text>
                      <Text style={styles.stageRowDesc}>{st.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* TAB 5: ANATOMICAL MEASURING TAPE REFERENCE CHART */}
            {activeTab === 'tape_chart' && (
              <View style={styles.sectionBlock}>
                <Text style={styles.subHeading}>
                  SAVILE ROW ANATOMICAL MEASURING TAPE GUIDE
                </Text>
                {ANATOMICAL_TAPE_GUIDE.map((item) => (
                  <View key={item.part} style={styles.tapeCard}>
                    <View style={styles.tapeCardHeader}>
                      <Text style={styles.tapePartTitle}>{item.part}</Text>
                      <Text style={styles.tapeRangePill}>{item.range}</Text>
                    </View>
                    <Text style={styles.tapeInstruction}>
                      <Text style={styles.goldLabel}>How to Measure: </Text>
                      {item.instruction}
                    </Text>
                    <Text style={styles.tapeEffect}>
                      <Text style={styles.greenLabel}>3D Model Effect: </Text>
                      {item.effect3d}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    padding: 14,
  },
  modalContainer: {
    backgroundColor: '#151519',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#C5A059',
    maxHeight: '90%',
    overflow: 'hidden',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#101013',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 160, 89, 0.28)',
    gap: 10,
  },
  overline: {
    color: '#C5A059',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  title: {
    color: '#FAF9F6',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: '#23232A',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.4)',
  },
  closeBtnText: {
    color: '#E5C98B',
    fontSize: 10.5,
    fontWeight: '800',
  },
  tabsStrip: {
    backgroundColor: '#131317',
    borderBottomWidth: 1,
    borderBottomColor: '#26262E',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  tabsScroll: {
    gap: 7,
  },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#1D1D23',
    borderWidth: 1,
    borderColor: '#2C2C35',
  },
  tabPillActive: {
    backgroundColor: '#C5A059',
    borderColor: '#E5C98B',
  },
  tabPillText: {
    color: '#A09C94',
    fontSize: 11,
    fontWeight: '700',
  },
  tabPillTextActive: {
    color: '#121212',
    fontWeight: '900',
  },
  bodyScroll: {
    paddingHorizontal: 15,
  },
  bodyContent: {
    paddingVertical: 15,
    gap: 14,
  },
  sectionBlock: {
    gap: 12,
  },
  highlightBanner: {
    backgroundColor: 'rgba(197, 160, 89, 0.12)',
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.38)',
    gap: 4,
  },
  highlightTitle: {
    color: '#E5C98B',
    fontSize: 13.5,
    fontWeight: '800',
  },
  highlightDesc: {
    color: '#D6D3CD',
    fontSize: 11.5,
    lineHeight: 17,
  },
  subHeading: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginTop: 4,
  },
  cardsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  infoCard: {
    flex: 1,
    backgroundColor: '#111114',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#25252D',
    gap: 4,
  },
  infoCardBadge: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  infoCardTitle: {
    color: '#FAF9F6',
    fontSize: 12.5,
    fontWeight: '700',
  },
  infoCardDesc: {
    color: '#9E9A91',
    fontSize: 11,
    lineHeight: 15.5,
  },
  stepListCard: {
    backgroundColor: '#111114',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#25252D',
    gap: 12,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 11,
    alignItems: 'flex-start',
  },
  bulletNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#C5A059',
    color: '#121212',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 24,
  },
  bulletTitle: {
    color: '#FAF9F6',
    fontSize: 13,
    fontWeight: '700',
  },
  bulletDesc: {
    color: '#A09C94',
    fontSize: 11.5,
    lineHeight: 16.5,
    marginTop: 2,
  },
  actionCtaBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  actionCtaBtnText: {
    color: '#121212',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  stageRowCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#111114',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#25252D',
    alignItems: 'flex-start',
  },
  stageBadgeBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(197, 160, 89, 0.2)',
    borderWidth: 1,
    borderColor: '#C5A059',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageBadgeNum: {
    color: '#E5C98B',
    fontSize: 12,
    fontWeight: '900',
  },
  stageRoleTag: {
    color: '#C5A059',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  stageRowTitle: {
    color: '#FAF9F6',
    fontSize: 13.5,
    fontWeight: '800',
  },
  stageRowDesc: {
    color: '#A09C94',
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  tapeCard: {
    backgroundColor: '#111114',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#25252D',
    gap: 5,
  },
  tapeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  tapePartTitle: {
    color: '#FAF9F6',
    fontSize: 13,
    fontWeight: '800',
  },
  tapeRangePill: {
    color: '#E5C98B',
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: 'rgba(197, 160, 89, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tapeInstruction: {
    color: '#C7C3BC',
    fontSize: 11.5,
    lineHeight: 16,
  },
  tapeEffect: {
    color: '#A09C94',
    fontSize: 11,
    lineHeight: 15.5,
  },
  goldLabel: {
    color: '#E5C98B',
    fontWeight: '700',
  },
  greenLabel: {
    color: '#4ADE80',
    fontWeight: '700',
  },
});
