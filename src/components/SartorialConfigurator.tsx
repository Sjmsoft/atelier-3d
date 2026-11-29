// ============================================================================
// ATELIER 3D — STAGE V: DEEP SARTORIAL CONFIGURATOR (MONOGRAMS, LINING & TRIM)
// File: src/components/SartorialConfigurator.tsx
// Features:
//   - Custom Embroidered Interior Monogram Initials, Typography & Thread Color
//   - Bemberg Cupro Interior Jacquard Lining Palette + "OPEN 3D JACKET LINING"
//     live 3D inspection toggle
//   - Bespoke Button Hardware (Polished Savile Brass, Dark Water-Buffalo Horn,
//     Australian Mother-of-Pearl, Formal Grosgrain Silk-Covered)
//   - Shoulder Crown Architecture (Savile Roped Crown, Neapolitan Spalla
//     Camicia, Structured Pagoda)
// ============================================================================

import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ButtonHardwareStyle,
  ShoulderStructureStyle,
} from '@/lib/supabase';
import { useAtelierStore } from '@/store/useAtelierStore';

const LINING_SWATCHES = [
  { name: 'Royal Burgundy Paisley', hex: '#5E1928' },
  { name: 'Champagne Gold Cupro', hex: '#C5A059' },
  { name: 'Imperial Emerald Silk', hex: '#143D33' },
  { name: 'Midnight Sapphire Jacquard', hex: '#16284C' },
  { name: 'Sovereign Onyx Satin', hex: '#1A1A1E' },
];

const BUTTON_HARDWARE_OPTIONS: {
  key: ButtonHardwareStyle;
  label: string;
  sub: string;
  previewColor: string;
}[] = [
  {
    key: 'polished_brass',
    label: 'Savile Crested Brass',
    sub: '24k Gilt Relief Shank',
    previewColor: '#D4AF37',
  },
  {
    key: 'savile_dark_horn',
    label: 'Dark Buffalo Horn',
    sub: 'Organic Marbled Grain',
    previewColor: '#2E231C',
  },
  {
    key: 'mother_of_pearl',
    label: 'Mother-of-Pearl',
    sub: 'Iridescent White Shell',
    previewColor: '#EAE6DF',
  },
  {
    key: 'silk_covered_formal',
    label: 'Grosgrain Silk-Faced',
    sub: 'Black Tie Evening Stud',
    previewColor: '#14151A',
  },
];

const SHOULDER_STRUCTURES: {
  key: ShoulderStructureStyle;
  label: string;
  desc: string;
}[] = [
  {
    key: 'savile_roped_crown',
    label: 'Savile Roped Crown',
    desc: 'Elevated sleevehead ridge for commanding military silhouette',
  },
  {
    key: 'neapolitan_spalla_camicia',
    label: 'Spalla Camicia',
    desc: 'Soft Neapolitan shirt-pleated shoulder with zero padding',
  },
  {
    key: 'structured_pagoda',
    label: 'Couture Pagoda',
    desc: 'Concave upward-swept outer acromion peak',
  },
];

export const SartorialConfigurator: React.FC = () => {
  const sartorial = useAtelierStore((s) => s.sartorialDetails);
  const updateSartorialDetail = useAtelierStore((s) => s.updateSartorialDetail);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>
            STAGE V • DEEP SARTORIAL ATELIER CONFIGURATOR
          </Text>
          <Text style={styles.title}>
            Monogramming, Bemberg Lining & Hardware
          </Text>
        </View>

        {/* Live 3D Jacket Interior Lining Open/Close Toggle */}
        <Pressable
          onPress={() =>
            updateSartorialDetail(
              'openJacketLiningView',
              !sartorial.openJacketLiningView
            )
          }
          style={[
            styles.openLiningBtn,
            sartorial.openJacketLiningView && styles.openLiningBtnActive,
          ]}
        >
          <Text style={styles.openLiningBtnText}>
            {sartorial.openJacketLiningView
              ? '3D LINING VIEW: OPEN'
              : 'INSPECT 3D LINING'}
          </Text>
        </Pressable>
      </View>

      {/* 1. Custom Interior Breast-Pocket Monogram */}
      <View style={styles.subCard}>
        <View style={styles.monogramTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>
              1. EMBROIDERED BREAST-POCKET MONOGRAM
            </Text>
            <Text style={styles.hint}>
              Hand-stitched in silk thread above the interior cigar pocket
            </Text>
          </View>
          <TextInput
            value={sartorial.monogramText}
            onChangeText={(txt) =>
              updateSartorialDetail('monogramText', txt.slice(0, 8))
            }
            placeholder="A.S."
            placeholderTextColor="#6E6A63"
            style={styles.monogramInput}
          />
        </View>

        {/* Live Monogram Embroidery Preview Banner */}
        <View
          style={[
            styles.monogramPreviewFabric,
            { backgroundColor: sartorial.liningColorHex },
          ]}
        >
          <View style={styles.monogramStitchBorder}>
            <Text style={styles.monogramPreviewLabel}>
              INTERIOR BEMBERG CUPRO LINING PREVIEW
            </Text>
            <Text
              style={[
                styles.monogramPreviewScript,
                { color: sartorial.monogramThreadHex },
              ]}
            >
              ✦ {sartorial.monogramText || 'A.S.'} ✦
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Interior Bemberg Cupro Lining Color */}
      <View style={styles.subCard}>
        <Text style={styles.label}>
          2. BEMBERG CUPRO JACQUARD INTERIOR LINING (UPDATES 3D MODEL)
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        >
          {LINING_SWATCHES.map((sw) => {
            const active =
              sartorial.liningColorHex.toUpperCase() === sw.hex.toUpperCase();
            return (
              <Pressable
                key={sw.name}
                onPress={() => {
                  updateSartorialDetail('liningColorHex', sw.hex);
                  updateSartorialDetail('openJacketLiningView', true);
                }}
                style={[
                  styles.swatchPill,
                  active && styles.swatchPillActive,
                ]}
              >
                <View
                  style={[styles.colorDot, { backgroundColor: sw.hex }]}
                />
                <Text
                  style={[
                    styles.swatchText,
                    active && { color: '#E5C98B', fontWeight: '800' },
                  ]}
                >
                  {sw.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 3. Button Hardware & Surgeon Cuff Trim */}
      <View style={styles.subCard}>
        <Text style={styles.label}>
          3. BESPOKE BUTTON HARDWARE (UPDATES 3D JACKET BUTTONS LIVE)
        </Text>
        <View style={styles.grid2}>
          {BUTTON_HARDWARE_OPTIONS.map((btn) => {
            const active = sartorial.buttonHardware === btn.key;
            return (
              <Pressable
                key={btn.key}
                onPress={() => updateSartorialDetail('buttonHardware', btn.key)}
                style={[styles.hardwareCard, active && styles.hardwareCardActive]}
              >
                <View style={styles.hardwareHeader}>
                  <View
                    style={[
                      styles.buttonCircle,
                      { backgroundColor: btn.previewColor },
                    ]}
                  />
                  <Text
                    style={[
                      styles.hardwareTitle,
                      active && { color: '#E5C98B' },
                    ]}
                  >
                    {btn.label}
                  </Text>
                </View>
                <Text style={styles.hardwareSub}>{btn.sub}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 4. Shoulder Crown Construction */}
      <View style={styles.subCard}>
        <Text style={styles.label}>
          4. SHOULDER CROWN EXPRESSION (UPDATES 3D ACROMION CAPS)
        </Text>
        <View style={styles.shoulderRow}>
          {SHOULDER_STRUCTURES.map((sh) => {
            const active = sartorial.shoulderStructure === sh.key;
            return (
              <Pressable
                key={sh.key}
                onPress={() =>
                  updateSartorialDetail('shoulderStructure', sh.key)
                }
                style={[
                  styles.shoulderCard,
                  active && styles.shoulderCardActive,
                ]}
              >
                <Text
                  style={[
                    styles.shoulderTitle,
                    active && { color: '#E5C98B' },
                  ]}
                >
                  {sh.label}
                </Text>
                <Text style={styles.shoulderDesc}>{sh.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#141418',
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  overline: {
    color: '#C5A059',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  title: {
    color: '#FAF9F6',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  openLiningBtn: {
    backgroundColor: '#1E1E26',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  openLiningBtnActive: {
    backgroundColor: '#C5A059',
  },
  openLiningBtnText: {
    color: '#FAF9F6',
    fontSize: 9.5,
    fontWeight: '900',
  },
  subCard: {
    backgroundColor: '#101014',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#24242D',
    gap: 8,
  },
  label: {
    color: '#C5A059',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  hint: {
    color: '#8E8A83',
    fontSize: 10.5,
    marginTop: 2,
  },
  monogramTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  monogramInput: {
    backgroundColor: '#1B1B22',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    color: '#E5C98B',
    fontSize: 15,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: '#C5A059',
    minWidth: 85,
    textAlign: 'center',
  },
  monogramPreviewFabric: {
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.5)',
  },
  monogramStitchBorder: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(229, 201, 139, 0.65)',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 3,
  },
  monogramPreviewLabel: {
    color: 'rgba(250, 249, 246, 0.75)',
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  monogramPreviewScript: {
    fontSize: 18,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: 2.5,
  },
  horizontalList: {
    gap: 8,
  },
  swatchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#191920',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B2B36',
  },
  swatchPillActive: {
    borderColor: '#C5A059',
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  swatchText: {
    color: '#D6D3CD',
    fontSize: 11,
    fontWeight: '600',
  },
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hardwareCard: {
    width: '48%',
    backgroundColor: '#18181F',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#282832',
    gap: 3,
  },
  hardwareCardActive: {
    borderColor: '#C5A059',
    backgroundColor: 'rgba(197, 160, 89, 0.15)',
  },
  hardwareHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  buttonCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#C5A059',
  },
  hardwareTitle: {
    color: '#FAF9F6',
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  hardwareSub: {
    color: '#8E8A83',
    fontSize: 10,
  },
  shoulderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shoulderCard: {
    flex: 1,
    backgroundColor: '#18181F',
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#282832',
    gap: 3,
  },
  shoulderCardActive: {
    borderColor: '#C5A059',
    backgroundColor: 'rgba(197, 160, 89, 0.15)',
  },
  shoulderTitle: {
    color: '#FAF9F6',
    fontSize: 11,
    fontWeight: '800',
  },
  shoulderDesc: {
    color: '#8E8A83',
    fontSize: 9.5,
    lineHeight: 13,
  },
});
