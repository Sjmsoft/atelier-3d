// ============================================================================
// ATELIER 3D — ULTRA-CLEAN 3D MANNEQUIN & GARMENT VIEWPORT (V6 UX OVERHAUL)
// File: src/components/Mannequin3DViewer.tsx
// Mobile & Desktop UX Redesign:
//   - Zero Visual Clutter: Replaced the 4 stacked toolbars and bulky text boxes
//     with a spacious 3D canvas framed by minimal, translucent floating pills.
//   - Top Floating Bar: Live Active Dimension Readout Pill (left) + Layer Mode
//     Cycle Pill (`Garment` / `Bare Body` / `X-Ray`) & `360°` Auto-Orbit (right).
//   - Bottom Floating Dock: Compact Camera Angle Pills (`Front`, `3/4`, `Side`,
//     `Back`, `Collar`) + `Heatmap`, `Seams`, and `Pins` icon chips.
//   - Works 100% natively on Mobile Expo Go (60 FPS HTML5 Canvas 3D Projection)
//     and Desktop/Web (`THREE.WebGLRenderer`).
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as THREE from 'three';
import { WebView } from 'react-native-webview';
import {
  CameraPreset,
  computeTensionZones,
  convertFromCm,
  useAtelierStore,
} from '@/store/useAtelierStore';
import {
  AIStyleMetadata,
  BiometricMeasurements,
  FitAdjustments,
  SartorialDetails,
  Tailor3DPinAnnotation,
  WearingEase,
  WeavePattern,
} from '@/lib/supabase';
import { mapBiometricsTo3DRig } from '@/utils/biometricTo3D';

export type AvatarDisplayMode = 'garment_on_avatar' | 'bare_mannequin' | 'xray_fit';

interface Mannequin3DViewerProps {
  height?: number;
  compact?: boolean;
  onToggleExpand?: () => void;
  isExpanded?: boolean;
}

const CAMERA_PRESET_TARGETS: Record<
  CameraPreset,
  { azimuth: number; polar: number; distance: number; targetY: number; shortLabel: string }
> = {
  front: { azimuth: 0, polar: 0.06, distance: 3.1, targetY: 0.12, shortLabel: 'Front' },
  three_quarter: { azimuth: 0.48, polar: 0.11, distance: 3.05, targetY: 0.12, shortLabel: '3/4' },
  side: { azimuth: Math.PI / 2, polar: 0.06, distance: 3.15, targetY: 0.12, shortLabel: 'Side' },
  back: { azimuth: Math.PI, polar: 0.06, distance: 3.1, targetY: 0.12, shortLabel: 'Back' },
  collar_closeup: {
    azimuth: 0.22,
    polar: 0.16,
    distance: 1.52,
    targetY: 0.56,
    shortLabel: 'Collar',
  },
};

const MEASUREMENT_RING_Y_POSITIONS: Record<keyof BiometricMeasurements, number> = {
  neck: 0.78,
  shoulderWidth: 0.67,
  chestOrBust: 0.48,
  upperBustOrHighChest: 0.56,
  naturalWaist: 0.14,
  sleeveLength: 0.34,
  bicep: 0.44,
  wrist: 0.04,
  highHip: -0.06,
  fullHip: -0.22,
  outseam: -0.45,
  inseam: -0.62,
  thigh: -0.38,
  knee: -0.64,
  calf: -0.78,
  ankle: -0.9,
  frontWaistLength: 0.32,
  backWaistLength: 0.32,
  bustApexSpan: 0.48,
  crotchDepth: -0.26,
  totalHeight: 0.22,
  height: 0.22,
  chest: 0.48,
  waist: 0.14,
  hips: -0.22,
};

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = (hex || '#1B2432').replace('#', '').trim();
  const num = parseInt(clean.length === 6 ? clean : '1B2432', 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return [
    Number.isNaN(r) ? 27 : r,
    Number.isNaN(g) ? 36 : g,
    Number.isNaN(b) ? 50 : b,
  ];
}

function createProceduralWeaveDataTexture(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  pattern: WeavePattern
): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const [r1, g1, b1] = hexToRgbTuple(primaryHex);
  const [r2, g2, b2] = hexToRgbTuple(secondaryHex);
  const [ra, ga, ba] = hexToRgbTuple(accentHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let r = r1;
      let g = g1;
      let b = b1;

      if (pattern === 'pinstripe') {
        if (x % 16 === 0) {
          if (y % 4 !== 0) {
            r = Math.min(255, Math.round(ra * 0.8 + r1 * 0.2));
            g = Math.min(255, Math.round(ga * 0.8 + g1 * 0.2));
            b = Math.min(255, Math.round(ba * 0.8 + b1 * 0.2));
          }
        } else if ((x + y) % 4 === 0) {
          r = r2;
          g = g2;
          b = b2;
        }
      } else if (pattern === 'herringbone') {
        const zig = Math.floor(x / 8) % 2 === 0 ? (x + y) % 8 : (x - y + 128) % 8;
        if (zig < 3) {
          r = r2;
          g = g2;
          b = b2;
        }
      } else if (pattern === 'houndstooth') {
        const bx = x % 16;
        const by = y % 16;
        const inCheck = (bx < 8 && by < 8) || (bx >= 8 && by >= 8 && (bx + by) % 4 < 2);
        if (inCheck) {
          r = r2;
          g = g2;
          b = b2;
        }
      } else {
        if ((x + y * 2) % 5 < 2) {
          r = r2;
          g = g2;
          b = b2;
        }
      }

      const grain = ((x * 17 + y * 31) % 9) - 4;
      data[idx] = Math.max(0, Math.min(255, r + grain));
      data[idx + 1] = Math.max(0, Math.min(255, g + grain));
      data[idx + 2] = Math.max(0, Math.min(255, b + grain));
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 7);
  texture.needsUpdate = true;
  return texture;
}

function strainToHeatmapRgb(strain: number): [number, number, number] {
  const clamped = Math.max(-1, Math.min(1, strain));
  if (clamped >= 0) {
    const t = clamped;
    return [0.16 + t * (0.94 - 0.16), 0.78 + t * (0.24 - 0.78), 0.48 + t * (0.24 - 0.48)];
  }
  const t = -clamped;
  return [0.16 + t * (0.22 - 0.16), 0.78 + t * (0.48 - 0.78), 0.48 + t * (0.94 - 0.48)];
}

function morphAnatomicalCylinder(
  geometry: THREE.BufferGeometry,
  measurements: BiometricMeasurements,
  fit: FitAdjustments,
  aiMeta: AIStyleMetadata,
  isGarmentLayer: boolean,
  heatmapActive: boolean,
  wearingEase?: WearingEase
) {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  let colorAttr = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;

  if (!colorAttr || colorAttr.count !== posAttr.count) {
    const colors = new Float32Array(posAttr.count * 3);
    colorAttr = new THREE.BufferAttribute(colors, 3);
    geometry.setAttribute('color', colorAttr);
  }

  const rig = mapBiometricsTo3DRig(measurements, wearingEase, fit);
  const chestScale = rig.fullChestScale;
  const highChestScale = rig.highChestScale;
  const waistScale = rig.waistScale;
  const highHipScale = rig.highHipScale;
  const hipScale = rig.fullHipScale;
  const shoulderScale = rig.shoulderSpanScale;

  const silhouetteLengthBonus =
    !isGarmentLayer
      ? 0
      : aiMeta.silhouette === 'overcoat'
      ? 0.34
      : aiMeta.silhouette === 'mandarin_tunic'
      ? 0.14
      : aiMeta.silhouette === 'double_breasted_suit'
      ? 0.05
      : 0.0;

  const wChest = (wearingEase?.chestEase ?? 4.5) - 2.5;
  const wWaist = (wearingEase?.waistEase ?? 3.0) - 2.0;
  const wHip = (wearingEase?.hipEase ?? 4.0) - 2.0;

  const easeChestOffset = isGarmentLayer
    ? 1.05 + (fit.chestEase + wChest) * 0.011
    : 1.0;
  const easeWaistOffset = isGarmentLayer
    ? 1.045 + (fit.waistSuppression + wWaist) * 0.013
    : 1.0;
  const easeHipOffset = isGarmentLayer
    ? 1.05 +
      ((fit.hipEase ?? fit.chestEase * 0.5) + wHip) * 0.008 +
      (aiMeta.silhouette === 'overcoat' ? 0.06 : 0)
    : 1.0;
  const easeShoulderOffset = isGarmentLayer
    ? 1.055 + (fit.chestEase + wChest) * 0.004
    : 1.0;

  const chestStrain = Math.max(-1, Math.min(1, (2.2 - (fit.chestEase + wChest * 0.5)) / 5.5));
  const waistStrain = Math.max(-1, Math.min(1, (-1.0 - (fit.waistSuppression + wWaist * 0.5)) / 4.5));
  const hipStrain = Math.max(
    -1,
    Math.min(
      1,
      (measurements.fullHip - measurements.chestOrBust) / 25 -
        ((fit.hipEase ?? fit.chestEase * 0.5) + wHip) * 0.08
    )
  );

  for (let i = 0; i < posAttr.count; i++) {
    const u = geometry.getAttribute('uv')?.getX(i) ?? 0;
    const v = geometry.getAttribute('uv')?.getY(i) ?? 0.5;

    const theta = u * Math.PI * 2;
    const baseHeight =
      (isGarmentLayer
        ? 1.06 + silhouetteLengthBonus + fit.garmentLengthOffset * 0.016
        : 1.02) * rig.torsoVerticalBalance;
    const y = (v - 0.5) * baseHeight - silhouetteLengthBonus * 0.42;

    let radiusMultiplier = 1.0;
    let localStrain = 0.0;

    if (v < 0.22) {
      const t = v / 0.22;
      const smooth = t * t * (3 - 2 * t);
      const rFullHip = 0.258 * hipScale * easeHipOffset;
      const rHighHip = 0.242 * highHipScale * easeHipOffset;
      radiusMultiplier = rFullHip + smooth * (rHighHip - rFullHip);
      localStrain = hipStrain;
    } else if (v < 0.44) {
      const t = (v - 0.22) / 0.22;
      const smooth = t * t * (3 - 2 * t);
      const rHighHip = 0.242 * highHipScale * easeHipOffset;
      const rWaist = 0.212 * waistScale * easeWaistOffset;
      radiusMultiplier = rHighHip + smooth * (rWaist - rHighHip);
      localStrain = hipStrain + smooth * (waistStrain - hipStrain);
    } else if (v < 0.74) {
      const t = (v - 0.44) / 0.3;
      const smooth = t * t * (3 - 2 * t);
      const rWaist = 0.212 * waistScale * easeWaistOffset;
      const rChest = 0.278 * chestScale * easeChestOffset;
      radiusMultiplier = rWaist + smooth * (rChest - rWaist);
      localStrain = waistStrain + smooth * (chestStrain - waistStrain);
    } else if (v < 0.88) {
      const t = (v - 0.74) / 0.14;
      const smooth = t * t * (3 - 2 * t);
      const rChest = 0.278 * chestScale * easeChestOffset;
      const rHighChest = 0.272 * highChestScale * easeChestOffset;
      radiusMultiplier = rChest + smooth * (rHighChest - rChest);
      localStrain = chestStrain;
    } else {
      const t = (v - 0.88) / 0.12;
      const smooth = t * t * (3 - 2 * t);
      const rHighChest = 0.272 * highChestScale * easeChestOffset;
      const rShoulder = 0.298 * shoulderScale * easeShoulderOffset;
      radiusMultiplier = rHighChest + smooth * (rShoulder - rHighChest);
      localStrain = chestStrain * (1 - smooth * 0.3);
    }

    const lateralWidth = radiusMultiplier * (1.16 + (v > 0.75 ? 0.14 * shoulderScale : 0));
    const anteriorPosteriorDepth =
      radiusMultiplier * (0.82 + (v > 0.55 && v < 0.85 ? 0.065 * chestScale : 0));

    const frontCenterAngle = Math.abs(Math.sin(theta));
    const lapelFlare =
      isGarmentLayer && v > 0.52 && Math.cos(theta) > 0.72
        ? 0.016 * ((v - 0.52) / 0.48)
        : 0;

    const frontQuarterCutaway =
      isGarmentLayer &&
      aiMeta.silhouette === 'single_breasted_blazer' &&
      v < 0.18 &&
      Math.cos(theta) > 0.82
        ? -0.012 * (1 - v / 0.18)
        : 0;

    const clothFoldRipple =
      isGarmentLayer && v < 0.65
        ? Math.sin(theta * 6 + v * 9) *
          0.0045 *
          (1.15 - (aiMeta.drapeStiffness || 0.7)) *
          Math.max(0.2, 1 + fit.chestEase * 0.12)
        : 0;

    const x = Math.sin(theta) * (lateralWidth + clothFoldRipple);
    const z =
      Math.cos(theta) *
      (anteriorPosteriorDepth + lapelFlare + frontQuarterCutaway + clothFoldRipple);

    posAttr.setXYZ(i, x, y, z);

    if (heatmapActive && isGarmentLayer) {
      const seamFactor = frontCenterAngle < 0.35 ? 1.15 : 0.95;
      const [cr, cg, cb] = strainToHeatmapRgb(localStrain * seamFactor);
      colorAttr.setXYZ(i, cr, cg, cb);
    } else {
      colorAttr.setXYZ(i, 1, 1, 1);
    }
  }

  posAttr.needsUpdate = true;
  colorAttr.needsUpdate = true;
  geometry.computeVertexNormals();
}

function buildExpoGoOffline3DCanvasHtml(params: {
  measurements: BiometricMeasurements;
  wearingEase: WearingEase;
  fitAdjustments: FitAdjustments;
  aiStyleMetadata: AIStyleMetadata;
  sartorialDetails: SartorialDetails;
  tailorAnnotations: Tailor3DPinAnnotation[];
  activeMeasurementField: keyof BiometricMeasurements;
  ringY: number;
  showTensionHeatmap: boolean;
  showWireframeSeamView: boolean;
  showTailor3DPins: boolean;
  autoRotateMannequin: boolean;
  displayMode: AvatarDisplayMode;
  cameraPreset: CameraPreset;
}): string {
  const serialized = JSON.stringify(params);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0C0D11; touch-action: none; }
  canvas { width: 100%; height: 100%; display: block; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
  let state = ${serialized};
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');

  let width = window.innerWidth || 360;
  let height = window.innerHeight || 340;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    width = window.innerWidth || 360;
    height = window.innerHeight || 340;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const PRESETS = {
    front: { az: 0, pol: 0.08, zoom: 1.0, ty: 0.05 },
    three_quarter: { az: 0.48, pol: 0.12, zoom: 1.0, ty: 0.05 },
    side: { az: 1.57, pol: 0.08, zoom: 1.0, ty: 0.05 },
    back: { az: 3.14, pol: 0.08, zoom: 1.0, ty: 0.05 },
    collar_closeup: { az: 0.24, pol: 0.16, zoom: 1.75, ty: 0.42 }
  };

  let az = (PRESETS[state.cameraPreset] || PRESETS.three_quarter).az;
  let pol = (PRESETS[state.cameraPreset] || PRESETS.three_quarter).pol;
  let zoom = (PRESETS[state.cameraPreset] || PRESETS.three_quarter).zoom;
  let ty = (PRESETS[state.cameraPreset] || PRESETS.three_quarter).ty;

  let dragging = false;
  let lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    az -= (e.clientX - lx) * 0.012;
    pol = Math.max(-0.35, Math.min(0.65, pol + (e.clientY - ly) * 0.008));
    lx = e.clientX; ly = e.clientY;
  });

  function hexToRgb(hex) {
    const c = (hex || '#1B2432').replace('#', '');
    const n = parseInt(c.length === 6 ? c : '1B2432', 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function project(x, y, z) {
    const cosA = Math.cos(az), sinA = Math.sin(az);
    const cosP = Math.cos(pol), sinP = Math.sin(pol);
    const rx = x * cosA - z * sinA;
    const rz = x * sinA + z * cosA;
    const ry = (y - ty) * cosP - rz * sinP;
    const depth = (y - ty) * sinP + rz * cosP + 3.1;
    const fov = Math.min(width, height) * 0.74 * zoom;
    const scale = fov / Math.max(0.5, depth);
    return {
      sx: width * 0.5 + rx * scale,
      sy: height * 0.52 - ry * scale,
      depth: depth,
      scale: scale
    };
  }

  function strainColor(s) {
    const c = Math.max(-1, Math.min(1, s));
    if (c >= 0) {
      return [
        Math.round(41 + c * (240 - 41)),
        Math.round(199 + c * (61 - 199)),
        Math.round(122 + c * (61 - 122))
      ];
    }
    const t = -c;
    return [
      Math.round(41 + t * (56 - 41)),
      Math.round(199 + t * (123 - 199)),
      Math.round(122 + t * (240 - 122))
    ];
  }

  function draw() {
    requestAnimationFrame(draw);
    if (state.autoRotateMannequin && !dragging) {
      az += 0.006;
    }

    ctx.fillStyle = '#0C0D11';
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createRadialGradient(width*0.5, height*0.45, 20, width*0.5, height*0.5, width*0.65);
    grad.addColorStop(0, 'rgba(197, 160, 89, 0.14)');
    grad.addColorStop(1, 'rgba(12, 13, 17, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const m = state.measurements;
    const fit = state.fitAdjustments;
    const ease = state.wearingEase || { chestEase: 4.5, waistEase: 3.0, hipEase: 4.0 };
    const meta = state.aiStyleMetadata;

    const chestS = (m.chestOrBust || m.chest || 100) / 100;
    const highChestS = (m.upperBustOrHighChest || 97.5) / 97.5;
    const waistS = (m.naturalWaist || m.waist || 81) / 81;
    const highHipS = (m.highHip || 90) / 90;
    const hipS = (m.fullHip || m.hips || 96) / 96;
    const shoulderS = (m.shoulderWidth || 46.5) / 46.5;
    const heightS = (m.totalHeight || m.height || 179) / 179;
    const neckS = (m.neck || 39.5) / 39.5;
    const sleeveS = (m.sleeveLength || 64) / 64;
    const bicepS = (m.bicep || 34.5) / 34.5;
    const thighS = (m.thigh || 57.5) / 57.5;
    const inseamS = (m.inseam || 82) / 82;

    const wChest = (ease.chestEase - 2.5) + fit.chestEase;
    const wWaist = (ease.waistEase - 2.0) + fit.waistSuppression;
    const wHip = (ease.hipEase - 2.0) + (fit.hipEase || 1.5);

    ctx.strokeStyle = 'rgba(197, 160, 89, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = project(Math.sin(a) * 0.56, -0.92, Math.cos(a) * 0.56);
      if (i === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();

    const legCols = 14, legRows = 10;
    for (let side of [-1, 1]) {
      const baseX = side * 0.135 * hipS;
      for (let r = 0; r < legRows; r++) {
        const v0 = r / legRows, v1 = (r + 1) / legRows;
        const y0 = -0.22 - v0 * 0.66 * inseamS;
        const y1 = -0.22 - v1 * 0.66 * inseamS;
        const rad0 = (0.105 * (1 - v0 * 0.25)) * thighS;
        const rad1 = (0.105 * (1 - v1 * 0.25)) * thighS;
        for (let c = 0; c < legCols; c++) {
          const a0 = (c / legCols) * Math.PI * 2;
          const a1 = ((c + 1) / legCols) * Math.PI * 2;
          if (Math.cos(a0 - az) < -0.15) continue;
          const p1 = project(baseX + Math.sin(a0)*rad0, y0, Math.cos(a0)*rad0);
          const p2 = project(baseX + Math.sin(a1)*rad0, y0, Math.cos(a1)*rad0);
          const p3 = project(baseX + Math.sin(a1)*rad1, y1, Math.cos(a1)*rad1);
          const p4 = project(baseX + Math.sin(a0)*rad1, y1, Math.cos(a0)*rad1);
          ctx.fillStyle = '#181A22';
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy);
          ctx.lineTo(p3.sx, p3.sy); ctx.lineTo(p4.sx, p4.sy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    function torsoRadius(v, isGarment) {
      const eC = isGarment ? 1.05 + wChest * 0.011 : 1.0;
      const eW = isGarment ? 1.045 + wWaist * 0.013 : 1.0;
      const eH = isGarment ? 1.05 + wHip * 0.009 : 1.0;
      const eS = isGarment ? 1.055 + wChest * 0.004 : 1.0;

      if (v < 0.22) {
        const t = v / 0.22;
        return (0.255 * hipS * eH) * (1 - t) + (0.24 * highHipS * eH) * t;
      } else if (v < 0.44) {
        const t = (v - 0.22) / 0.22;
        return (0.24 * highHipS * eH) * (1 - t) + (0.21 * waistS * eW) * t;
      } else if (v < 0.74) {
        const t = (v - 0.44) / 0.3;
        return (0.21 * waistS * eW) * (1 - t) + (0.278 * chestS * eC) * t;
      } else if (v < 0.88) {
        const t = (v - 0.74) / 0.14;
        return (0.278 * chestS * eC) * (1 - t) + (0.272 * highChestS * eC) * t;
      } else {
        const t = (v - 0.88) / 0.12;
        return (0.272 * highChestS * eC) * (1 - t) + (0.298 * shoulderS * eS) * t;
      }
    }

    const rows = 24, cols = 32;
    const faces = [];

    function pushTorsoLayer(isGarment) {
      const silBonus = !isGarment ? 0 : (meta.silhouette === 'overcoat' ? 0.28 : meta.silhouette === 'mandarin_tunic' ? 0.12 : 0);
      const totalH = (1.04 + silBonus + (isGarment ? fit.garmentLengthOffset * 0.015 : 0)) * (0.85 + (heightS - 0.85) * 0.6);

      const chestStrain = Math.max(-1, Math.min(1, (2.2 - wChest * 0.6) / 5.5));
      const waistStrain = Math.max(-1, Math.min(1, (-1.0 - wWaist * 0.6) / 4.5));
      const hipStrain = Math.max(-1, Math.min(1, (hipS - chestS) * 1.5 - wHip * 0.08));

      for (let r = 0; r < rows; r++) {
        const v0 = r / rows, v1 = (r + 1) / rows;
        const y0 = 0.22 + (v0 - 0.5) * totalH - silBonus * 0.38;
        const y1 = 0.22 + (v1 - 0.5) * totalH - silBonus * 0.38;
        const rad0 = torsoRadius(v0, isGarment);
        const rad1 = torsoRadius(v1, isGarment);

        const lat0 = rad0 * (1.16 + (v0 > 0.75 ? 0.14 * shoulderS : 0));
        const dep0 = rad0 * 0.84;
        const lat1 = rad1 * (1.16 + (v1 > 0.75 ? 0.14 * shoulderS : 0));
        const dep1 = rad1 * 0.84;

        const strain = v0 < 0.44 ? hipStrain + (v0/0.44)*(waistStrain - hipStrain) : waistStrain + ((v0-0.44)/0.56)*(chestStrain - waistStrain);

        for (let c = 0; c < cols; c++) {
          const a0 = (c / cols) * Math.PI * 2;
          const a1 = ((c + 1) / cols) * Math.PI * 2;
          const x00 = Math.sin(a0) * lat0, z00 = Math.cos(a0) * dep0;
          const x10 = Math.sin(a1) * lat0, z10 = Math.cos(a1) * dep0;
          const x11 = Math.sin(a1) * lat1, z11 = Math.cos(a1) * dep1;
          const x01 = Math.sin(a0) * lat1, z01 = Math.cos(a0) * dep1;

          const p1 = project(x00, y0, z00);
          const p2 = project(x10, y0, z10);
          const p3 = project(x11, y1, z11);
          const p4 = project(x01, y1, z01);

          const avgDepth = (p1.depth + p2.depth + p3.depth + p4.depth) * 0.25;
          const normalAngle = (a0 + a1) * 0.5 - az;
          const light = 0.52 + 0.48 * Math.max(-0.2, Math.cos(normalAngle - 0.45));

          faces.push({
            p1, p2, p3, p4,
            depth: avgDepth,
            isGarment,
            light,
            r, c,
            strain,
            aMid: (a0 + a1) * 0.5,
            vMid: (v0 + v1) * 0.5
          });
        }
      }
    }

    pushTorsoLayer(false);
    if (state.displayMode !== 'bare_mannequin') {
      pushTorsoLayer(true);
    }

    faces.sort((a, b) => b.depth - a.depth);

    const [pr, pg, pb] = hexToRgb(meta.dominantColorHex);
    const [sr, sg, sb] = hexToRgb(meta.secondaryColorHex);
    const [lr, lg, lb] = hexToRgb(state.sartorialDetails?.liningColorHex || meta.liningColorHex);

    for (let f of faces) {
      ctx.beginPath();
      ctx.moveTo(f.p1.sx, f.p1.sy);
      ctx.lineTo(f.p2.sx, f.p2.sy);
      ctx.lineTo(f.p3.sx, f.p3.sy);
      ctx.lineTo(f.p4.sx, f.p4.sy);
      ctx.closePath();

      if (!f.isGarment) {
        const mr = Math.round(217 * f.light);
        const mg = Math.round(207 * f.light);
        const mb = Math.round(193 * f.light);
        ctx.fillStyle = 'rgb(' + mr + ',' + mg + ',' + mb + ')';
        ctx.fill();
      } else {
        const alpha = state.displayMode === 'xray_fit' ? 0.55 : 1.0;
        let cr = pr, cg = pg, cb = pb;

        if (state.showTensionHeatmap) {
          const [hr, hg, hb] = strainColor(f.strain);
          cr = hr; cg = hg; cb = hb;
        } else if (state.sartorialDetails?.openJacketLiningView && Math.cos(f.aMid) > 0.7 && f.vMid < 0.72) {
          cr = lr; cg = lg; cb = lb;
        } else {
          const wp = meta.weavePattern;
          if (wp === 'pinstripe' && f.c % 2 === 0) {
            cr = Math.round(pr * 0.7 + lr * 0.3);
            cg = Math.round(pg * 0.7 + lg * 0.3);
            cb = Math.round(pb * 0.7 + lb * 0.3);
          } else if (wp === 'herringbone' && (f.r + f.c) % 2 === 0) {
            cr = sr; cg = sg; cb = sb;
          } else if (wp === 'houndstooth' && (f.r % 2 === 0 && f.c % 2 === 0)) {
            cr = sr; cg = sg; cb = sb;
          }
          if (f.vMid > 0.52 && Math.abs(Math.sin(f.aMid)) < 0.34 && Math.cos(f.aMid) > 0.65) {
            cr = sr; cg = sg; cb = sb;
          }
        }

        cr = Math.min(255, Math.round(cr * f.light));
        cg = Math.min(255, Math.round(cg * f.light));
        cb = Math.min(255, Math.round(cb * f.light));

        ctx.fillStyle = 'rgba(' + cr + ',' + cg + ',' + cb + ',' + alpha + ')';
        ctx.fill();

        if (state.showWireframeSeamView) {
          ctx.strokeStyle = 'rgba(197, 160, 89, 0.55)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    if (state.displayMode !== 'bare_mannequin') {
      const shSpan = 0.35 * shoulderS;
      const slLen = 0.58 * sleeveS;
      const slRad = 0.088 * bicepS * (1 + fit.sleeveTaper * 0.05);
      for (let side of [-1, 1]) {
        const sx0 = side * shSpan;
        const sx1 = side * (shSpan + 0.08);
        const pTop = project(sx0, 0.65, 0);
        const pBot = project(sx1, 0.65 - slLen, 0.02);
        ctx.strokeStyle = meta.dominantColorHex || '#1B2432';
        ctx.lineWidth = Math.max(12, slRad * pTop.scale * 1.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pTop.sx, pTop.sy);
        ctx.lineTo(pBot.sx, pBot.sy);
        ctx.stroke();

        if (state.showWireframeSeamView) {
          ctx.strokeStyle = 'rgba(197, 160, 89, 0.7)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    const pNeck = project(0, 0.82, 0);
    const pHead = project(0, 0.99, 0);
    ctx.strokeStyle = '#D9CFC1';
    ctx.lineWidth = Math.max(10, 0.13 * neckS * pNeck.scale);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(pNeck.sx, pNeck.sy + 10);
    ctx.lineTo(pNeck.sx, pNeck.sy - 10);
    ctx.stroke();

    ctx.fillStyle = '#D9CFC1';
    ctx.beginPath();
    ctx.ellipse(pHead.sx, pHead.sy, Math.max(10, 0.105 * pHead.scale), Math.max(13, 0.135 * pHead.scale), 0, 0, Math.PI * 2);
    ctx.fill();

    if (state.displayMode !== 'bare_mannequin' && Math.cos(az) > -0.2) {
      const btnColor = state.sartorialDetails?.buttonHardware === 'mother_of_pearl' ? '#EAE6DF' :
                       state.sartorialDetails?.buttonHardware === 'savile_dark_horn' ? '#3A2B22' : '#D4AF37';
      const depthZ = 0.25 * chestS;
      const btnCoords = [[-0.06, 0.32], [0.06, 0.32], [-0.055, 0.16], [0.055, 0.16], [-0.05, 0.0], [0.05, 0.0]];
      for (let [bx, by] of btnCoords) {
        const pb = project(bx, by, depthZ);
        ctx.fillStyle = btnColor;
        ctx.beginPath();
        ctx.arc(pb.sx, pb.sy, Math.max(2.5, 0.016 * pb.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const ringY = typeof state.ringY === 'number' ? state.ringY : 0.48;
    const normV = Math.max(0, Math.min(1, (ringY - 0.22) / 1.04 + 0.5));
    const ringRad = torsoRadius(normV, true) * 1.05;
    const pulse = 1 + Math.sin(Date.now() * 0.007) * 0.025;
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const rx = Math.sin(a) * ringRad * 1.18 * pulse;
      const rz = Math.cos(a) * ringRad * 0.88 * pulse;
      const pr = project(rx, ringY, rz);
      if (i === 0) ctx.moveTo(pr.sx, pr.sy); else ctx.lineTo(pr.sx, pr.sy);
    }
    ctx.stroke();

    if (state.showTailor3DPins && Array.isArray(state.tailorAnnotations)) {
      for (let pin of state.tailorAnnotations) {
        const [px, py, pz] = pin.position3D || [0.3, 0.6, 0.05];
        const pp = project(px, py, pz + 0.2);
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.arc(pp.sx, pp.sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#121212';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }
  draw();

  window.updateAtelierState = function(nextState) {
    const prevPreset = state.cameraPreset;
    state = nextState;
    if (nextState.cameraPreset && nextState.cameraPreset !== prevPreset && PRESETS[nextState.cameraPreset]) {
      az = PRESETS[nextState.cameraPreset].az;
      pol = PRESETS[nextState.cameraPreset].pol;
      zoom = PRESETS[nextState.cameraPreset].zoom;
      ty = PRESETS[nextState.cameraPreset].ty;
    }
  };
</script>
</body>
</html>`;
}

export const Mannequin3DViewer: React.FC<Mannequin3DViewerProps> = ({
  height = 330,
  onToggleExpand,
  isExpanded = false,
}) => {
  const measurements = useAtelierStore((s) => s.measurements);
  const wearingEase = useAtelierStore((s) => s.wearingEase);
  const sartorialDetails = useAtelierStore((s) => s.sartorialDetails);
  const tailorAnnotations = useAtelierStore((s) => s.tailorAnnotations);
  const showTailor3DPins = useAtelierStore((s) => s.showTailor3DPins);
  const toggleTailor3DPins = useAtelierStore((s) => s.toggleTailor3DPins);
  const unit = useAtelierStore((s) => s.unit);
  const activeMeasurementField = useAtelierStore((s) => s.activeMeasurementField);
  const fitAdjustments = useAtelierStore((s) => s.fitAdjustments);
  const aiStyleMetadata = useAtelierStore((s) => s.aiStyleMetadata);
  const referenceImageUri = useAtelierStore((s) => s.referenceImageUri);
  const showTensionHeatmap = useAtelierStore((s) => s.showTensionHeatmap);
  const showWireframeSeamView = useAtelierStore((s) => s.showWireframeSeamView);
  const autoRotateMannequin = useAtelierStore((s) => s.autoRotateMannequin);
  const cameraPreset = useAtelierStore((s) => s.cameraPreset);

  const toggleTensionHeatmap = useAtelierStore((s) => s.toggleTensionHeatmap);
  const toggleWireframeSeamView = useAtelierStore((s) => s.toggleWireframeSeamView);
  const toggleAutoRotate = useAtelierStore((s) => s.toggleAutoRotate);
  const setCameraPreset = useAtelierStore((s) => s.setCameraPreset);

  const [displayMode, setDisplayMode] = useState<AvatarDisplayMode>('garment_on_avatar');
  const [usePhotoTextureProjection, setUsePhotoTextureProjection] = useState<boolean>(false);
  const webCanvasContainerRef = useRef<unknown>(null);
  const mobileWebViewRef = useRef<WebView | null>(null);

  const cycleDisplayMode = () => {
    setDisplayMode((prev) =>
      prev === 'garment_on_avatar'
        ? 'xray_fit'
        : prev === 'xray_fit'
        ? 'bare_mannequin'
        : 'garment_on_avatar'
    );
  };

  const displayModeShortLabel =
    displayMode === 'garment_on_avatar'
      ? '👗 Garment'
      : displayMode === 'xray_fit'
      ? '🩻 X-Ray Ease'
      : '🧍 Bare Body';

  const orbitRef = useRef({
    azimuth: CAMERA_PRESET_TARGETS.three_quarter.azimuth,
    polar: CAMERA_PRESET_TARGETS.three_quarter.polar,
    distance: CAMERA_PRESET_TARGETS.three_quarter.distance,
    targetY: CAMERA_PRESET_TARGETS.three_quarter.targetY,
    targetAzimuth: CAMERA_PRESET_TARGETS.three_quarter.azimuth,
    targetPolar: CAMERA_PRESET_TARGETS.three_quarter.polar,
    targetDistance: CAMERA_PRESET_TARGETS.three_quarter.distance,
    targetLookY: CAMERA_PRESET_TARGETS.three_quarter.targetY,
    isUserDragging: false,
    lastTouchX: 0,
    lastTouchY: 0,
    pinchDistance: 0,
  });

  const sceneObjectsRef = useRef<{
    rootGroup?: THREE.Group;
    mannequinTorsoGeo?: THREE.BufferGeometry;
    garmentTorsoGeo?: THREE.BufferGeometry;
    garmentTorsoMesh?: THREE.Mesh;
    garmentMaterial?: THREE.MeshStandardMaterial;
    wireframeMaterial?: THREE.MeshBasicMaterial;
    leftSleeveMesh?: THREE.Mesh;
    rightSleeveMesh?: THREE.Mesh;
    leftShoulderCap?: THREE.Mesh;
    rightShoulderCap?: THREE.Mesh;
    leftBareArmMesh?: THREE.Mesh;
    rightBareArmMesh?: THREE.Mesh;
    leftLegMesh?: THREE.Mesh;
    rightLegMesh?: THREE.Mesh;
    neckMesh?: THREE.Mesh;
    headMesh?: THREE.Mesh;
    leftLapelMesh?: THREE.Mesh;
    rightLapelMesh?: THREE.Mesh;
    lapelFacingMat?: THREE.MeshStandardMaterial;
    mandarinCollarMesh?: THREE.Mesh;
    buttonsGroup?: THREE.Group;
    buttonMaterial?: THREE.MeshStandardMaterial;
    interiorLiningMat?: THREE.MeshStandardMaterial;
    interiorLiningMesh?: THREE.Mesh;
    tailorPinsGroup?: THREE.Group;
    activeMeasureRing?: THREE.Mesh;
    chestTapeRing?: THREE.Mesh;
    waistTapeRing?: THREE.Mesh;
    hipTapeRing?: THREE.Mesh;
    camera?: THREE.PerspectiveCamera;
  }>({});

  const rafIdRef = useRef<number | null>(null);

  const liveStateRef = useRef({
    measurements,
    wearingEase,
    activeMeasurementField,
    fitAdjustments,
    aiStyleMetadata,
    showTensionHeatmap,
    showWireframeSeamView,
    autoRotateMannequin,
    displayMode,
  });

  useEffect(() => {
    liveStateRef.current = {
      measurements,
      wearingEase,
      activeMeasurementField,
      fitAdjustments,
      aiStyleMetadata,
      showTensionHeatmap,
      showWireframeSeamView,
      autoRotateMannequin,
      displayMode,
    };

    if (Platform.OS !== 'web' && mobileWebViewRef.current) {
      const payload = JSON.stringify({
        measurements,
        wearingEase,
        fitAdjustments,
        aiStyleMetadata,
        sartorialDetails,
        tailorAnnotations,
        activeMeasurementField,
        ringY: MEASUREMENT_RING_Y_POSITIONS[activeMeasurementField] ?? 0.48,
        showTensionHeatmap,
        showWireframeSeamView,
        showTailor3DPins,
        autoRotateMannequin,
        displayMode,
        cameraPreset,
      });
      mobileWebViewRef.current.injectJavaScript(
        `if (window.updateAtelierState) { window.updateAtelierState(${payload}); } true;`
      );
    }

    const objs = sceneObjectsRef.current;
    if (objs.mannequinTorsoGeo && objs.garmentTorsoGeo) {
      morphAnatomicalCylinder(
        objs.mannequinTorsoGeo,
        measurements,
        fitAdjustments,
        aiStyleMetadata,
        false,
        false,
        wearingEase
      );
      morphAnatomicalCylinder(
        objs.garmentTorsoGeo,
        measurements,
        fitAdjustments,
        aiStyleMetadata,
        true,
        showTensionHeatmap,
        wearingEase
      );
    }

    const showGarment = displayMode !== 'bare_mannequin';
    const isXray = displayMode === 'xray_fit';

    if (objs.garmentTorsoMesh) objs.garmentTorsoMesh.visible = showGarment;
    if (objs.leftSleeveMesh) objs.leftSleeveMesh.visible = showGarment;
    if (objs.rightSleeveMesh) objs.rightSleeveMesh.visible = showGarment;
    if (objs.leftShoulderCap) objs.leftShoulderCap.visible = showGarment;
    if (objs.rightShoulderCap) objs.rightShoulderCap.visible = showGarment;
    if (objs.buttonsGroup) objs.buttonsGroup.visible = showGarment;

    if (objs.garmentMaterial) {
      objs.garmentMaterial.transparent = isXray;
      objs.garmentMaterial.opacity = isXray ? 0.58 : 1.0;

      if (showTensionHeatmap) {
        objs.garmentMaterial.color.setHex(0xffffff);
        objs.garmentMaterial.vertexColors = true;
        objs.garmentMaterial.map = null;
        objs.garmentMaterial.roughness = 0.45;
      } else if (!usePhotoTextureProjection) {
        objs.garmentMaterial.vertexColors = false;
        objs.garmentMaterial.color.setHex(0xffffff);
        objs.garmentMaterial.map = createProceduralWeaveDataTexture(
          aiStyleMetadata.dominantColorHex,
          aiStyleMetadata.secondaryColorHex,
          aiStyleMetadata.liningColorHex,
          aiStyleMetadata.weavePattern
        );
        objs.garmentMaterial.roughness = aiStyleMetadata.surfaceRoughness;
        objs.garmentMaterial.metalness = aiStyleMetadata.metalness;
      }
      objs.garmentMaterial.needsUpdate = true;
    }

    if (objs.lapelFacingMat) {
      objs.lapelFacingMat.color.set(aiStyleMetadata.secondaryColorHex || '#1C2430');
    }

    if (objs.buttonMaterial) {
      const btnColor =
        sartorialDetails.buttonHardware === 'mother_of_pearl'
          ? 0xeae6df
          : sartorialDetails.buttonHardware === 'savile_dark_horn'
          ? 0x2e231c
          : sartorialDetails.buttonHardware === 'silk_covered_formal'
          ? 0x14151a
          : 0xd4af37;
      objs.buttonMaterial.color.setHex(btnColor);
    }

    if (objs.interiorLiningMat && objs.interiorLiningMesh) {
      objs.interiorLiningMat.color.set(sartorialDetails.liningColorHex || '#5E1928');
      objs.interiorLiningMesh.visible =
        showGarment && Boolean(sartorialDetails.openJacketLiningView);
    }

    if (objs.tailorPinsGroup) {
      objs.tailorPinsGroup.visible = showTailor3DPins;
    }

    if (objs.wireframeMaterial) {
      objs.wireframeMaterial.opacity = showWireframeSeamView ? 0.62 : 0.0;
      objs.wireframeMaterial.visible = showWireframeSeamView && showGarment;
    }
  }, [
    measurements,
    wearingEase,
    activeMeasurementField,
    fitAdjustments,
    aiStyleMetadata,
    sartorialDetails,
    tailorAnnotations,
    showTailor3DPins,
    showTensionHeatmap,
    showWireframeSeamView,
    autoRotateMannequin,
    displayMode,
    cameraPreset,
    usePhotoTextureProjection,
  ]);

  useEffect(() => {
    const objs = sceneObjectsRef.current;
    if (!objs.garmentMaterial || showTensionHeatmap) return;

    if (usePhotoTextureProjection && Platform.OS === 'web' && referenceImageUri) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        referenceImageUri,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(2, 2);
          if (objs.garmentMaterial) {
            objs.garmentMaterial.vertexColors = false;
            objs.garmentMaterial.map = tex;
            objs.garmentMaterial.needsUpdate = true;
          }
        },
        undefined,
        () => {
          setUsePhotoTextureProjection(false);
        }
      );
    }
  }, [usePhotoTextureProjection, referenceImageUri, showTensionHeatmap]);

  useEffect(() => {
    const target = CAMERA_PRESET_TARGETS[cameraPreset];
    orbitRef.current.targetAzimuth = target.azimuth;
    orbitRef.current.targetPolar = target.polar;
    orbitRef.current.targetDistance = target.distance;
    orbitRef.current.targetLookY = target.targetY;
  }, [cameraPreset]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Platform.OS === 'web',
        onMoveShouldSetPanResponder: () => Platform.OS === 'web',
        onPanResponderGrant: (evt) => {
          orbitRef.current.isUserDragging = true;
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length === 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            orbitRef.current.pinchDistance = Math.hypot(dx, dy);
          } else {
            orbitRef.current.lastTouchX = evt.nativeEvent.pageX;
            orbitRef.current.lastTouchY = evt.nativeEvent.pageY;
          }
        },
        onPanResponderMove: (evt) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length === 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            const dist = Math.hypot(dx, dy);
            if (orbitRef.current.pinchDistance > 0) {
              const delta = (orbitRef.current.pinchDistance - dist) * 0.008;
              const nextDist = Math.max(
                1.35,
                Math.min(4.5, orbitRef.current.targetDistance + delta)
              );
              orbitRef.current.targetDistance = nextDist;
              orbitRef.current.distance = nextDist;
            }
            orbitRef.current.pinchDistance = dist;
          } else {
            const dx = evt.nativeEvent.pageX - orbitRef.current.lastTouchX;
            const dy = evt.nativeEvent.pageY - orbitRef.current.lastTouchY;
            orbitRef.current.lastTouchX = evt.nativeEvent.pageX;
            orbitRef.current.lastTouchY = evt.nativeEvent.pageY;

            orbitRef.current.targetAzimuth -= dx * 0.011;
            orbitRef.current.azimuth = orbitRef.current.targetAzimuth;

            const nextPolar = Math.max(
              -0.35,
              Math.min(0.65, orbitRef.current.targetPolar + dy * 0.007)
            );
            orbitRef.current.targetPolar = nextPolar;
            orbitRef.current.polar = nextPolar;
          }
        },
        onPanResponderRelease: () => {
          orbitRef.current.isUserDragging = false;
          orbitRef.current.pinchDistance = 0;
        },
        onPanResponderTerminate: () => {
          orbitRef.current.isUserDragging = false;
          orbitRef.current.pinchDistance = 0;
        },
      }),
    []
  );

  const initializeAtelierScene = (
    renderer: THREE.WebGLRenderer,
    width: number,
    glHeight: number,
    onFrameDone?: () => void
  ) => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / glHeight, 0.1, 100);
    sceneObjectsRef.current.camera = camera;

    scene.add(new THREE.AmbientLight(0xfaf9f6, 0.78));

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.5);
    keyLight.position.set(2.6, 3.8, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd6e2f5, 0.68);
    fillLight.position.set(-2.8, 1.5, 2.2);
    scene.add(fillLight);

    const champagneRimLight = new THREE.DirectionalLight(0xc5a059, 0.95);
    champagneRimLight.position.set(0.0, 2.8, -3.2);
    scene.add(champagneRimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    sceneObjectsRef.current.rootGroup = rootGroup;

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x18191d,
      roughness: 0.35,
      metalness: 0.65,
    });
    const pedestalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.64, 0.06, 48),
      pedestalMat
    );
    pedestalMesh.position.y = -0.96;
    rootGroup.add(pedestalMesh);

    const brassMaterial = new THREE.MeshStandardMaterial({
      color: 0xc5a059,
      roughness: 0.25,
      metalness: 0.88,
    });
    const compassRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.011, 16, 64),
      brassMaterial
    );
    compassRing.rotation.x = Math.PI / 2;
    compassRing.position.y = -0.93;
    rootGroup.add(compassRing);

    const mannequinSkinMat = new THREE.MeshStandardMaterial({
      color: 0xd9cfc1,
      roughness: 0.48,
      metalness: 0.08,
    });

    const mannequinTorsoGeo = new THREE.CylinderGeometry(1, 1, 1, 44, 32, false);
    const mannequinTorsoMesh = new THREE.Mesh(mannequinTorsoGeo, mannequinSkinMat);
    mannequinTorsoMesh.position.y = 0.22;
    rootGroup.add(mannequinTorsoMesh);
    sceneObjectsRef.current.mannequinTorsoGeo = mannequinTorsoGeo;

    const bareArmGeo = new THREE.CylinderGeometry(0.072, 0.054, 0.62, 20);
    const leftBareArmMesh = new THREE.Mesh(bareArmGeo, mannequinSkinMat);
    const rightBareArmMesh = new THREE.Mesh(bareArmGeo, mannequinSkinMat);
    rootGroup.add(leftBareArmMesh);
    rootGroup.add(rightBareArmMesh);
    sceneObjectsRef.current.leftBareArmMesh = leftBareArmMesh;
    sceneObjectsRef.current.rightBareArmMesh = rightBareArmMesh;

    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.082, 0.16, 28),
      mannequinSkinMat
    );
    neckMesh.position.y = 0.78;
    rootGroup.add(neckMesh);
    sceneObjectsRef.current.neckMesh = neckMesh;

    const finialCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.078, 0.025, 28),
      brassMaterial
    );
    finialCap.position.y = 0.86;
    rootGroup.add(finialCap);

    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 32, 32),
      mannequinSkinMat
    );
    headMesh.scale.set(0.88, 1.18, 0.96);
    headMesh.position.y = 0.99;
    rootGroup.add(headMesh);
    sceneObjectsRef.current.headMesh = headMesh;

    const trouserMat = new THREE.MeshStandardMaterial({
      color: 0x181a22,
      roughness: 0.65,
      metalness: 0.1,
    });
    const legGeo = new THREE.CylinderGeometry(0.105, 0.078, 0.64, 24);
    const leftLegMesh = new THREE.Mesh(legGeo, trouserMat);
    leftLegMesh.position.set(-0.13, -0.62, 0);
    rootGroup.add(leftLegMesh);
    sceneObjectsRef.current.leftLegMesh = leftLegMesh;

    const rightLegMesh = new THREE.Mesh(legGeo, trouserMat);
    rightLegMesh.position.set(0.13, -0.62, 0);
    rootGroup.add(rightLegMesh);
    sceneObjectsRef.current.rightLegMesh = rightLegMesh;

    const activeRingMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.92,
    });
    const activeMeasureRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.009, 16, 64),
      activeRingMat
    );
    activeMeasureRing.rotation.x = Math.PI / 2;
    activeMeasureRing.position.y = 0.48;
    rootGroup.add(activeMeasureRing);
    sceneObjectsRef.current.activeMeasureRing = activeMeasureRing;

    const initialState = liveStateRef.current;
    const weaveTexture = createProceduralWeaveDataTexture(
      initialState.aiStyleMetadata.dominantColorHex,
      initialState.aiStyleMetadata.secondaryColorHex,
      initialState.aiStyleMetadata.liningColorHex,
      initialState.aiStyleMetadata.weavePattern
    );

    const garmentMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: weaveTexture,
      roughness: initialState.aiStyleMetadata.surfaceRoughness,
      metalness: initialState.aiStyleMetadata.metalness,
      side: THREE.DoubleSide,
    });
    sceneObjectsRef.current.garmentMaterial = garmentMaterial;

    const garmentTorsoGeo = new THREE.CylinderGeometry(1, 1, 1, 52, 38, false);
    const garmentTorsoMesh = new THREE.Mesh(garmentTorsoGeo, garmentMaterial);
    garmentTorsoMesh.position.y = 0.22;
    rootGroup.add(garmentTorsoMesh);
    sceneObjectsRef.current.garmentTorsoGeo = garmentTorsoGeo;
    sceneObjectsRef.current.garmentTorsoMesh = garmentTorsoMesh;

    const wireframeMaterial = new THREE.MeshBasicMaterial({
      color: 0xc5a059,
      wireframe: true,
      transparent: true,
      opacity: initialState.showWireframeSeamView ? 0.62 : 0.0,
      visible: initialState.showWireframeSeamView,
    });
    sceneObjectsRef.current.wireframeMaterial = wireframeMaterial;

    const wireframeOverlayMesh = new THREE.Mesh(garmentTorsoGeo, wireframeMaterial);
    wireframeOverlayMesh.position.y = 0.22;
    wireframeOverlayMesh.scale.set(1.006, 1.002, 1.006);
    rootGroup.add(wireframeOverlayMesh);

    const shoulderCapGeo = new THREE.SphereGeometry(0.115, 24, 24);
    const leftShoulderCap = new THREE.Mesh(shoulderCapGeo, garmentMaterial);
    const rightShoulderCap = new THREE.Mesh(shoulderCapGeo, garmentMaterial);
    rootGroup.add(leftShoulderCap);
    rootGroup.add(rightShoulderCap);
    sceneObjectsRef.current.leftShoulderCap = leftShoulderCap;
    sceneObjectsRef.current.rightShoulderCap = rightShoulderCap;

    const sleeveGeo = new THREE.CylinderGeometry(0.098, 0.072, 0.64, 28, 12);
    const leftSleeveMesh = new THREE.Mesh(sleeveGeo, garmentMaterial);
    const rightSleeveMesh = new THREE.Mesh(sleeveGeo, garmentMaterial);
    rootGroup.add(leftSleeveMesh);
    rootGroup.add(rightSleeveMesh);
    sceneObjectsRef.current.leftSleeveMesh = leftSleeveMesh;
    sceneObjectsRef.current.rightSleeveMesh = rightSleeveMesh;

    const lapelFacingMat = new THREE.MeshStandardMaterial({
      color: initialState.aiStyleMetadata.secondaryColorHex || '#1C2430',
      roughness: 0.32,
      metalness: 0.25,
    });
    sceneObjectsRef.current.lapelFacingMat = lapelFacingMat;

    const lapelGeo = new THREE.BoxGeometry(0.088, 0.43, 0.026);
    const leftLapelMesh = new THREE.Mesh(lapelGeo, lapelFacingMat);
    const rightLapelMesh = new THREE.Mesh(lapelGeo, lapelFacingMat);
    rootGroup.add(leftLapelMesh);
    rootGroup.add(rightLapelMesh);
    sceneObjectsRef.current.leftLapelMesh = leftLapelMesh;
    sceneObjectsRef.current.rightLapelMesh = rightLapelMesh;

    const mandarinCollarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.098, 0.065, 32, 1, true),
      brassMaterial
    );
    mandarinCollarMesh.position.set(0, 0.75, 0);
    rootGroup.add(mandarinCollarMesh);
    sceneObjectsRef.current.mandarinCollarMesh = mandarinCollarMesh;

    const buttonMaterial = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.22,
      metalness: 0.88,
    });
    sceneObjectsRef.current.buttonMaterial = buttonMaterial;

    const buttonsGroup = new THREE.Group();
    const buttonGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.01, 16);
    const buttonPositions = [
      [-0.065, 0.32, 0.26],
      [0.065, 0.32, 0.26],
      [-0.06, 0.16, 0.25],
      [0.06, 0.16, 0.25],
      [-0.055, 0.0, 0.245],
      [0.055, 0.0, 0.245],
    ];
    buttonPositions.forEach(([bx, by, bz]) => {
      const btn = new THREE.Mesh(buttonGeo, buttonMaterial);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(bx, by, bz);
      buttonsGroup.add(btn);
    });
    rootGroup.add(buttonsGroup);
    sceneObjectsRef.current.buttonsGroup = buttonsGroup;

    const interiorLiningMat = new THREE.MeshStandardMaterial({
      color: sartorialDetails.liningColorHex || '#5E1928',
      roughness: 0.28,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    sceneObjectsRef.current.interiorLiningMat = interiorLiningMat;
    const interiorLiningMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.245, 0.98, 36, 1, true, -0.8, 1.6),
      interiorLiningMat
    );
    interiorLiningMesh.position.set(0, 0.22, 0.018);
    interiorLiningMesh.visible = Boolean(sartorialDetails.openJacketLiningView);
    rootGroup.add(interiorLiningMesh);
    sceneObjectsRef.current.interiorLiningMesh = interiorLiningMesh;

    const tailorPinsGroup = new THREE.Group();
    const pinHeadGeo = new THREE.SphereGeometry(0.024, 16, 16);
    const pinHeadMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x166534,
      roughness: 0.2,
      metalness: 0.6,
    });
    tailorAnnotations.forEach((pin) => {
      const pinMesh = new THREE.Mesh(pinHeadGeo, pinHeadMat);
      pinMesh.position.set(pin.position3D[0], pin.position3D[1], pin.position3D[2] + 0.22);
      tailorPinsGroup.add(pinMesh);
    });
    tailorPinsGroup.visible = showTailor3DPins;
    rootGroup.add(tailorPinsGroup);
    sceneObjectsRef.current.tailorPinsGroup = tailorPinsGroup;

    morphAnatomicalCylinder(
      mannequinTorsoGeo,
      initialState.measurements,
      initialState.fitAdjustments,
      initialState.aiStyleMetadata,
      false,
      false,
      initialState.wearingEase
    );
    morphAnatomicalCylinder(
      garmentTorsoGeo,
      initialState.measurements,
      initialState.fitAdjustments,
      initialState.aiStyleMetadata,
      true,
      initialState.showTensionHeatmap,
      initialState.wearingEase
    );

    const renderLoop = () => {
      rafIdRef.current = requestAnimationFrame(renderLoop);
      const now = Date.now();

      const state = liveStateRef.current;
      const m = state.measurements;
      const fit = state.fitAdjustments;
      const rig = mapBiometricsTo3DRig(m, state.wearingEase, fit);
      const showGarment = state.displayMode !== 'bare_mannequin';

      const heightFactor = rig.heightScale;
      const shoulderOffset = rig.shoulderSpanScale * 0.345 + fit.chestEase * 0.002;
      const sleeveLenFactor = rig.sleeveLengthScale;
      const sleeveTaperFactor =
        rig.bicepRadiusScale * (1.0 + fit.sleeveTaper * 0.06);
      const neckScale = rig.neckScale;
      const inseamScale = rig.inseamLengthScale;
      const thighScale = rig.thighRadiusScale;

      rootGroup.scale.y = 0.85 + (heightFactor - 0.85) * 0.75;

      if (objs_ready(sceneObjectsRef.current)) {
        const o = sceneObjectsRef.current;
        o.neckMesh!.scale.set(neckScale, 1, neckScale);

        o.leftShoulderCap!.position.set(-shoulderOffset, 0.65, 0);
        o.rightShoulderCap!.position.set(shoulderOffset, 0.65, 0);

        o.leftSleeveMesh!.position.set(-(shoulderOffset + 0.055), 0.34, 0.01);
        o.leftSleeveMesh!.rotation.z = -0.14;
        o.leftSleeveMesh!.scale.set(
          sleeveTaperFactor,
          sleeveLenFactor,
          sleeveTaperFactor
        );

        o.rightSleeveMesh!.position.set(shoulderOffset + 0.055, 0.34, 0.01);
        o.rightSleeveMesh!.rotation.z = 0.14;
        o.rightSleeveMesh!.scale.set(
          sleeveTaperFactor,
          sleeveLenFactor,
          sleeveTaperFactor
        );

        if (o.leftBareArmMesh && o.rightBareArmMesh) {
          o.leftBareArmMesh.position.set(-(shoulderOffset + 0.048), 0.34, 0.01);
          o.leftBareArmMesh.rotation.z = -0.14;
          o.leftBareArmMesh.scale.set(
            rig.bicepRadiusScale,
            sleeveLenFactor,
            rig.bicepRadiusScale
          );

          o.rightBareArmMesh.position.set(shoulderOffset + 0.048, 0.34, 0.01);
          o.rightBareArmMesh.rotation.z = 0.14;
          o.rightBareArmMesh.scale.set(
            rig.bicepRadiusScale,
            sleeveLenFactor,
            rig.bicepRadiusScale
          );
        }

        o.leftLegMesh!.scale.set(thighScale, inseamScale, thighScale);
        o.rightLegMesh!.scale.set(thighScale, inseamScale, thighScale);

        const chestRingRadius = (m.chest / 100) * 1.08;
        const waistRingRadius = (m.waist / 82) * 0.94;
        const hipRingRadius = (m.hips / 98) * 1.06;

        if (o.activeMeasureRing) {
          const activeField = state.activeMeasurementField || 'chestOrBust';
          const targetRingY = MEASUREMENT_RING_Y_POSITIONS[activeField] ?? 0.48;
          o.activeMeasureRing.position.y +=
            (targetRingY - o.activeMeasureRing.position.y) * 0.22;

          let ringScaleX = chestRingRadius * 1.18;
          let ringScaleY = chestRingRadius * 0.88;
          if (activeField === 'waist' || activeField === 'naturalWaist') {
            ringScaleX = waistRingRadius * 1.18;
            ringScaleY = waistRingRadius * 0.88;
          } else if (
            activeField === 'hips' ||
            activeField === 'fullHip' ||
            activeField === 'highHip'
          ) {
            ringScaleX = hipRingRadius * 1.18;
            ringScaleY = hipRingRadius * 0.88;
          } else if (activeField === 'shoulderWidth') {
            ringScaleX = (m.shoulderWidth / 46) * 1.32;
            ringScaleY = chestRingRadius * 0.86;
          } else if (activeField === 'neck') {
            ringScaleX = neckScale * 0.34;
            ringScaleY = neckScale * 0.34;
          }
          const pulse = 1 + Math.sin(now * 0.006) * 0.025;
          o.activeMeasureRing.scale.set(
            ringScaleX * pulse,
            ringScaleY * pulse,
            1
          );
        }

        const depthZ = (m.chest / 100) * 0.24 + fit.chestEase * 0.003;
        const isMandarin = fit.collarStyle === 'mandarin_collar';
        o.mandarinCollarMesh!.visible = showGarment && isMandarin;
        o.leftLapelMesh!.visible = showGarment && !isMandarin;
        o.rightLapelMesh!.visible = showGarment && !isMandarin;

        if (showGarment && !isMandarin) {
          const lapelWidth =
            fit.collarStyle === 'peak_lapel'
              ? 1.18
              : fit.collarStyle === 'shawl_collar'
              ? 1.05
              : 0.92;
          o.leftLapelMesh!.position.set(-0.085, 0.49, depthZ);
          o.leftLapelMesh!.rotation.z = 0.22;
          o.leftLapelMesh!.scale.set(lapelWidth, 1, 1);

          o.rightLapelMesh!.position.set(0.085, 0.49, depthZ);
          o.rightLapelMesh!.rotation.z = -0.22;
          o.rightLapelMesh!.scale.set(lapelWidth, 1, 1);
        }

        o.buttonsGroup!.position.z = depthZ - 0.235;
      }

      const orb = orbitRef.current;
      if (state.autoRotateMannequin && !orb.isUserDragging) {
        orb.targetAzimuth += 0.0045;
      }
      orb.azimuth += (orb.targetAzimuth - orb.azimuth) * 0.14;
      orb.polar += (orb.targetPolar - orb.polar) * 0.14;
      orb.distance += (orb.targetDistance - orb.distance) * 0.14;
      orb.targetY += (orb.targetLookY - orb.targetY) * 0.14;

      const camX = orb.distance * Math.sin(orb.azimuth) * Math.cos(orb.polar);
      const camY = orb.targetY + orb.distance * Math.sin(orb.polar);
      const camZ = orb.distance * Math.cos(orb.azimuth) * Math.cos(orb.polar);

      camera.position.set(camX, camY, camZ);
      camera.lookAt(0, orb.targetY, 0);

      renderer.render(scene, camera);
      if (onFrameDone) onFrameDone();
    };

    renderLoop();
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const containerNode = webCanvasContainerRef.current as unknown as HTMLElement | null;
    if (!containerNode || typeof document === 'undefined') return;

    const width = containerNode.clientWidth || 520;
    const glHeight = containerNode.clientHeight || 340;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, glHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x0c0d11, 1);

    containerNode.innerHTML = '';
    containerNode.appendChild(renderer.domElement);

    initializeAtelierScene(renderer, width, glHeight);

    const handleResize = () => {
      if (!containerNode) return;
      const w = containerNode.clientWidth || 520;
      const h = containerNode.clientHeight || 340;
      renderer.setSize(w, h);
      if (sceneObjectsRef.current.camera) {
        sceneObjectsRef.current.camera.aspect = w / h;
        sceneObjectsRef.current.camera.updateProjectionMatrix();
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      renderer.dispose();
    };
  }, []);

  const initialMobileHtml = useMemo(
    () =>
      buildExpoGoOffline3DCanvasHtml({
        measurements,
        wearingEase,
        fitAdjustments,
        aiStyleMetadata,
        sartorialDetails,
        tailorAnnotations,
        activeMeasurementField,
        ringY: MEASUREMENT_RING_Y_POSITIONS[activeMeasurementField] ?? 0.48,
        showTensionHeatmap,
        showWireframeSeamView,
        showTailor3DPins,
        autoRotateMannequin,
        displayMode,
        cameraPreset,
      }),
    []
  );

  const tensionZones = useMemo(
    () => computeTensionZones(measurements, fitAdjustments, wearingEase),
    [measurements, fitAdjustments, wearingEase]
  );

  const activeFieldVal = convertFromCm(
    Number(measurements[activeMeasurementField] ?? measurements.chestOrBust),
    unit
  );

  return (
    <View style={[styles.container, { height }]}>
      {/* Main 3D Interactive Viewport (Full Bleed — Zero Header Bars!) */}
      <View style={styles.viewportWrapper} {...panResponder.panHandlers}>
        {Platform.OS === 'web' ? (
          <View
            ref={(node) => {
              webCanvasContainerRef.current = node;
            }}
            style={styles.glViewport}
          />
        ) : (
          <WebView
            ref={(ref) => {
              mobileWebViewRef.current = ref;
            }}
            originWhitelist={['*']}
            source={{ html: initialMobileHtml }}
            style={styles.glViewport}
            scrollEnabled={false}
            bounces={false}
            javaScriptEnabled
            domStorageEnabled
          />
        )}

        {/* Top-Left Minimal Floating Active-Ring Pill */}
        <View style={styles.topLeftFloatingPill} pointerEvents="none">
          <View style={styles.greenPulseDot} />
          <Text style={styles.activeDimText}>
            {String(activeMeasurementField)
              .replace(/([A-Z])/g, ' $1')
              .toUpperCase()}
            : {activeFieldVal} {unit.toUpperCase()}
          </Text>
        </View>

        {/* Top-Right Minimal Floating Controls (Layer Cycle + Auto-Rotate + Expand) */}
        <View style={styles.topRightFloatingRow}>
          <Pressable onPress={cycleDisplayMode} style={styles.glassPillBtn}>
            <Text style={styles.glassPillText}>{displayModeShortLabel}</Text>
          </Pressable>

          <Pressable
            onPress={toggleAutoRotate}
            style={[
              styles.glassPillBtn,
              autoRotateMannequin && styles.glassPillBtnActive,
            ]}
          >
            <Text
              style={[
                styles.glassPillText,
                autoRotateMannequin && styles.glassPillTextActive,
              ]}
            >
              360°
            </Text>
          </Pressable>

          {onToggleExpand && (
            <Pressable onPress={onToggleExpand} style={styles.glassPillBtn}>
              <Text style={styles.glassPillText}>
                {isExpanded ? '↙ Compact' : '↗ Expand'}
              </Text>
            </Pressable>
          )}
        </View>

        {/* Compact Heatmap Legend Pill (Only shown when Heatmap is active) */}
        {showTensionHeatmap && (
          <View style={styles.heatmapFloatingStrip} pointerEvents="none">
            <View style={[styles.heatmapDot, { backgroundColor: '#387BF0' }]} />
            <Text style={styles.heatmapStripText}>Relaxed</Text>
            <View style={[styles.heatmapDot, { backgroundColor: '#29C77A' }]} />
            <Text style={styles.heatmapStripText}>Balanced</Text>
            <View style={[styles.heatmapDot, { backgroundColor: '#F03D3D' }]} />
            <Text style={styles.heatmapStripText}>Tight</Text>
            <Text style={styles.heatmapSummaryRight}>
              • Chest: {tensionZones[0]?.statusLabel}
            </Text>
          </View>
        )}

        {/* Bottom Floating Translucent Dock: Camera Angles + Diagnostic Toggles */}
        <View style={styles.bottomFloatingDock}>
          {/* Camera Angle Pills */}
          <View style={styles.cameraPillsGroup}>
            {(Object.keys(CAMERA_PRESET_TARGETS) as CameraPreset[]).map(
              (presetKey) => {
                const active = cameraPreset === presetKey;
                return (
                  <Pressable
                    key={presetKey}
                    onPress={() => setCameraPreset(presetKey)}
                    style={[
                      styles.camPill,
                      active && styles.camPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.camPillText,
                        active && styles.camPillTextActive,
                      ]}
                    >
                      {CAMERA_PRESET_TARGETS[presetKey].shortLabel}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </View>

          {/* Shader & Pin Chips */}
          <View style={styles.shaderChipsGroup}>
            <Pressable
              onPress={toggleTensionHeatmap}
              style={[
                styles.shaderChip,
                showTensionHeatmap && styles.shaderChipHeatmap,
              ]}
            >
              <Text
                style={[
                  styles.shaderChipText,
                  showTensionHeatmap && { color: '#FAF9F6' },
                ]}
              >
                🔥 Heatmap
              </Text>
            </Pressable>

            <Pressable
              onPress={toggleWireframeSeamView}
              style={[
                styles.shaderChip,
                showWireframeSeamView && styles.shaderChipGold,
              ]}
            >
              <Text
                style={[
                  styles.shaderChipText,
                  showWireframeSeamView && { color: '#E5C98B' },
                ]}
              >
                ⌗ Seams
              </Text>
            </Pressable>

            <Pressable
              onPress={toggleTailor3DPins}
              style={[
                styles.shaderChip,
                showTailor3DPins && styles.shaderChipGreen,
              ]}
            >
              <Text
                style={[
                  styles.shaderChipText,
                  showTailor3DPins && { color: '#4ADE80' },
                ]}
              >
                📍 Pins ({tailorAnnotations.length})
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
};

function objs_ready(objs: {
  neckMesh?: THREE.Mesh;
  leftShoulderCap?: THREE.Mesh;
  rightShoulderCap?: THREE.Mesh;
  leftSleeveMesh?: THREE.Mesh;
  rightSleeveMesh?: THREE.Mesh;
  leftLegMesh?: THREE.Mesh;
  rightLegMesh?: THREE.Mesh;
  leftLapelMesh?: THREE.Mesh;
  rightLapelMesh?: THREE.Mesh;
  mandarinCollarMesh?: THREE.Mesh;
  buttonsGroup?: THREE.Group;
}): boolean {
  return Boolean(
    objs.neckMesh &&
      objs.leftShoulderCap &&
      objs.rightShoulderCap &&
      objs.leftSleeveMesh &&
      objs.rightSleeveMesh &&
      objs.leftLegMesh &&
      objs.rightLegMesh &&
      objs.leftLapelMesh &&
      objs.rightLapelMesh &&
      objs.mandarinCollarMesh &&
      objs.buttonsGroup
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: '#0C0D11',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.32)',
  },
  viewportWrapper: {
    flex: 1,
    position: 'relative',
  },
  glViewport: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0C0D11',
  },
  topLeftFloatingPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(14, 15, 20, 0.82)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  greenPulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
  },
  activeDimText: {
    color: '#FAF9F6',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  topRightFloatingRow: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  glassPillBtn: {
    backgroundColor: 'rgba(18, 19, 24, 0.84)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
  },
  glassPillBtnActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.25)',
    borderColor: '#C5A059',
  },
  glassPillText: {
    color: '#D6D3CD',
    fontSize: 10,
    fontWeight: '700',
  },
  glassPillTextActive: {
    color: '#E5C98B',
    fontWeight: '800',
  },
  heatmapFloatingStrip: {
    position: 'absolute',
    bottom: 66,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 15, 20, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(240, 61, 61, 0.45)',
  },
  heatmapDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  heatmapStripText: {
    color: '#D6D3CD',
    fontSize: 9.5,
    marginRight: 4,
  },
  heatmapSummaryRight: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '700',
  },
  bottomFloatingDock: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: 'rgba(14, 15, 20, 0.86)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.22)',
  },
  cameraPillsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  camPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  camPillActive: {
    backgroundColor: '#C5A059',
  },
  camPillText: {
    color: '#A09C94',
    fontSize: 10,
    fontWeight: '700',
  },
  camPillTextActive: {
    color: '#121212',
    fontWeight: '900',
  },
  shaderChipsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shaderChip: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  shaderChipHeatmap: {
    backgroundColor: 'rgba(240, 61, 61, 0.22)',
    borderColor: '#F03D3D',
  },
  shaderChipGold: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  shaderChipGreen: {
    backgroundColor: 'rgba(74, 222, 128, 0.18)',
    borderColor: '#4ADE80',
  },
  shaderChipText: {
    color: '#A09C94',
    fontSize: 9.5,
    fontWeight: '700',
  },
});
