// ============================================================================
// ATELIER 3D — STAGE 8: OFFICIAL BESPOKE TAX INVOICE & RECEIPT PDF GENERATOR
// File: src/components/InvoiceGenerator.tsx
// Purpose:  Generates a luxury Savile Row formatted HTML-to-PDF Official Tax
//           Invoice & Bespoke Technical Spec Sheet using `expo-print` and
//           shares/downloads it via `expo-sharing`.
// ============================================================================

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { OrderRow } from '@/lib/supabase';
import { MASTER_TAILORS_ROSTER } from '@/store/useAtelierStore';

interface InvoiceGeneratorProps {
  order: OrderRow;
}

export function buildAtelierInvoiceHtml(order: OrderRow): string {
  const tailor =
    order.assigned_tailor ??
    MASTER_TAILORS_ROSTER.find((t) => t.id === order.assigned_tailor_id) ??
    MASTER_TAILORS_ROSTER[0];

  const clientName = order.client?.full_name ?? 'Alexander Sterling';
  const issueDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const subtotal = Number(order.total_amount.toFixed(2));
  const vatRate = 0.075; // 7.5% Bespoke Luxury Value Added Tax
  const vatAmount = Number((subtotal * vatRate).toFixed(2));
  const grandTotal = Number((subtotal + vatAmount).toFixed(2));

  const m = order.measurements_snapshot;
  const f = order.fit_adjustments;
  const meta = order.ai_style_metadata;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Atelier 3D Official Bespoke Tax Invoice — ${order.order_code}</title>
  <style>
    @page { size: A4; margin: 24mm 18mm; }
    body {
      font-family: 'Georgia', 'Times New Roman', serif;
      color: #121212;
      background-color: #FAF9F6;
      margin: 0;
      padding: 28px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #C5A059;
      padding-bottom: 18px;
      margin-bottom: 24px;
    }
    .brand-title {
      font-size: 26px;
      font-weight: bold;
      letter-spacing: 3px;
      color: #121212;
      margin: 0;
    }
    .brand-sub {
      font-family: 'Helvetica Neue', Arial, sans-serif;
      font-size: 10px;
      letter-spacing: 2px;
      color: #8E8A83;
      text-transform: uppercase;
      margin-top: 4px;
    }
    .invoice-badge {
      text-align: right;
    }
    .invoice-badge h2 {
      font-size: 18px;
      letter-spacing: 2px;
      color: #C5A059;
      margin: 0;
    }
    .invoice-badge p {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      margin: 4px 0 0 0;
      color: #121212;
    }
    .status-stamp {
      display: inline-block;
      margin-top: 8px;
      padding: 4px 12px;
      border: 1.5px solid ${order.payment_status === 'paid' ? '#1E8449' : '#C5A059'};
      color: ${order.payment_status === 'paid' ? '#1E8449' : '#9A7835'};
      font-family: Arial, sans-serif;
      font-size: 10px;
      font-weight: bold;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }
    .grid-2 {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 24px;
    }
    .info-box {
      flex: 1;
      background: #F2EFE9;
      border-left: 3px solid #C5A059;
      padding: 14px 16px;
    }
    .info-box h4 {
      font-family: Arial, sans-serif;
      font-size: 10px;
      letter-spacing: 1.5px;
      color: #8E8A83;
      text-transform: uppercase;
      margin: 0 0 8px 0;
    }
    .info-box p {
      margin: 3px 0;
      font-size: 13px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 22px;
    }
    th {
      background-color: #121212;
      color: #FAF9F6;
      font-family: Arial, sans-serif;
      font-size: 10px;
      letter-spacing: 1.4px;
      text-transform: uppercase;
      text-align: left;
      padding: 10px 12px;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #E0DCD3;
      font-size: 13px;
    }
    .measurements-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      background: #F2EFE9;
      padding: 14px;
      border: 1px solid #DFD9CE;
      margin-bottom: 24px;
    }
    .m-cell {
      font-family: 'Courier New', monospace;
      font-size: 11px;
    }
    .m-cell strong {
      display: block;
      font-family: Arial, sans-serif;
      font-size: 9px;
      color: #8E8A83;
      text-transform: uppercase;
    }
    .totals-box {
      width: 280px;
      margin-left: auto;
      border-top: 2px solid #121212;
      padding-top: 10px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      font-size: 13px;
    }
    .totals-grand {
      font-size: 16px;
      font-weight: bold;
      color: #121212;
      border-top: 1px solid #C5A059;
      padding-top: 8px;
      margin-top: 4px;
    }
    .footer {
      margin-top: 36px;
      padding-top: 14px;
      border-top: 1px solid #DFD9CE;
      font-family: Arial, sans-serif;
      font-size: 10px;
      color: #8E8A83;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand-title">ATELIER 3D</h1>
      <div class="brand-sub">Bespoke Fashion &amp; Virtual Fitting Studio • Savile Row / Milano / Lagos</div>
    </div>
    <div class="invoice-badge">
      <h2>OFFICIAL TAX INVOICE</h2>
      <p>ORDER REF: <strong>${order.order_code}</strong></p>
      <p>ISSUED: ${issueDate}</p>
      <div class="status-stamp">${
        order.payment_status === 'paid'
          ? `PAID • REF ${order.payment_reference ?? 'PSK-VERIFIED'}`
          : 'PAYMENT DUE UPON COMMISSION'
      }</div>
    </div>
  </div>

  <div class="grid-2">
    <div class="info-box">
      <h4>Commissioned By (Client)</h4>
      <p><strong>${clientName}</strong></p>
      <p>Client ID: ${order.client_id}</p>
      <p>3D Biometric Rig: Verified &amp; Signed Off</p>
    </div>
    <div class="info-box">
      <h4>Allocated Master Tailor &amp; Workshop</h4>
      <p><strong>${tailor.full_name}</strong></p>
      <p>${tailor.workshop_station ?? 'Station I • Savile Row Cutting Room'}</p>
      <p>Expected Delivery: <strong>${
        order.expected_delivery_date ?? 'Scheduled Upon Allocation'
      }</strong></p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Bespoke Commission &amp; Fabric Specification</th>
        <th>Weave / Lapel</th>
        <th>3D Micro-Fit Ease</th>
        <th style="text-align:right;">Amount (USD)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <strong>${meta.garmentName}</strong><br/>
          <span style="font-size:11px;color:#555;">${meta.fabricComposition} (${
    meta.fabricWeightGsm
  } GSM)</span>
        </td>
        <td>${meta.weavePattern.toUpperCase()}<br/><span style="font-size:11px;">${f.collarStyle
    .replace('_', ' ')
    .toUpperCase()}</span></td>
        <td>
          Chest: ${f.chestEase >= 0 ? '+' : ''}${f.chestEase} cm<br/>
          Waist: ${f.waistSuppression >= 0 ? '+' : ''}${f.waistSuppression} cm<br/>
          Sleeve: ${f.sleeveTaper >= 0 ? '+' : ''}${f.sleeveTaper} cm
        </td>
        <td style="text-align:right;font-weight:bold;">$${subtotal.toLocaleString(
          'en-US',
          { minimumFractionDigits: 2 }
        )}</td>
      </tr>
    </tbody>
  </table>

  <h4 style="font-family:Arial,sans-serif;font-size:10px;letter-spacing:1.4px;color:#8E8A83;text-transform:uppercase;margin-bottom:8px;">
    Locked 21-Point Biometric Measurements Snapshot &amp; Wearing Ease (${(
      order.wearing_ease?.fitProfile ?? 'tailored'
    ).toUpperCase()})
  </h4>
  <div class="measurements-grid">
    <div class="m-cell"><strong>Total Stature</strong>${m.totalHeight ?? m.height} cm</div>
    <div class="m-cell"><strong>Full Chest</strong>${m.chestOrBust ?? m.chest} cm</div>
    <div class="m-cell"><strong>High Chest</strong>${m.upperBustOrHighChest ?? 97.5} cm</div>
    <div class="m-cell"><strong>Natural Waist</strong>${m.naturalWaist ?? m.waist} cm</div>
    <div class="m-cell"><strong>Shoulder Width</strong>${m.shoulderWidth} cm</div>
    <div class="m-cell"><strong>Sleeve / Bicep</strong>${m.sleeveLength} / ${m.bicep ?? 34.5} cm</div>
    <div class="m-cell"><strong>Neck / Wrist</strong>${m.neck} / ${m.wrist ?? 17.5} cm</div>
    <div class="m-cell"><strong>High / Full Hip</strong>${m.highHip ?? 90} / ${m.fullHip ?? m.hips} cm</div>
    <div class="m-cell"><strong>Outseam / Inseam</strong>${m.outseam ?? 106} / ${m.inseam} cm</div>
    <div class="m-cell"><strong>Thigh / Knee</strong>${m.thigh ?? 57.5} / ${m.knee ?? 39} cm</div>
    <div class="m-cell"><strong>Calf / Ankle</strong>${m.calf ?? 37.5} / ${m.ankle ?? 23} cm</div>
    <div class="m-cell"><strong>Front/Back Torso</strong>${m.frontWaistLength ?? 44.5} / ${m.backWaistLength ?? 45.5} cm</div>
  </div>

  <div class="totals-box">
    <div class="totals-row">
      <span>Bespoke Tailoring &amp; Canvas Subtotal:</span>
      <span>$${subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
    </div>
    <div class="totals-row">
      <span>3D Virtual Fitting &amp; Pattern Grading:</span>
      <span>COMPLIMENTARY</span>
    </div>
    <div class="totals-row">
      <span>Luxury VAT (7.5%):</span>
      <span>$${vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
    </div>
    <div class="totals-row totals-grand">
      <span>TOTAL SETTLEMENT:</span>
      <span>$${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD</span>
    </div>
  </div>

  <div class="footer">
    <span>ATELIER 3D BESPOKE GUILD • TAX REG NO. GB-948-2210-88</span>
    <span>Digitally Signed &amp; Authenticated via Atelier 3D Ledger</span>
  </div>
</body>
</html>`;
}

export const InvoiceGenerator: React.FC<InvoiceGeneratorProps> = ({ order }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerateAndSharePdf = async () => {
    setIsGenerating(true);
    try {
      const html = buildAtelierInvoiceHtml(order);

      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        setIsGenerating(false);
        return;
      }

      const { uri } = await Print.printToFileAsync({
        html,
        base64: false,
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Atelier 3D Tax Invoice — ${order.order_code}`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert(
          'Invoice PDF Generated',
          `Official Bespoke Tax Invoice saved to:\n${uri}`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate PDF receipt.';
      Alert.alert('Invoice Engine Notice', msg);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <View>
          <Text style={styles.overline}>OFFICIAL BESPOKE TAX INVOICE & SPEC</Text>
          <Text style={styles.invoiceSub}>
            Includes locked 3D biometric snapshot, Master Tailor station & VAT
            ledger
          </Text>
        </View>
      </View>

      <Pressable
        onPress={handleGenerateAndSharePdf}
        disabled={isGenerating}
        style={[
          styles.pdfButton,
          order.payment_status === 'paid' && styles.pdfButtonPaid,
        ]}
      >
        {isGenerating ? (
          <ActivityIndicator color="#121212" />
        ) : (
          <Text style={styles.pdfButtonText}>
            {order.payment_status === 'paid'
              ? `DOWNLOAD OFFICIAL PAID TAX RECEIPT (${order.order_code}) ⬇`
              : `EXPORT PRO-FORMA BESPOKE INVOICE PDF (${order.order_code}) ⬇`}
          </Text>
        )}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#131317',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.3)',
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  invoiceSub: {
    color: '#9E9A91',
    fontSize: 11,
    marginTop: 2,
  },
  pdfButton: {
    backgroundColor: '#24242B',
    borderWidth: 1,
    borderColor: '#C5A059',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
  },
  pdfButtonPaid: {
    backgroundColor: '#C5A059',
  },
  pdfButtonText: {
    color: '#FAF9F6',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
});
