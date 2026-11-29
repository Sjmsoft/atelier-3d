// ============================================================================
// ATELIER 3D — STAGE 6: ADMIN WORKSHOP ALLOCATION & PRODUCTION CONTROL PORTAL
// File: src/app/(admin)/workshop.tsx
// Features:
//   - Lists all incoming bespoke orders (`pending_allocation` & active pipeline)
//   - Displays locked 3D biometric snapshots, micro-fit allowances, and
//     reference photos
//   - Allows the Workshop Director to assign a Master Tailor from the Savile
//     Row / Milano / Lagos / Paris roster and set an Expected Delivery Date
//   - Updates order status to `'in_production'` (or advances through
//     `'quality_check'`, `'dispatched'`, `'delivered'`)
//   - Fires Supabase Realtime + Expo Push Notification to the Client App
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
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  isSupabaseConfigured,
  OrderRow,
  OrderStatus,
  supabase,
} from '@/lib/supabase';
import { useAtelierStore } from '@/store/useAtelierStore';
import { triggerAtelierPushNotification } from '@/hooks/useOrderRealtime';
import { PatternCADExporter } from '@/components/PatternCADExporter';

const QUICK_DELIVERY_DATES = [
  { label: 'Express (14 Days)', date: '2026-12-12' },
  { label: 'Savile Standard (21 Days)', date: '2026-12-19' },
  { label: 'Haute Couture (30 Days)', date: '2026-12-28' },
];

const NEXT_STAGE_FLOW: { status: OrderStatus; label: string }[] = [
  { status: 'in_production', label: 'In Production' },
  { status: 'quality_check', label: '24-Pt Quality Check' },
  { status: 'dispatched', label: 'Dispatched' },
  { status: 'delivered', label: 'Delivered' },
];

export default function AdminWorkshopScreen() {
  const router = useRouter();
  const orders = useAtelierStore((s) => s.orders);
  const masterTailors = useAtelierStore((s) => s.masterTailors);
  const allocateMasterTailor = useAtelierStore((s) => s.allocateMasterTailor);
  const advanceOrderProductionStage = useAtelierStore(
    (s) => s.advanceOrderProductionStage
  );
  const addTailor3DPinToOrder = useAtelierStore((s) => s.addTailor3DPinToOrder);
  const addWorkshopBasteCheckIn = useAtelierStore(
    (s) => s.addWorkshopBasteCheckIn
  );
  const [pinNoteDraftByOrder, setPinNoteDraftByOrder] = useState<
    Record<string, string>
  >({});

  // Per-order selected tailor ID & expected delivery date drafts
  const [selectedTailorByOrder, setSelectedTailorByOrder] = useState<
    Record<string, string>
  >({});
  const [deliveryDateByOrder, setDeliveryDateByOrder] = useState<
    Record<string, string>
  >({});
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(
    null
  );

  const getDraftTailorId = (order: OrderRow): string =>
    selectedTailorByOrder[order.id] ??
    order.assigned_tailor_id ??
    masterTailors[0].id;

  const getDraftDeliveryDate = (order: OrderRow): string =>
    deliveryDateByOrder[order.id] ??
    order.expected_delivery_date ??
    QUICK_DELIVERY_DATES[1].date;

  const handleDispatchToTailor = async (order: OrderRow) => {
    const tailorId = getDraftTailorId(order);
    const expectedDeliveryDate = getDraftDeliveryDate(order);
    const tailor =
      masterTailors.find((t) => t.id === tailorId) ?? masterTailors[0];

    setProcessingOrderId(order.id);
    try {
      if (isSupabaseConfigured) {
        await supabase
          .from('orders')
          .update({
            assigned_tailor_id: tailor.id,
            expected_delivery_date: expectedDeliveryDate,
            status: 'in_production',
          })
          .eq('id', order.id);
      }

      allocateMasterTailor({
        orderId: order.id,
        tailorId: tailor.id,
        expectedDeliveryDate,
        status: 'in_production',
      });

      await triggerAtelierPushNotification({
        title: `Master Tailor Allocated • ${order.order_code}`,
        body: `${tailor.full_name} (${
          tailor.workshop_station ?? 'Station I'
        }) has begun pattern cutting. Expected Delivery: ${expectedDeliveryDate}.`,
        data: {
          orderId: order.id,
          orderCode: order.order_code,
          tailorName: tailor.full_name,
        },
      });

      Alert.alert(
        `Workshop Allocated • ${order.order_code}`,
        `Assigned to ${tailor.full_name} with expected delivery on ${expectedDeliveryDate}. Instant Realtime Push Notification dispatched to the client.`,
        [
          {
            text: 'Stay in Workshop',
            style: 'cancel',
          },
          {
            text: 'Inspect Client Live Tracker (Stage 7)',
            onPress: () => router.push('/(client)/orders'),
          },
        ]
      );
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleStatusTransition = async (
    order: OrderRow,
    nextStatus: OrderStatus
  ) => {
    setProcessingOrderId(order.id);
    try {
      if (isSupabaseConfigured) {
        await supabase
          .from('orders')
          .update({ status: nextStatus })
          .eq('id', order.id);
      }

      advanceOrderProductionStage(order.id, nextStatus);

      const tailorName =
        order.assigned_tailor?.full_name ?? 'Master Savile Row Cutter';
      await triggerAtelierPushNotification({
        title: `Production Milestone • ${order.order_code}`,
        body: `Order advanced to ${nextStatus
          .replace('_', ' ')
          .toUpperCase()} by ${tailorName}.`,
      });
    } finally {
      setProcessingOrderId(null);
    }
  };

  const pendingCount = orders.filter(
    (o) => o.status === 'pending_allocation'
  ).length;
  const activeCount = orders.filter(
    (o) => o.status !== 'pending_allocation'
  ).length;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Workshop Director Header & Telemetry KPI Cards */}
      <View style={styles.headerCard}>
        <Text style={styles.overline}>
          STAGE 06 • SAVILE ROW WORKSHOP ALLOCATION & DISPATCH PORTAL
        </Text>
        <Text style={styles.title}>Master Tailor Assignment Desk</Text>
        <Text style={styles.subtitle}>
          Inspect incoming 3D biometric snapshots, allocate each commission to a
          specialist Master Cutter, schedule delivery dates, and broadcast
          instant Supabase Realtime updates.
        </Text>

        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiNumber}>{orders.length}</Text>
            <Text style={styles.kpiLabel}>TOTAL COMMISSIONS</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={[styles.kpiNumber, { color: '#E5C98B' }]}>
              {pendingCount}
            </Text>
            <Text style={styles.kpiLabel}>AWAITING ALLOCATION</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={[styles.kpiNumber, { color: '#4ADE80' }]}>
              {activeCount}
            </Text>
            <Text style={styles.kpiLabel}>IN PRODUCTION / QC</Text>
          </View>
        </View>
      </View>

      {/* Incoming & Active Orders Queue */}
      {orders.map((order) => {
        const draftTailorId = getDraftTailorId(order);
        const draftDate = getDraftDeliveryDate(order);
        const m = order.measurements_snapshot;
        const f = order.fit_adjustments;
        const isPending = order.status === 'pending_allocation';

        return (
          <View
            key={order.id}
            style={[
              styles.workshopOrderCard,
              isPending && styles.workshopOrderCardPending,
            ]}
          >
            {/* Top Status Strip */}
            <View style={styles.orderHeaderRow}>
              <View>
                <View style={styles.codeRow}>
                  <Text style={styles.orderCode}>{order.order_code}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      isPending
                        ? styles.statusPillPending
                        : styles.statusPillAllocated,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        isPending ? { color: '#E5C98B' } : { color: '#4ADE80' },
                      ]}
                    >
                      {order.status.replace('_', ' ').toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.clientSub}>
                  Client: {order.client?.full_name ?? 'Alexander Sterling'} •
                  Commission: ${order.total_amount.toLocaleString()} USD
                </Text>
              </View>
            </View>

            {/* 3D Spec Snapshot & Reference Photo */}
            <View style={styles.specSnapshotBox}>
              <Image
                source={{ uri: order.reference_image_url }}
                style={styles.referencePhoto}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.garmentName}>
                  {order.ai_style_metadata.garmentName}
                </Text>
                <Text style={styles.fabricLine}>
                  {order.ai_style_metadata.fabricComposition} •{' '}
                  {order.ai_style_metadata.weavePattern.toUpperCase()}
                </Text>
                <View style={styles.metricsChipsWrap}>
                  <Text style={styles.metricChip}>
                    Height {m.totalHeight ?? m.height}cm
                  </Text>
                  <Text style={styles.metricChip}>
                    Chest {m.chestOrBust ?? m.chest}cm (
                    {f.chestEase >= 0 ? '+' : ''}
                    {f.chestEase}cm)
                  </Text>
                  <Text style={styles.metricChip}>
                    High Chest {m.upperBustOrHighChest ?? 97.5}cm
                  </Text>
                  <Text style={styles.metricChip}>
                    Waist {m.naturalWaist ?? m.waist}cm ({f.waistSuppression}cm)
                  </Text>
                  <Text style={styles.metricChip}>
                    Hips {m.highHip ?? 90}/{m.fullHip ?? m.hips}cm
                  </Text>
                  <Text style={styles.metricChip}>
                    Shoulder {m.shoulderWidth}cm
                  </Text>
                  <Text style={styles.metricChip}>
                    Sleeve {m.sleeveLength}cm • Bicep {m.bicep ?? 34.5}cm
                  </Text>
                  <Text style={styles.metricChip}>
                    Inseam {m.inseam}cm • Thigh {m.thigh ?? 57.5}cm
                  </Text>
                  <Text style={styles.metricChip}>
                    Ease:{' '}
                    {(order.wearing_ease?.fitProfile ?? 'tailored').toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>

            {/* Master Tailor Roster Selection */}
            <View style={styles.allocationSection}>
              <Text style={styles.sectionLabel}>
                1. ASSIGN MASTER TAILOR & CUTTING STATION
              </Text>
              <View style={styles.tailorsGrid}>
                {masterTailors.map((tailor) => {
                  const selected = draftTailorId === tailor.id;
                  return (
                    <Pressable
                      key={tailor.id}
                      onPress={() =>
                        setSelectedTailorByOrder((prev) => ({
                          ...prev,
                          [order.id]: tailor.id,
                        }))
                      }
                      style={[
                        styles.tailorCard,
                        selected && styles.tailorCardSelected,
                      ]}
                    >
                      <View style={styles.tailorCardHeader}>
                        <Text
                          style={[
                            styles.tailorCardName,
                            selected && { color: '#E5C98B' },
                          ]}
                        >
                          {tailor.full_name}
                        </Text>
                        {selected && (
                          <Text style={styles.selectedCheck}>✓ SELECTED</Text>
                        )}
                      </View>
                      <Text style={styles.tailorStationText}>
                        {tailor.workshop_station}
                      </Text>
                      <Text numberOfLines={2} style={styles.tailorSpecialtyText}>
                        {tailor.specialty}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Expected Delivery Date Selector */}
            <View style={styles.allocationSection}>
              <Text style={styles.sectionLabel}>
                2. SCHEDULE EXPECTED DELIVERY DATE (YYYY-MM-DD)
              </Text>
              <View style={styles.dateSelectorRow}>
                {QUICK_DELIVERY_DATES.map((preset) => {
                  const active = draftDate === preset.date;
                  return (
                    <Pressable
                      key={preset.date}
                      onPress={() =>
                        setDeliveryDateByOrder((prev) => ({
                          ...prev,
                          [order.id]: preset.date,
                        }))
                      }
                      style={[
                        styles.datePresetBtn,
                        active && styles.datePresetBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.datePresetLabel,
                          active && { color: '#E5C98B' },
                        ]}
                      >
                        {preset.label}
                      </Text>
                      <Text style={styles.datePresetValue}>{preset.date}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={draftDate}
                onChangeText={(txt) =>
                  setDeliveryDateByOrder((prev) => ({
                    ...prev,
                    [order.id]: txt,
                  }))
                }
                placeholder="2026-12-19"
                placeholderTextColor="#6E6A63"
                style={styles.dateInput}
              />
            </View>

            {/* Primary Allocation & Realtime Dispatch Action */}
            <Pressable
              onPress={() => handleDispatchToTailor(order)}
              disabled={processingOrderId === order.id}
              style={styles.allocateBtn}
            >
              {processingOrderId === order.id ? (
                <ActivityIndicator color="#121212" />
              ) : (
                <Text style={styles.allocateBtnText}>
                  {isPending
                    ? `ALLOCATE MASTER TAILOR & PUSH REALTIME DISPATCH →`
                    : `UPDATE ALLOCATION & BROADCAST REALTIME NOTIFICATION →`}
                </Text>
              )}
            </Pressable>

            {/* Workshop Stage Advancement Controls (In Production -> QC -> Dispatched -> Delivered) */}
            <View style={styles.stageControlStrip}>
              <Text style={styles.sectionLabel}>
                ADVANCE LIVE PRODUCTION MILESTONE:
              </Text>
              <View style={styles.milestoneBtnsRow}>
                {NEXT_STAGE_FLOW.map((st) => {
                  const isCurrent = order.status === st.status;
                  return (
                    <Pressable
                      key={st.status}
                      onPress={() => handleStatusTransition(order, st.status)}
                      style={[
                        styles.milestoneBtn,
                        isCurrent && styles.milestoneBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.milestoneBtnText,
                          isCurrent && styles.milestoneBtnTextActive,
                        ]}
                      >
                        {st.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Stage VI: Master Tailor 3D Pin-Drop & Baste-Fitting Photo Dispatch */}
            <View style={styles.stageControlStrip}>
              <Text style={styles.sectionLabel}>
                3. STAGE VI • DROP 3D TAILOR PIN ANNOTATION OR BASTE PHOTO CHECK-IN
              </Text>
              <TextInput
                value={
                  pinNoteDraftByOrder[order.id] ??
                  'Recommend +0.5cm ease at right chest scye for effortless arm reach.'
                }
                onChangeText={(txt) =>
                  setPinNoteDraftByOrder((p) => ({ ...p, [order.id]: txt }))
                }
                style={styles.dateInput}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={async () => {
                    const note =
                      pinNoteDraftByOrder[order.id] ??
                      'Recommend +0.5cm ease at right chest scye for effortless arm reach.';
                    const tailor =
                      masterTailors.find((t) => t.id === draftTailorId) ??
                      masterTailors[0];
                    addTailor3DPinToOrder(order.id, {
                      zone: 'Chest Canvas Gorge',
                      position3D: [0.22, 0.44, 0.08],
                      authorName: tailor.full_name,
                      note,
                      recommendedEaseDeltaCm: 0.5,
                      clientApproved: false,
                    });
                    await triggerAtelierPushNotification({
                      title: `3D Pin Added • ${order.order_code}`,
                      body: `${tailor.full_name} pinned a 3D fitting recommendation on your avatar.`,
                    });
                    Alert.alert(
                      '3D Tailor Pin Dropped',
                      'Pin synced to Client 3D Avatar and Orders portal for 1-tap approval.'
                    );
                  }}
                  style={[styles.milestoneBtn, { flex: 1, borderColor: '#4ADE80' }]}
                >
                  <Text style={{ color: '#4ADE80', fontSize: 10, fontWeight: '800', textAlign: 'center' }}>
                    📍 DROP 3D PIN ON CLIENT AVATAR
                  </Text>
                </Pressable>

                <Pressable
                  onPress={async () => {
                    addWorkshopBasteCheckIn(order.id, {
                      stageLabel: 'First Baste Fitting & Lapel Padding Complete',
                      imageUrl:
                        'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=900&q=80',
                      tailorComment:
                        'Floating horsehair chest canvas hand-padded; ready for 24-point Savile Row QC inspection.',
                    });
                    await triggerAtelierPushNotification({
                      title: `Workshop Photo Check-In • ${order.order_code}`,
                      body: 'New chalk-baste cutting table photo uploaded to your live order timeline.',
                    });
                    Alert.alert(
                      'Workshop Baste Photo Dispatched',
                      'Uploaded to Client Stage 7 Live Production Timeline.'
                    );
                  }}
                  style={[styles.milestoneBtn, { flex: 1, borderColor: '#C5A059' }]}
                >
                  <Text style={{ color: '#E5C98B', fontSize: 10, fontWeight: '800', textAlign: 'center' }}>
                    📸 SEND BASTE-FITTING PHOTO
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Stage III: Master Tailor 2D CAD Cutting Pattern Plotter Export */}
            <PatternCADExporter
              orderCode={order.order_code}
              clientName={order.client?.full_name ?? 'Alexander Sterling'}
              measurements={m}
              fit={f}
              aiMeta={order.ai_style_metadata}
              sartorial={order.sartorial_details}
              posture={order.posture_metrics}
            />
          </View>
        );
      })}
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
    gap: 16,
    paddingBottom: 48,
  },
  headerCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    gap: 10,
  },
  overline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  title: {
    color: '#FAF9F6',
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: '#A09C94',
    fontSize: 12,
    lineHeight: 17,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: '#121215',
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#26262E',
    alignItems: 'center',
  },
  kpiNumber: {
    color: '#FAF9F6',
    fontSize: 20,
    fontWeight: '900',
  },
  kpiLabel: {
    color: '#8E8A83',
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 2,
  },
  workshopOrderCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A2A32',
    gap: 14,
  },
  workshopOrderCardPending: {
    borderColor: '#C5A059',
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orderCode: {
    color: '#FAF9F6',
    fontSize: 18,
    fontWeight: '800',
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusPillPending: {
    backgroundColor: 'rgba(197, 160, 89, 0.18)',
    borderColor: '#C5A059',
  },
  statusPillAllocated: {
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  statusPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  clientSub: {
    color: '#9E9A91',
    fontSize: 11.5,
    marginTop: 3,
  },
  specSnapshotBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#121215',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#25252C',
  },
  referencePhoto: {
    width: 72,
    height: 88,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  garmentName: {
    color: '#FAF9F6',
    fontSize: 14,
    fontWeight: '700',
  },
  fabricLine: {
    color: '#C5A059',
    fontSize: 11,
  },
  metricsChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 4,
  },
  metricChip: {
    backgroundColor: '#1C1C22',
    color: '#D6D3CD',
    fontSize: 10,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    overflow: 'hidden',
  },
  allocationSection: {
    gap: 8,
  },
  sectionLabel: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  tailorsGrid: {
    gap: 8,
  },
  tailorCard: {
    backgroundColor: '#121215',
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#26262F',
    gap: 3,
  },
  tailorCardSelected: {
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
    borderColor: '#C5A059',
  },
  tailorCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tailorCardName: {
    color: '#FAF9F6',
    fontSize: 13,
    fontWeight: '800',
  },
  selectedCheck: {
    color: '#4ADE80',
    fontSize: 10,
    fontWeight: '800',
  },
  tailorStationText: {
    color: '#D6D3CD',
    fontSize: 11,
    fontWeight: '600',
  },
  tailorSpecialtyText: {
    color: '#8E8A83',
    fontSize: 10.5,
  },
  dateSelectorRow: {
    flexDirection: 'row',
    gap: 6,
  },
  datePresetBtn: {
    flex: 1,
    backgroundColor: '#121215',
    padding: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#26262F',
    alignItems: 'center',
  },
  datePresetBtnActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.18)',
    borderColor: '#C5A059',
  },
  datePresetLabel: {
    color: '#A09C94',
    fontSize: 9.5,
    fontWeight: '700',
  },
  datePresetValue: {
    color: '#FAF9F6',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  dateInput: {
    backgroundColor: '#111114',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FAF9F6',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#292932',
  },
  allocateBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 14,
    borderRadius: 11,
    alignItems: 'center',
  },
  allocateBtnText: {
    color: '#121212',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  stageControlStrip: {
    backgroundColor: '#121215',
    padding: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#24242C',
    gap: 8,
  },
  milestoneBtnsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  milestoneBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: '#1C1C22',
    borderWidth: 1,
    borderColor: '#2D2D36',
  },
  milestoneBtnActive: {
    backgroundColor: 'rgba(74, 222, 128, 0.18)',
    borderColor: '#4ADE80',
  },
  milestoneBtnText: {
    color: '#A09C94',
    fontSize: 10,
    fontWeight: '700',
  },
  milestoneBtnTextActive: {
    color: '#4ADE80',
    fontWeight: '800',
  },
});
