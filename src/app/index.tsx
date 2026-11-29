// ============================================================================
// ATELIER 3D — NIGERIAN HAUTE COUTURE & SAVILE ROW DARK-LUXURY LANDING PAGE
// File: src/app/index.tsx
// Design Aesthetic:
//   - Deep Obsidian Charcoal (#0B0C0E), Midnight Indigo Adire (#111B2E),
//     Imperial Emerald Damask (#142E27), and Brushed Champagne Gold (#C5A059)
//   - Procedural geometric Nigerian textile art:
//       • Woven Aso-Oke warp & weft metallic gold border bands
//       • Traditional Adire Eleko diamond/chevron geometric lattice motifs
//       • Royal Agbada & Senator grand chest-plate embroidery crest
//   - One-tap launch into the 3D Virtual Fitting Studio with pre-configured
//     Nigerian & Savile Row Bespoke Heritage Silhouettes (Grand Royal Agbada,
//     Victoria Island Senator Tunic, Aso-Oke Sovereign Blazer, Savile DB Suit).
// ============================================================================

import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AIStyleMetadata } from '@/lib/supabase';
import { useAtelierStore } from '@/store/useAtelierStore';

interface NigerianHeritageCollectionItem {
  id: string;
  tag: string;
  title: string;
  origin: string;
  subtitle: string;
  priceUsd: number;
  imageUrl: string;
  primaryHex: string;
  secondaryHex: string;
  accentGoldHex: string;
  metadata: AIStyleMetadata;
}

const NIGERIAN_ROYAL_COLLECTION: NigerianHeritageCollectionItem[] = [
  {
    id: 'ng-royal-agbada',
    tag: 'ROYAL ASO-OKE & DAMASK • GRAND 3-PIECE',
    title: 'Eko Sovereign Grand Agbada & Sokoto',
    origin: 'Victoria Island, Lagos • Hand-Loomed Aso-Oke & Gold Tambour Embroidery',
    subtitle:
      'Sculpted flowing Agbada over-robe with geometric bullion chest plate over tailored Buba & Sokoto trousers.',
    priceUsd: 2450,
    imageUrl:
      'https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=900&q=80',
    primaryHex: '#122621',
    secondaryHex: '#1F3F36',
    accentGoldHex: '#D4AF37',
    metadata: {
      garmentName: 'Eko Sovereign Grand Agbada & Sokoto (Lagos Edition)',
      silhouette: 'overcoat',
      dominantColorHex: '#122621',
      secondaryColorHex: '#1F3F36',
      liningColorHex: '#D4AF37',
      weavePattern: 'houndstooth',
      fabricComposition: '100% Hand-Loomed Nigerian Aso-Oke & Austrian Silk Damask',
      fabricWeightGsm: 360,
      drapeStiffness: 0.78,
      surfaceRoughness: 0.48,
      metalness: 0.24,
      lapelStyle: 'mandarin_collar',
      buttonConfiguration: '4_button_mandarin',
      ventStyle: 'double_side_vents',
      confidenceScore: 0.99,
      tailoringNotes: [
        'Hand-embroidered Nigerian royal geometric Agbada chest & dorsal medallion in metallic gold thread',
        'Structured shoulder drape wings proportioned to 21-point acromion & bicep biometrics',
        'Precision-tapered Sokoto ankle break with concealed waist draw-stay',
        'Breathable champagne Bemberg silk under-tunic lining for tropical comfort',
      ],
      estimatedBasePriceUsd: 2450,
      pbrRepeatScale: { u: 6, v: 6 },
    },
  },
  {
    id: 'ng-senator-kaftan',
    tag: 'BESPOKE SENATOR SUIT • ZANNA BUKAR CUT',
    title: 'Ikoyi Imperial Senator Mandarin Tunic',
    origin: 'Ikoyi & Abuja Guild • Super 160s Merino & Adire Silk Piping',
    subtitle:
      'Architectural standing Mandarin collar with concealed onyx-gold studs and Adire geometric pocket welts.',
    priceUsd: 1650,
    imageUrl:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80',
    primaryHex: '#131A29',
    secondaryHex: '#212D47',
    accentGoldHex: '#C5A059',
    metadata: {
      garmentName: 'Ikoyi Imperial Senator Mandarin Tunic',
      silhouette: 'mandarin_tunic',
      dominantColorHex: '#131A29',
      secondaryColorHex: '#212D47',
      liningColorHex: '#C5A059',
      weavePattern: 'herringbone',
      fabricComposition: '85% Super 160s Worsted Wool, 15% Abeokuta Adire Silk Trim',
      fabricWeightGsm: 275,
      drapeStiffness: 0.66,
      surfaceRoughness: 0.52,
      metalness: 0.18,
      lapelStyle: 'mandarin_collar',
      buttonConfiguration: '4_button_mandarin',
      ventStyle: 'double_side_vents',
      confidenceScore: 0.98,
      tailoringNotes: [
        '4.2cm anatomical Nigerian Senator standing collar with gold geometric embroidery placket',
        'Sculpted waist suppression darting calibrated to 21-point torso balance',
        'French-cuff surgeon wrists with crested Nigerian brass cufflink eyelets',
        'Matched slim-tailored trousers with high-hip waistband grip',
      ],
      estimatedBasePriceUsd: 1650,
      pbrRepeatScale: { u: 7, v: 7 },
    },
  },
  {
    id: 'ng-adire-tuxedo',
    tag: 'AFRO-SAVILE BLACK TIE • ADIRE JACQUARD',
    title: 'Lagos-Mayfair Indigo Adire Evening Tuxedo',
    origin: 'Lagos × Savile Row • Midnight Indigo Jacquard & Satin Shawl',
    subtitle:
      'Fuses British floating horsehair canvas structure with indigenous Yoruba Adire indigo geometric jacquard weave.',
    priceUsd: 2650,
    imageUrl:
      'https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=900&q=80',
    primaryHex: '#101524',
    secondaryHex: '#1D2742',
    accentGoldHex: '#C5A059',
    metadata: {
      garmentName: 'Lagos-Mayfair Indigo Adire Evening Tuxedo',
      silhouette: 'tuxedo',
      dominantColorHex: '#101524',
      secondaryColorHex: '#1D2742',
      liningColorHex: '#C5A059',
      weavePattern: 'barathea',
      fabricComposition: '80% Barathea Merino Wool, 20% Woven Indigo Adire Mulberry Silk',
      fabricWeightGsm: 295,
      drapeStiffness: 0.75,
      surfaceRoughness: 0.4,
      metalness: 0.22,
      lapelStyle: 'shawl_collar',
      buttonConfiguration: '1x1_tuxedo',
      ventStyle: 'ventless',
      confidenceScore: 0.99,
      tailoringNotes: [
        'Continuous satin shawl lapel with woven Aso-Oke gold inner collar melton',
        'Hand-dyed Adire Eleko geometric jacquard interior Bemberg lining',
        'Braided silk trouser side-seam galloon trim',
        'Full floating horsehair chest canvas for razor-clean evening drape',
      ],
      estimatedBasePriceUsd: 2650,
      pbrRepeatScale: { u: 8, v: 8 },
    },
  },
  {
    id: 'ng-aso-oke-db',
    tag: 'SAVILE ROW × VICTORIA ISLAND • 6x2 PEAK',
    title: 'Oba Bronze Chalk-Stripe Double-Breasted',
    origin: 'Victoria Island Bespoke Guild • Super 170s & Bronze Pinstripe',
    subtitle:
      'Commanding 6x2 double-breasted peak lapel suit with Benin-bronze chalk stripe and roped shoulder crowns.',
    priceUsd: 2250,
    imageUrl:
      'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=900&q=80',
    primaryHex: '#1C1815',
    secondaryHex: '#2E2722',
    accentGoldHex: '#C5A059',
    metadata: {
      garmentName: 'Oba Bronze Chalk-Stripe Double-Breasted Suit',
      silhouette: 'double_breasted_suit',
      dominantColorHex: '#1C1815',
      secondaryColorHex: '#2E2722',
      liningColorHex: '#C5A059',
      weavePattern: 'pinstripe',
      fabricComposition: '100% Super 170s Merino with Metallic Bronze Warp Stripe',
      fabricWeightGsm: 290,
      drapeStiffness: 0.74,
      surfaceRoughness: 0.62,
      metalness: 0.16,
      lapelStyle: 'peak_lapel',
      buttonConfiguration: '6x2_double',
      ventStyle: 'double_side_vents',
      confidenceScore: 0.98,
      tailoringNotes: [
        '10.5cm sweeping peak lapels with hand-rolled Milanese gold buttonhole',
        '6x2 crested Benin-brass front closure buttons',
        'Sculpted high-armhole scye for unrestricted movement',
        'Double side vents calibrated to 21-point high-hip and full-hip arc',
      ],
      estimatedBasePriceUsd: 2250,
      pbrRepeatScale: { u: 6, v: 6 },
    },
  },
];

/**
 * Procedural Nigerian Aso-Oke & Adire Geometric Loom Band Component
 * Renders an authentic dark-gold woven geometric textile border using native views.
 */
function NigerianAsoOkePatternBand() {
  const tiles = Array.from({ length: 18 }, (_, i) => i);
  return (
    <View style={styles.asoOkeContainer}>
      <View style={styles.asoOkeGoldThreadLine} />
      <View style={styles.asoOkePatternRow}>
        {tiles.map((idx) => (
          <View key={idx} style={styles.asoOkeTile}>
            <View
              style={[
                styles.asoOkeDiamondOuter,
                idx % 2 === 0
                  ? { borderColor: '#C5A059' }
                  : { borderColor: '#2E6F5E' },
              ]}
            >
              <View
                style={[
                  styles.asoOkeDiamondInner,
                  idx % 2 === 0
                    ? { backgroundColor: '#C5A059' }
                    : { backgroundColor: '#D4AF37' },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
      <View style={styles.asoOkeGoldThreadLine} />
    </View>
  );
}

/**
 * Procedural Royal Agbada Bullion Embroidery Medallion Crest
 * Represents the iconic triangular & concentric diamond chest embroidery on
 * Nigerian Grand Agbada and Senator tunics.
 */
function AgbadaEmbroideryCrest() {
  return (
    <View style={styles.agbadaCrestWrapper} pointerEvents="none">
      <View style={styles.agbadaOuterDiamond}>
        <View style={styles.agbadaMidDiamond}>
          <View style={styles.agbadaInnerCore}>
            <Text style={styles.agbadaCrestSymbol}>❖</Text>
          </View>
        </View>
      </View>
      <View style={styles.agbadaPlacketLine} />
    </View>
  );
}

export default function WelcomeLandingScreen() {
  const router = useRouter();
  const setActiveStage = useAtelierStore((s) => s.setActiveStage);
  const setReferenceImageUri = useAtelierStore((s) => s.setReferenceImageUri);
  const setReplicatedStylePayload = useAtelierStore(
    (s) => s.setReplicatedStylePayload
  );
  const switchActiveRole = useAtelierStore((s) => s.switchActiveRole);

  const [selectedLookId, setSelectedLookId] = useState<string>(
    NIGERIAN_ROYAL_COLLECTION[0].id
  );

  const handleLaunchStudioWithLook = (
    item: NigerianHeritageCollectionItem,
    targetStage: 1 | 2 | 3 | 4 = 1
  ) => {
    setSelectedLookId(item.id);
    setReferenceImageUri(item.imageUrl);
    setReplicatedStylePayload({
      replicatedTextureUrl: item.imageUrl,
      aiStyleMetadata: item.metadata,
    });
    setActiveStage(targetStage);
    router.push('/(client)/studio');
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Woven Nigerian Aso-Oke Metallic Gold Border Band */}
      <NigerianAsoOkePatternBand />

      {/* Hero Editorial Card with Nigerian Adire & Agbada Embroidery Motif */}
      <View style={styles.heroCard}>
        {/* Background Geometric Adire & Agbada Bullion Medallion */}
        <AgbadaEmbroideryCrest />

        <View style={styles.locationCrestPill}>
          <View style={styles.emeraldPulseDot} />
          <Text style={styles.locationCrestText}>
            LAGOS • ABUJA • SAVILE ROW • MILANO
          </Text>
        </View>

        <Text style={styles.heroOverline}>
          NIGERIAN HAUTE COUTURE × 3D PARAMETRIC BESPOKE ATELIER
        </Text>

        <Text style={styles.heroTitle}>
          Where Royal{' '}
          <Text style={styles.goldAccentText}>Aso-Oke & Agbada</Text> Craft
          Meets 60fps 3D Virtual Fitting.
        </Text>

        <Text style={styles.heroDescription}>
          Enter your 21-point anatomical measurements or launch our 2-photo AI
          body scanner. Upload any Nigerian Senator, Grand Agbada, Adire
          Jacquard, or Savile Row silhouette and watch it drape over your exact
          3D body avatar in real time.
        </Text>

        {/* Primary Action Buttons */}
        <View style={styles.heroCtaColumn}>
          <Pressable
            onPress={() => {
              setActiveStage(1);
              router.push('/(client)/studio');
            }}
            style={styles.primaryGoldCta}
          >
            <Text style={styles.primaryGoldCtaText}>
              ENTER 3D VIRTUAL FITTING STUDIO (21-PT BIOMETRICS) →
            </Text>
          </Pressable>

          <View style={styles.secondaryCtaRow}>
            <Pressable
              onPress={() => {
                setActiveStage(2);
                router.push('/(client)/studio');
              }}
              style={styles.secondaryEmeraldCta}
            >
              <Text style={styles.secondaryEmeraldCtaText}>
                ✦ UPLOAD CUSTOM STYLE PHOTO
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                switchActiveRole('admin');
                router.push('/(admin)/workshop');
              }}
              style={styles.secondaryOutlineCta}
            >
              <Text style={styles.secondaryOutlineCtaText}>
                ✂ MASTER TAILOR DESK
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4 Key Architectural Pillars Strip */}
        <View style={styles.metricsStrip}>
          <View style={styles.metricItem}>
            <Text style={styles.metricValue}>21-PT</Text>
            <Text style={styles.metricLabel}>ANATOMICAL RIG</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={styles.metricValue}>60 FPS</Text>
            <Text style={styles.metricLabel}>3D CLOTH DRAPE</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={styles.metricValue}>AI PBR</Text>
            <Text style={styles.metricLabel}>ASO-OKE & WEAVE</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricItem}>
            <Text style={styles.metricValue}>2D CAD</Text>
            <Text style={styles.metricLabel}>PLOTTER EXPORT</Text>
          </View>
        </View>
      </View>

      {/* Woven Divider Band */}
      <NigerianAsoOkePatternBand />

      {/* Section 2: Curated Nigerian Royal & Afro-Savile Bespoke Collection */}
      <View style={styles.collectionSection}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionOverline}>
              VICTORIA ISLAND & SAVILE ROW ARCHIVAL LOOKBOOK
            </Text>
            <Text style={styles.sectionTitle}>
              Model a Nigerian Heritage Silhouette on Your 3D Body
            </Text>
            <Text style={styles.sectionSubtitle}>
              Tap any garment below to wrap its Aso-Oke, Damask, or Adire PBR
              texture and tailored geometry onto your 3D mannequin:
            </Text>
          </View>
        </View>

        <View style={styles.collectionGrid}>
          {NIGERIAN_ROYAL_COLLECTION.map((item) => {
            const isSelected = selectedLookId === item.id;
            return (
              <View
                key={item.id}
                style={[
                  styles.lookCard,
                  isSelected && styles.lookCardSelected,
                ]}
              >
                {/* Top Textile Pattern Header Bar on Card */}
                <View
                  style={[
                    styles.lookCardPatternHeader,
                    { backgroundColor: item.primaryHex },
                  ]}
                >
                  <View style={styles.lookCardSwatches}>
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: item.primaryHex },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: item.secondaryHex },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: item.accentGoldHex },
                      ]}
                    />
                  </View>
                  <Text style={styles.lookTagText}>{item.tag}</Text>
                </View>

                <View style={styles.lookCardBody}>
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.lookImage}
                  />

                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.lookTitle}>{item.title}</Text>
                    <Text style={styles.lookOrigin}>{item.origin}</Text>
                    <Text numberOfLines={2} style={styles.lookDesc}>
                      {item.subtitle}
                    </Text>

                    <View style={styles.lookPriceRow}>
                      <Text style={styles.lookPrice}>
                        ${item.priceUsd.toLocaleString()} USD
                      </Text>
                      <Text style={styles.lookGsmBadge}>
                        {item.metadata.fabricWeightGsm} GSM •{' '}
                        {item.metadata.weavePattern.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.lookCardActions}>
                  <Pressable
                    onPress={() => handleLaunchStudioWithLook(item, 1)}
                    style={styles.lookActionSecondary}
                  >
                    <Text style={styles.lookActionSecondaryText}>
                      1. SIZE MY 21-PT BODY
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleLaunchStudioWithLook(item, 4)}
                    style={styles.lookActionPrimary}
                  >
                    <Text style={styles.lookActionPrimaryText}>
                      DRAPE ON 3D AVATAR NOW →
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Section 3: How the 8-Stage Nigerian & Savile Row Bespoke Studio Works */}
      <View style={styles.craftsmanshipCard}>
        <Text style={styles.sectionOverline}>
          END-TO-END DIGITAL BESPOKE CRAFTSMANSHIP
        </Text>
        <Text style={styles.sectionTitle}>
          From 21-Point Biometrics to Master Tailor Dispatch
        </Text>

        <View style={styles.stepsGrid}>
          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>01 • MEASURE</Text>
            <Text style={styles.stepBoxTitle}>
              21-Point Biometrics & AI Scan
            </Text>
            <Text style={styles.stepBoxDesc}>
              Input Upper, Lower & Vertical torso balance in CM/IN with pure
              Wearing Ease (Slim, Tailored, Relaxed).
            </Text>
          </View>

          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>02 • REPLICATE</Text>
            <Text style={styles.stepBoxTitle}>
              Aso-Oke, Senator & Suit AI Sync
            </Text>
            <Text style={styles.stepBoxDesc}>
              Upload any outfit photo; our AI extracts fabric palette, weave
              grain, and collar architecture.
            </Text>
          </View>

          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>03 • 3D FIT & CAD</Text>
            <Text style={styles.stepBoxTitle}>
              60fps Heatmap & 2D CAD Blueprint
            </Text>
            <Text style={styles.stepBoxDesc}>
              Inspect strain heatmaps, golden seam wireframes, and export a
              graded 2D cutting pattern.
            </Text>
          </View>

          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>04 • COMMISSION</Text>
            <Text style={styles.stepBoxTitle}>
              Lagos & Savile Row Guild Dispatch
            </Text>
            <Text style={styles.stepBoxDesc}>
              Track Chief Adewale Okonkwo or Lord Julian Vance live with
              Paystack/Stripe escrow & PDF tax invoices.
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            setActiveStage(1);
            router.push('/(client)/studio');
          }}
          style={styles.bottomLaunchBtn}
        >
          <Text style={styles.bottomLaunchBtnText}>
            BEGIN YOUR BESPOKE 3D FITTING SESSION →
          </Text>
        </Pressable>
      </View>

      {/* Bottom Woven Nigerian Aso-Oke Border */}
      <NigerianAsoOkePatternBand />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B0C0E',
  },
  scrollContent: {
    padding: 14,
    gap: 16,
    paddingBottom: 48,
  },
  asoOkeContainer: {
    backgroundColor: '#12151B',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
  },
  asoOkeGoldThreadLine: {
    height: 2,
    backgroundColor: '#C5A059',
    opacity: 0.75,
  },
  asoOkePatternRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    backgroundColor: '#0F1715',
  },
  asoOkeTile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  asoOkeDiamondOuter: {
    width: 12,
    height: 12,
    borderWidth: 1.5,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  asoOkeDiamondInner: {
    width: 4,
    height: 4,
  },
  heroCard: {
    backgroundColor: '#12161F',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#C5A059',
    position: 'relative',
    overflow: 'hidden',
    gap: 14,
  },
  agbadaCrestWrapper: {
    position: 'absolute',
    top: -18,
    right: -18,
    alignItems: 'center',
    opacity: 0.16,
  },
  agbadaOuterDiamond: {
    width: 170,
    height: 170,
    borderWidth: 2,
    borderColor: '#D4AF37',
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  agbadaMidDiamond: {
    width: 122,
    height: 122,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#4ADE80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  agbadaInnerCore: {
    width: 74,
    height: 74,
    borderWidth: 2,
    borderColor: '#C5A059',
    backgroundColor: 'rgba(197, 160, 89, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  agbadaCrestSymbol: {
    color: '#D4AF37',
    fontSize: 28,
    transform: [{ rotate: '-45deg' }],
  },
  agbadaPlacketLine: {
    width: 3,
    height: 95,
    backgroundColor: '#D4AF37',
    marginTop: -12,
  },
  locationCrestPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(20, 46, 39, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  emeraldPulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  locationCrestText: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroOverline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: '#FAF9F6',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 33,
  },
  goldAccentText: {
    color: '#E5C98B',
  },
  heroDescription: {
    color: '#B8C0CC',
    fontSize: 13,
    lineHeight: 20,
  },
  heroCtaColumn: {
    gap: 10,
    marginTop: 4,
  },
  primaryGoldCta: {
    backgroundColor: '#C5A059',
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryGoldCtaText: {
    color: '#0B0C0E',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  secondaryCtaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryEmeraldCta: {
    flex: 1,
    backgroundColor: '#142E27',
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  secondaryEmeraldCtaText: {
    color: '#4ADE80',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  secondaryOutlineCta: {
    flex: 1,
    backgroundColor: '#191D26',
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.5)',
  },
  secondaryOutlineCtaText: {
    color: '#E5C98B',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  metricsStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 12, 14, 0.72)',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.28)',
    marginTop: 4,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricValue: {
    color: '#E5C98B',
    fontSize: 13.5,
    fontWeight: '900',
  },
  metricLabel: {
    color: '#8E96A4',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(197, 160, 89, 0.25)',
  },
  collectionSection: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sectionOverline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  sectionTitle: {
    color: '#FAF9F6',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  sectionSubtitle: {
    color: '#9BA1AB',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  collectionGrid: {
    gap: 12,
  },
  lookCard: {
    backgroundColor: '#13161D',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#272C3A',
  },
  lookCardSelected: {
    borderColor: '#C5A059',
    borderWidth: 1.5,
  },
  lookCardPatternHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 160, 89, 0.3)',
  },
  lookCardSwatches: {
    flexDirection: 'row',
    gap: 5,
  },
  swatchDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  lookTagText: {
    color: '#E5C98B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  lookCardBody: {
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    alignItems: 'center',
  },
  lookImage: {
    width: 82,
    height: 102,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  lookTitle: {
    color: '#FAF9F6',
    fontSize: 15,
    fontWeight: '800',
  },
  lookOrigin: {
    color: '#4ADE80',
    fontSize: 10.5,
    fontWeight: '700',
  },
  lookDesc: {
    color: '#A0A7B4',
    fontSize: 11,
    lineHeight: 15.5,
  },
  lookPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  lookPrice: {
    color: '#E5C98B',
    fontSize: 14,
    fontWeight: '900',
  },
  lookGsmBadge: {
    color: '#8E96A4',
    fontSize: 9.5,
    fontWeight: '700',
  },
  lookCardActions: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  lookActionSecondary: {
    flex: 1,
    backgroundColor: '#1B1F2A',
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#31384A',
  },
  lookActionSecondaryText: {
    color: '#D6D3CD',
    fontSize: 10,
    fontWeight: '800',
  },
  lookActionPrimary: {
    flex: 1.3,
    backgroundColor: '#C5A059',
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  lookActionPrimaryText: {
    color: '#0B0C0E',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  craftsmanshipCard: {
    backgroundColor: '#12161F',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    gap: 12,
  },
  stepsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stepBox: {
    width: '48%',
    backgroundColor: '#0E1117',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#232938',
    gap: 4,
  },
  stepNum: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  stepBoxTitle: {
    color: '#FAF9F6',
    fontSize: 12.5,
    fontWeight: '800',
  },
  stepBoxDesc: {
    color: '#959CA8',
    fontSize: 10.5,
    lineHeight: 15,
  },
  bottomLaunchBtn: {
    backgroundColor: '#142E27',
    borderWidth: 1.5,
    borderColor: '#C5A059',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 2,
  },
  bottomLaunchBtnText: {
    color: '#E5C98B',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
});
