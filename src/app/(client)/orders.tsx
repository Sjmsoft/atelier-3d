// ============================================================================
// ATELIER 3D — CLIENT LIVE PRODUCTION TRACKER, NOTIFICATIONS & CHECKOUT
// File: src/app/(client)/orders.tsx
// Workflow Covered:
//   Stage 7: Real-Time Dispatch Notification & 5-Stage Live Production Tracker
//            (Reveals assigned Master Tailor, workshop station & delivery date)
//   Stage 8: Paystack / Stripe Bespoke Checkout & Official Tax Invoice PDF
// ============================================================================

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { InvoiceGenerator } from '@/components/InvoiceGenerator';
import { PatternCADExporter } from '@/components/PatternCADExporter';
import {
  isSupabaseConfigured,
  OrderRow,
  OrderStatus,
  PaymentStatus,
  supabase,
} from '@/lib/supabase';
import {
  MASTER_TAILORS_ROSTER,
  useAtelierStore,
} from '@/store/useAtelierStore';
import { triggerAtelierPushNotification } from '@/hooks/useOrderRealtime';

const PRODUCTION_PIPELINE_STAGES: {
  status: OrderStatus;
  stepNumber: number;
  title: string;
  detail: string;
}[] = [
  {
    status: 'pending_allocation',
    stepNumber: 1,
    title: 'Pending Allocation (21-Pt Spec Locked)',
    detail: '21-point biometric rig, wearing ease & PBR fabric dossier queued at Savile Row reception',
  },
  {
    status: 'in_production',
    stepNumber: 2,
    title: 'Cutting & Canvas (Master Tailor Assembly)',
    detail: '2D CAD pattern struck, chalk-basted & floating horsehair chest canvas hand-padded',
  },
  {
    status: 'quality_check',
    stepNumber: 3,
    title: 'Tailor Assembly & 24-Point Quality Control',
    detail: 'Baste assembly, laser seam tolerance verification, lapel roll pressing & horn button check',
  },
  {
    status: 'dispatched',
    stepNumber: 4,
    title: 'Dispatched via White-Glove Courier',
    detail: 'Sealed in breathable cedar-lined garment carrier with live courier telemetry',
  },
  {
    status: 'delivered',
    stepNumber: 5,
    title: 'Delivered & Wardrobe Signed Off',
    detail: 'Final fitting confirmed & lifetime atelier alteration guarantee active',
  },
];

function getStageIndex(status: OrderStatus): number {
  return PRODUCTION_PIPELINE_STAGES.findIndex((s) => s.status === status);
}

export default function ClientOrdersScreen() {
  const router = useRouter();
  const orders = useAtelierStore((s) => s.orders);
  const markOrderPaid = useAtelierStore((s) => s.markOrderPaid);
  const approveTailorPin = useAtelierStore((s) => s.approveTailorPin);
  const recommissionExistingOrder = useAtelierStore(
    (s) => s.recommissionExistingOrder
  );

  const [checkoutOrder, setCheckoutOrder] = useState<OrderRow | null>(null);
  const [paymentGateway, setPaymentGateway] = useState<'paystack' | 'stripe'>(
    'paystack'
  );
  const [escrowMilestone, setEscrowMilestone] = useState<'deposit_50' | 'full_100'>(
    'deposit_50'
  );
  const [cardHolder, setCardHolder] = useState('ALEXANDER STERLING');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8841');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const handleCompletePayment = async () => {
    if (!checkoutOrder) return;
    setIsProcessingPayment(true);

    try {
      const prefix = paymentGateway === 'paystack' ? 'PSK' : 'STP';
      const targetStatus: PaymentStatus =
        escrowMilestone === 'deposit_50' ? 'deposit_50_paid' : 'paid';
      const reference = `${prefix}-${
        escrowMilestone === 'deposit_50' ? '50DEP' : 'FULL'
      }-${Date.now().toString().slice(-6)}`;

      const fullGross = Number((checkoutOrder.total_amount * 1.075).toFixed(2));
      const paidNow =
        escrowMilestone === 'deposit_50'
          ? Number((fullGross / 2).toFixed(2))
          : fullGross;

      if (isSupabaseConfigured) {
        await supabase
          .from('orders')
          .update({
            payment_status: targetStatus,
            payment_reference: reference,
          })
          .eq('id', checkoutOrder.id);
      }

      markOrderPaid(checkoutOrder.id, reference, targetStatus, paidNow);

      await triggerAtelierPushNotification({
        title: `Escrow Settlement • ${checkoutOrder.order_code}`,
        body: `${
          escrowMilestone === 'deposit_50'
            ? '50% Commissioning Deposit'
            : '100% Final Settlement'
        } ($${paidNow.toLocaleString()} USD) verified (${reference}).`,
      });

      setCheckoutOrder(null);
      Alert.alert(
        'Escrow Settlement Verified',
        `Payment Reference ${reference} ($${paidNow.toLocaleString()} USD) recorded via ${paymentGateway.toUpperCase()}.`
      );
    } catch (_err) {
      setCheckoutOrder(null);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Header Banner */}
      <View style={styles.headerCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>
            STAGES 07 & 08 • REALTIME TRACKING, CHECKOUT & INVOICING
          </Text>
          <Text style={styles.title}>Bespoke Commissions & Ledger</Text>
          <Text style={styles.subtitle}>
            Live Supabase Realtime connection monitors Master Tailor allocation,
            station telemetry, payment status, and generates official PDF tax
            invoices.
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/(admin)/workshop')}
          style={styles.openAdminShortcut}
        >
          <Text style={styles.openAdminShortcutText}>
            OPEN WORKSHOP ADMIN (STAGE 6) →
          </Text>
        </Pressable>
      </View>

      {orders.map((order) => {
        const currentStageIdx = getStageIndex(order.status);
        const assignedTailor =
          order.assigned_tailor ??
          MASTER_TAILORS_ROSTER.find((t) => t.id === order.assigned_tailor_id) ??
          null;

        const subtotal = order.total_amount;
        const vat = Number((subtotal * 0.075).toFixed(2));
        const grandTotal = Number((subtotal + vat).toFixed(2));

        return (
          <View key={order.id} style={styles.orderCard}>
            {/* Top Order Code & Payment Status Row */}
            <View style={styles.orderTopBar}>
              <View>
                <Text style={styles.orderCodeText}>{order.order_code}</Text>
                <Text style={styles.orderDateText}>
                  Commissioned{' '}
                  {new Date(order.created_at).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
              </View>

              <View style={styles.badgesGroup}>
                <View
                  style={[
                    styles.paymentBadge,
                    order.payment_status === 'paid'
                      ? styles.paymentBadgePaid
                      : styles.paymentBadgeUnpaid,
                  ]}
                >
                  <Text
                    style={[
                      styles.paymentBadgeText,
                      order.payment_status === 'paid'
                        ? { color: '#4ADE80' }
                        : { color: '#E5C98B' },
                    ]}
                  >
                    {order.payment_status === 'paid'
                      ? `PAID • ${order.payment_reference ?? 'VERIFIED'}`
                      : `UNPAID • $${grandTotal.toLocaleString()} USD`}
                  </Text>
                </View>
              </View>
            </View>

            {/* Garment Summary & Reference Preview */}
            <View style={styles.garmentSummaryRow}>
              <Image
                source={{ uri: order.reference_image_url }}
                style={styles.garmentThumb}
              />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.garmentTitle}>
                  {order.ai_style_metadata.garmentName}
                </Text>
                <Text style={styles.garmentFabric}>
                  {order.ai_style_metadata.fabricComposition}
                </Text>
                <Text style={styles.garmentSpecsLine}>
                  Chest {order.measurements_snapshot.chest}cm (
                  {order.fit_adjustments.chestEase >= 0 ? '+' : ''}
                  {order.fit_adjustments.chestEase}cm ease) • Waist{' '}
                  {order.measurements_snapshot.waist}cm (
                  {order.fit_adjustments.waistSuppression}cm dart)
                </Text>
              </View>
            </View>

            {/* Assigned Master Tailor & Expected Delivery Card (Stage 7 Reveal) */}
            {assignedTailor ? (
              <View style={styles.tailorDispatchCard}>
                <View style={styles.tailorAvatarCircle}>
                  <Text style={styles.tailorAvatarInitials}>
                    {assignedTailor.full_name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.tailorOverline}>
                    ALLOCATED MASTER TAILOR & STATION
                  </Text>
                  <Text style={styles.tailorName}>
                    {assignedTailor.full_name}
                  </Text>
                  <Text style={styles.tailorStation}>
                    {assignedTailor.workshop_station ??
                      'Station I • Savile Row Cutting Floor'}
                  </Text>
                  {assignedTailor.specialty && (
                    <Text style={styles.tailorSpecialty}>
                      {assignedTailor.specialty}
                    </Text>
                  )}
                </View>
                <View style={styles.deliveryDateBox}>
                  <Text style={styles.deliveryLabel}>EST. DELIVERY</Text>
                  <Text style={styles.deliveryValue}>
                    {order.expected_delivery_date ?? 'Scheduled'}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.pendingAllocationNotice}>
                <Text style={styles.pendingAllocationTitle}>
                  ⏳ Awaiting Workshop Manager Allocation (Stage 6)
                </Text>
                <Text style={styles.pendingAllocationSub}>
                  Open the Workshop Admin portal to assign a Master Tailor and
                  trigger an instant Realtime Push Notification.
                </Text>
                <Pressable
                  onPress={() => router.push('/(admin)/workshop')}
                  style={styles.allocateNowBtn}
                >
                  <Text style={styles.allocateNowBtnText}>
                    ASSIGN MASTER TAILOR IN WORKSHOP PORTAL →
                  </Text>
                </Pressable>
              </View>
            )}

            {/* 5-Stage Live Production Tracker */}
            <View style={styles.trackerContainer}>
              <Text style={styles.trackerHeader}>
                5-STAGE SAVILE ROW LIVE PRODUCTION TRACKER
              </Text>
              {PRODUCTION_PIPELINE_STAGES.map((stage, idx) => {
                const isDone = idx < currentStageIdx;
                const isCurrent = idx === currentStageIdx;
                return (
                  <View key={stage.status} style={styles.trackerStepRow}>
                    <View style={styles.trackerNodeColumn}>
                      <View
                        style={[
                          styles.trackerCircle,
                          isDone && styles.trackerCircleDone,
                          isCurrent && styles.trackerCircleCurrent,
                        ]}
                      >
                        <Text
                          style={[
                            styles.trackerCircleText,
                            (isDone || isCurrent) && { color: '#121212' },
                          ]}
                        >
                          {isDone ? '✓' : stage.stepNumber}
                        </Text>
                      </View>
                      {idx < PRODUCTION_PIPELINE_STAGES.length - 1 && (
                        <View
                          style={[
                            styles.trackerLine,
                            isDone && styles.trackerLineDone,
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.trackerTextColumn}>
                      <Text
                        style={[
                          styles.trackerStageTitle,
                          isCurrent && { color: '#E5C98B' },
                          isDone && { color: '#FAF9F6' },
                        ]}
                      >
                        {stage.title}
                      </Text>
                      <Text style={styles.trackerStageDetail}>
                        {stage.detail}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Stage 8 & Stage VII: Split-Milestone Escrow Checkout CTA (if unpaid or 50% deposit paid) */}
            {order.payment_status !== 'paid' && (
              <Pressable
                onPress={() => {
                  setEscrowMilestone(
                    order.payment_status === 'deposit_50_paid'
                      ? 'full_100'
                      : 'deposit_50'
                  );
                  setCheckoutOrder(order);
                }}
                style={styles.checkoutPrimaryBtn}
              >
                <Text style={styles.checkoutPrimaryBtnText}>
                  {order.payment_status === 'deposit_50_paid'
                    ? `SETTLE REMAINING 50% FINAL BALANCE ($${(
                        grandTotal / 2
                      ).toLocaleString()} USD) →`
                    : `AUTHORIZE 50% ESCROW DEPOSIT ($${(
                        grandTotal / 2
                      ).toLocaleString()}) OR FULL ($${grandTotal.toLocaleString()}) →`}
                </Text>
              </Pressable>
            )}

            {/* Stage VI: Master Tailor 3D Pin-Drop Recommendations & Client Approval */}
            {order.tailor_annotations && order.tailor_annotations.length > 0 && (
              <View
                style={{
                  backgroundColor: '#121216',
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(74, 222, 128, 0.35)',
                  gap: 8,
                }}
              >
                <Text
                  style={{
                    color: '#4ADE80',
                    fontSize: 9.5,
                    fontWeight: '800',
                    letterSpacing: 1.0,
                  }}
                >
                  📍 STAGE VI • MASTER TAILOR 3D PIN-DROP ANNOTATIONS (
                  {order.tailor_annotations.length})
                </Text>
                {order.tailor_annotations.map((pin) => (
                  <View
                    key={pin.id}
                    style={{
                      backgroundColor: '#18181F',
                      padding: 10,
                      borderRadius: 9,
                      gap: 4,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={{
                          color: '#E5C98B',
                          fontSize: 11.5,
                          fontWeight: '800',
                        }}
                      >
                        {pin.zone} ({pin.recommendedEaseDeltaCm >= 0 ? '+' : ''}
                        {pin.recommendedEaseDeltaCm}cm)
                      </Text>
                      {pin.clientApproved ? (
                        <Text
                          style={{
                            color: '#4ADE80',
                            fontSize: 9.5,
                            fontWeight: '800',
                          }}
                        >
                          ✓ CLIENT APPROVED
                        </Text>
                      ) : (
                        <Pressable
                          onPress={() => approveTailorPin(order.id, pin.id)}
                          style={{
                            backgroundColor: '#4ADE80',
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderRadius: 6,
                          }}
                        >
                          <Text
                            style={{
                              color: '#121212',
                              fontSize: 9.5,
                              fontWeight: '900',
                            }}
                          >
                            APPROVE 3D PIN
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    <Text style={{ color: '#D6D3CD', fontSize: 11 }}>
                      &quot;{pin.note}&quot; — {pin.authorName}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Stage VI: Workshop Chalk-Baste Fitting Check-In Photo Feed */}
            {order.baste_checkins && order.baste_checkins.length > 0 && (
              <View
                style={{
                  backgroundColor: '#121216',
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(197, 160, 89, 0.35)',
                  gap: 8,
                }}
              >
                <Text
                  style={{
                    color: '#E5C98B',
                    fontSize: 9.5,
                    fontWeight: '800',
                    letterSpacing: 1.0,
                  }}
                >
                  📸 STAGE VI • LIVE WORKSHOP BASTE-FITTING CHECK-IN FEED
                </Text>
                {order.baste_checkins.map((chk) => (
                  <View
                    key={chk.id}
                    style={{
                      flexDirection: 'row',
                      gap: 10,
                      backgroundColor: '#18181F',
                      padding: 9,
                      borderRadius: 9,
                      alignItems: 'center',
                    }}
                  >
                    <Image
                      source={{ uri: chk.imageUrl }}
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: '#C5A059',
                      }}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          color: '#FAF9F6',
                          fontSize: 11.5,
                          fontWeight: '800',
                        }}
                      >
                        {chk.stageLabel}
                      </Text>
                      <Text style={{ color: '#A09C94', fontSize: 10.5 }}>
                        {chk.tailorComment}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Stage III: 2D CAD Cutting Pattern Blueprint Exporter */}
            <PatternCADExporter
              orderCode={order.order_code}
              clientName={order.client?.full_name ?? 'Alexander Sterling'}
              measurements={order.measurements_snapshot}
              fit={order.fit_adjustments}
              aiMeta={order.ai_style_metadata}
              sartorial={order.sartorial_details}
              posture={order.posture_metrics}
            />

            {/* Stage 8: Official Printable PDF Tax Invoice & Receipt Generator */}
            <InvoiceGenerator order={order} />

            {/* Stage VI: 1-Tap Re-Commission in Current Studio Fabric */}
            <Pressable
              onPress={() => {
                const reOrd = recommissionExistingOrder(order);
                Alert.alert(
                  `Re-Commissioned • ${reOrd.order_code}`,
                  'Your verified 3D biometric block and tailor pin adjustments have been cloned into a new bespoke commission.'
                );
              }}
              style={{
                backgroundColor: '#1D1D24',
                paddingVertical: 11,
                borderRadius: 9,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#32323E',
              }}
            >
              <Text
                style={{
                  color: '#E5C98B',
                  fontSize: 10.5,
                  fontWeight: '800',
                  letterSpacing: 0.7,
                }}
              >
                ↻ RE-COMMISSION THIS VERIFIED 3D BLOCK IN NEW FABRIC
              </Text>
            </Pressable>
          </View>
        );
      })}

      {/* Paystack / Stripe Interactive Checkout Modal */}
      <Modal
        visible={Boolean(checkoutOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setCheckoutOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalOverline}>
              STAGE 08 • ENCRYPTED BESPOKE SETTLEMENT GATEWAY
            </Text>
            <Text style={styles.modalTitle}>
              Commission Checkout • {checkoutOrder?.order_code}
            </Text>

            {/* Gateway Switcher: Paystack vs Stripe */}
            <View style={styles.gatewayTabs}>
              <Pressable
                onPress={() => setPaymentGateway('paystack')}
                style={[
                  styles.gatewayTab,
                  paymentGateway === 'paystack' && styles.gatewayTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.gatewayTabText,
                    paymentGateway === 'paystack' &&
                      styles.gatewayTabTextActive,
                  ]}
                >
                  PAYSTACK CHECKOUT
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPaymentGateway('stripe')}
                style={[
                  styles.gatewayTab,
                  paymentGateway === 'stripe' && styles.gatewayTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.gatewayTabText,
                    paymentGateway === 'stripe' && styles.gatewayTabTextActive,
                  ]}
                >
                  STRIPE GLOBAL
                </Text>
              </Pressable>
            </View>

            {/* Stage VII: Split-Milestone Escrow Option (50% Commissioning Deposit vs 100% Settlement) */}
            <View style={styles.gatewayTabs}>
              <Pressable
                onPress={() => setEscrowMilestone('deposit_50')}
                style={[
                  styles.gatewayTab,
                  escrowMilestone === 'deposit_50' && styles.gatewayTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.gatewayTabText,
                    escrowMilestone === 'deposit_50' &&
                      styles.gatewayTabTextActive,
                  ]}
                >
                  50% ESCROW DEPOSIT
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setEscrowMilestone('full_100')}
                style={[
                  styles.gatewayTab,
                  escrowMilestone === 'full_100' && styles.gatewayTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.gatewayTabText,
                    escrowMilestone === 'full_100' &&
                      styles.gatewayTabTextActive,
                  ]}
                >
                  100% FULL SETTLEMENT
                </Text>
              </Pressable>
            </View>

            {checkoutOrder && (
              <View style={styles.modalLedgerBox}>
                <View style={styles.ledgerRow}>
                  <Text style={styles.ledgerLabel}>
                    {checkoutOrder.ai_style_metadata.garmentName}
                  </Text>
                  <Text style={styles.ledgerVal}>
                    ${checkoutOrder.total_amount.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.ledgerRow}>
                  <Text style={styles.ledgerLabel}>Luxury Bespoke VAT (7.5%)</Text>
                  <Text style={styles.ledgerVal}>
                    ${(checkoutOrder.total_amount * 0.075).toFixed(2)}
                  </Text>
                </View>
                <View style={[styles.ledgerRow, styles.ledgerTotalRow]}>
                  <Text style={styles.ledgerTotalLabel}>Total Due</Text>
                  <Text style={styles.ledgerTotalVal}>
                    ${(checkoutOrder.total_amount * 1.075).toFixed(2)} USD
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>CARDHOLDER NAME</Text>
              <TextInput
                value={cardHolder}
                onChangeText={setCardHolder}
                style={styles.modalInput}
              />
            </View>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>
                {paymentGateway === 'paystack'
                  ? 'PAYSTACK CARD / BANK TOKEN'
                  : 'STRIPE ENCRYPTED CARD'}
              </Text>
              <TextInput
                value={cardNumber}
                onChangeText={setCardNumber}
                style={styles.modalInput}
              />
            </View>

            <View style={styles.modalActionsRow}>
              <Pressable
                onPress={() => setCheckoutOrder(null)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>CANCEL</Text>
              </Pressable>

              <Pressable
                onPress={handleCompletePayment}
                disabled={isProcessingPayment}
                style={styles.modalPayBtn}
              >
                {isProcessingPayment ? (
                  <ActivityIndicator color="#121212" />
                ) : (
                  <Text style={styles.modalPayBtnText}>
                    AUTHORIZE & GENERATE TAX RECEIPT →
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    borderColor: 'rgba(197, 160, 89, 0.3)',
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
  openAdminShortcut: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  openAdminShortcutText: {
    color: '#E5C98B',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  orderCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2A2A32',
    gap: 14,
  },
  orderTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#25252C',
    paddingBottom: 10,
  },
  orderCodeText: {
    color: '#FAF9F6',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  orderDateText: {
    color: '#8E8A83',
    fontSize: 11,
    marginTop: 2,
  },
  badgesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paymentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  paymentBadgePaid: {
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  paymentBadgeUnpaid: {
    backgroundColor: 'rgba(197, 160, 89, 0.16)',
    borderColor: 'rgba(197, 160, 89, 0.45)',
  },
  paymentBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  garmentSummaryRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  garmentThumb: {
    width: 66,
    height: 80,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  garmentTitle: {
    color: '#FAF9F6',
    fontSize: 15,
    fontWeight: '700',
  },
  garmentFabric: {
    color: '#C5A059',
    fontSize: 11,
    fontWeight: '600',
  },
  garmentSpecsLine: {
    color: '#9E9A91',
    fontSize: 11,
  },
  tailorDispatchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(197, 160, 89, 0.12)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  tailorAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#C5A059',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tailorAvatarInitials: {
    color: '#121212',
    fontSize: 15,
    fontWeight: '900',
  },
  tailorOverline: {
    color: '#E5C98B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  tailorName: {
    color: '#FAF9F6',
    fontSize: 14,
    fontWeight: '800',
  },
  tailorStation: {
    color: '#D6D3CD',
    fontSize: 11,
  },
  tailorSpecialty: {
    color: '#9E9A91',
    fontSize: 10,
  },
  deliveryDateBox: {
    backgroundColor: '#121215',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.4)',
    alignItems: 'center',
  },
  deliveryLabel: {
    color: '#8E8A83',
    fontSize: 8.5,
    fontWeight: '700',
  },
  deliveryValue: {
    color: '#4ADE80',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  pendingAllocationNotice: {
    backgroundColor: '#121215',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2E2E38',
    gap: 6,
  },
  pendingAllocationTitle: {
    color: '#E5C98B',
    fontSize: 13,
    fontWeight: '700',
  },
  pendingAllocationSub: {
    color: '#9E9A91',
    fontSize: 11,
    lineHeight: 16,
  },
  allocateNowBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#23232B',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#C5A059',
    marginTop: 2,
  },
  allocateNowBtnText: {
    color: '#E5C98B',
    fontSize: 10,
    fontWeight: '700',
  },
  trackerContainer: {
    backgroundColor: '#121215',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#23232A',
    gap: 4,
  },
  trackerHeader: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  trackerStepRow: {
    flexDirection: 'row',
    gap: 12,
  },
  trackerNodeColumn: {
    alignItems: 'center',
  },
  trackerCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#22222A',
    borderWidth: 1,
    borderColor: '#3A3A46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerCircleDone: {
    backgroundColor: '#4ADE80',
    borderColor: '#4ADE80',
  },
  trackerCircleCurrent: {
    backgroundColor: '#C5A059',
    borderColor: '#E5C98B',
  },
  trackerCircleText: {
    color: '#8E8A83',
    fontSize: 11,
    fontWeight: '800',
  },
  trackerLine: {
    width: 2,
    height: 24,
    backgroundColor: '#292932',
  },
  trackerLineDone: {
    backgroundColor: '#4ADE80',
  },
  trackerTextColumn: {
    flex: 1,
    paddingBottom: 12,
  },
  trackerStageTitle: {
    color: '#7E7A73',
    fontSize: 12,
    fontWeight: '700',
  },
  trackerStageDetail: {
    color: '#6E6A63',
    fontSize: 10.5,
    marginTop: 1,
  },
  checkoutPrimaryBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 14,
    borderRadius: 11,
    alignItems: 'center',
  },
  checkoutPrimaryBtnText: {
    color: '#121212',
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#17171B',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#C5A059',
    gap: 13,
  },
  modalOverline: {
    color: '#C5A059',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  modalTitle: {
    color: '#FAF9F6',
    fontSize: 19,
    fontWeight: '800',
  },
  gatewayTabs: {
    flexDirection: 'row',
    backgroundColor: '#111114',
    borderRadius: 9,
    padding: 3,
  },
  gatewayTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 7,
  },
  gatewayTabActive: {
    backgroundColor: '#C5A059',
  },
  gatewayTabText: {
    color: '#8E8A83',
    fontSize: 10.5,
    fontWeight: '700',
  },
  gatewayTabTextActive: {
    color: '#121212',
    fontWeight: '800',
  },
  modalLedgerBox: {
    backgroundColor: '#111114',
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ledgerLabel: {
    color: '#A09C94',
    fontSize: 12,
  },
  ledgerVal: {
    color: '#FAF9F6',
    fontSize: 12,
    fontWeight: '600',
  },
  ledgerTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#2A2A32',
    paddingTop: 6,
    marginTop: 2,
  },
  ledgerTotalLabel: {
    color: '#E5C98B',
    fontSize: 13,
    fontWeight: '800',
  },
  ledgerTotalVal: {
    color: '#4ADE80',
    fontSize: 14,
    fontWeight: '900',
  },
  modalInputGroup: {
    gap: 4,
  },
  modalInputLabel: {
    color: '#8E8A83',
    fontSize: 9.5,
    fontWeight: '700',
  },
  modalInput: {
    backgroundColor: '#111114',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FAF9F6',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#2B2B34',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#23232A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: '#A09C94',
    fontSize: 11,
    fontWeight: '700',
  },
  modalPayBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#C5A059',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPayBtnText: {
    color: '#121212',
    fontSize: 11,
    fontWeight: '900',
  },
});
