# ATELIER 3D — Bespoke Fashion & Virtual Fitting Studio
## Official Client, Master Tailor & Workshop Administrator User Guide

Welcome to **Atelier 3D**, an interactive 3D virtual fitting room, AI garment replication studio, and Savile Row bespoke production platform built with **React Native (Expo)**, **Three.js / WebGL**, and **Supabase**.

---

## Table of Contents
1. [Quick Start & Launching on Phone or Web](#1-quick-start--launching-on-phone-or-web)
2. [Understanding the 3D Viewport & Diagnostic Modes](#2-understanding-the-3d-viewport--diagnostic-modes)
3. [8-Stage End-to-End Workflow Guide](#3-8-stage-end-to-end-workflow-guide)
   - [Stage 1: Entering Body Measurements & Live 3D Morphing](#stage-1-entering-body-measurements--live-3d-morphing)
   - [Stage 2: Uploading a Clothing Style & AI 3D Replication](#stage-2-uploading-a-clothing-style--ai-3d-replication)
   - [Stage 3: 3D Avatar Generation & Real-Time Wrapping](#stage-3-3d-avatar-generation--real-time-wrapping)
   - [Stage 4: Micro-Fit Adjustments, Tension Heatmap & Wireframe](#stage-4-micro-fit-adjustments-tension-heatmap--wireframe)
   - [Stage 5: Digital Sign-Off & Order Submission](#stage-5-digital-sign-off--order-submission)
   - [Stage 6: Admin Workshop Allocation & Scheduling](#stage-6-admin-workshop-allocation--scheduling)
   - [Stage 7: Real-Time Dispatch Notification & 5-Stage Production Tracker](#stage-7-real-time-dispatch-notification--5-stage-production-tracker)
   - [Stage 8: Paystack / Stripe Checkout & Official PDF Tax Invoice](#stage-8-paystack--stripe-checkout--official-pdf-tax-invoice)
4. [Role-Based Access Control (RBAC) & Instant Role Switcher](#4-role-based-access-control-rbac--instant-role-switcher)
5. [Anatomical Measurement Reference Chart (Savile Row Standard)](#5-anatomical-measurement-reference-chart-savile-row-standard)
6. [Supabase Backend & Edge Function Deployment Guide](#6-supabase-backend--edge-function-deployment-guide)

---

## 1. Quick Start & Launching on Phone or Web

### Viewing on Your Physical Phone (iOS / Android)
1. Install **Expo Go** from the Apple App Store or Google Play Store.
2. Connect your phone and computer to the same Wi-Fi network.
3. In your terminal inside `MyFashionApp`, run:
   ```powershell
   npx expo start
   ```
4. Scan the terminal QR code (or enter `exp://<YOUR_PC_WIFI_IP>:8081` manually in Expo Go).

### Viewing in Your Web Browser
- Open **http://localhost:8081** while `npx expo start` is running.

---

## 2. Understanding the 3D Viewport & Diagnostic Modes

The **3D Mannequin Viewport** sits at the top of the **3D STUDIO** screen so you can watch your body and clothing update in real time at 60 FPS.

### Interactive 3D Touch Gesture Controls
| Gesture | Action |
| :--- | :--- |
| **1-Finger Drag (Left / Right)** | Orbit 360° around the mannequin horizontally |
| **1-Finger Drag (Up / Down)** | Tilt camera elevation angle from collar to hem |
| **2-Finger Pinch** | Zoom camera in to inspect lapel stitching or zoom out for full stature |
| **360° ORBIT: AUTO / MANUAL** | Toggle automatic turntable rotation in the top-right corner |

### 3-Mode Layer Switcher (Directly Below the 3D Header)
1. **`1. Styled Garment on Avatar`** — Displays your replicated bespoke garment tailored over your 3D body measurements.
2. **`2. Bare Body & Tape Rings`** — Hides the clothing layer to reveal the anatomical mannequin and the 3D circumferential measuring tape rings (`Chest`, `Waist`, `Hips`, plus a pulsing **Green Ring** on the active dimension).
3. **`3. X-Ray Ease Clearance`** — Renders the bespoke garment at **58% translucency**, letting you see the exact physical air gap (drape clearance) between your body and the cloth.

### Camera Presets & Diagnostic Shaders (Bottom of 3D Viewport)
- **Camera Angles:** One-tap transitions to **`Front`**, **`3/4 Studio`**, **`Profile`**, **`Back Cut`**, and **`Lapel & Collar`** close-up.
- **`FIT TENSION HEATMAP`:** Activates a real-time vertex strain shader across the garment:
  - 🔵 **Cobalt Blue (`Relaxed Drape`):** Extra breathing room / generous fabric ease.
  - 🟢 **Emerald Green (`Sculpted Balance`):** Ideal Savile Row tailored fit.
  - 🔴 **Crimson Red (`High Strain`):** Tight pulling across chest, waist darts, or hips.
- **`WIREFRAME SEAM VIEW`:** Overlays a Champagne Gold (`#C5A059`) structural pattern mesh showing the 1,976 Hermite nodes and dart lines.

---

## 3. 8-Stage End-to-End Workflow Guide

### Stage 1: Entering Body Measurements & Live 3D Morphing
1. Open the **`3D STUDIO`** tab and ensure **`01. Biometrics`** is selected.
2. **Choose Units:** Tap **`CM`** (Centimeters) or **`IN`** (Inches) in the top-right of the measurement card. All values convert instantaneously.
3. **Select a Body Zone Pill:** Tap any pill in the horizontal strip (`Chest`, `Waist`, `Hips`, `Shoulders`, `Height`, `Sleeve`, `Neck`, `Inseam`).
   - Notice the **Glowing Green 3D Measuring Ring** on the 3D mannequin immediately jump to that exact body part.
4. **Morph the 3D Model Live:**
   - **Drag the Gold Slider Bar** left or right to watch the 3D mannequin expand or contract at 60 FPS.
   - Or tap **`-2`**, **`-`**, **`+`**, **`+2`** for precision adjustments, or type the exact number in the box.
5. **Apply a Savile Row Preset (Optional):** Tap **`EU 46 / Slim`**, **`EU 48 / Athletic`**, **`EU 50 / Regular`**, **`EU 52 / Executive`**, or **`EU 54 / Sovereign`** to load a calibrated baseline.
6. Tap **`LOCK MEASUREMENTS & UPLOAD CLOTHING STYLE TO MODEL IN 3D →`**.

---

### Stage 2: Uploading a Clothing Style & AI 3D Replication
1. In **`02. AI Style`**, upload any reference photo of a suit, blazer, tuxedo, overcoat, or tunic:
   - Tap **`Upload Clothing Photo`** to pick an image from your gallery/device.
   - Or tap **`Snap with Camera`** to photograph an outfit or fabric swatch directly.
2. **Automatic AI & Pixel Extraction:**
   - The app extracts the garment's **dominant fabric color**, **secondary weave highlight**, and **texture contrast pattern** from your photo, uploads the image to Supabase Storage (`reference_photos`), and wraps the synthesized PBR weave onto your 3D avatar.
   - On Web, you can also toggle **`PHOTO TEXTURE: ON`** in the 3D header to project your raw uploaded photo directly onto the 3D garment surface.
3. **Customize Silhouette, Weave & Swatch:**
   - **Silhouette:** Switch between `Double-Breasted Suit`, `Single-Breasted Blazer`, `Evening Tuxedo`, `Sovereign Overcoat`, and `Mandarin Tunic`—each automatically scales to your Stage 1 measurements.
   - **Weave Pattern:** Choose `Chalk Pinstripe`, `Herringbone`, `Houndstooth`, `Cavalry Twill`, or `Silk Barathea`.
   - **Fabric Swatch:** Pick from 7 curated Savile Row cloths or keep your uploaded photo's extracted palette.
4. Tap **`FINE-TUNE 3D FIT EASE & INSPECT TENSION HEATMAP →`**.

---

### Stage 3: 3D Avatar Generation & Real-Time Wrapping
- Review the **Parametric 3D Avatar Telemetry** (Hermite vertex node count, PBR weave GSM weight, acromion shoulder pitch, and floating horsehair canvas drape stiffness).
- Tap **`FINE-TUNE MICRO-FIT & HEATMAP →`** to proceed to Stage 4.

---

### Stage 4: Micro-Fit Adjustments, Tension Heatmap & Wireframe
1. Fine-tune how closely the garment sits over your body measurements:
   - **Chest Canvas Ease Allowance:** `-4.0 cm` (razor slim) to `+8.0 cm` (relaxed drape). Savile Row standard is `+2.0 cm`.
   - **Waist Dart Suppression:** `-6.0 cm` (sculpted hourglass pinch) to `+4.0 cm` (straight cut). Savile Row standard is `-2.0 cm`.
   - **Sleeve Forearm & Cuff Taper:** `-3.0 cm` to `+3.0 cm`.
2. **Choose Collar & Lapel Architecture:** Tap **`Savile Peak Lapel`**, **`Neapolitan Notch`**, **`Satin Shawl Collar`**, or **`Imperial Mandarin`**—watch the 3D collar geometry rebuild immediately.
3. **Inspect Zonal Tension Telemetry:** Toggle **`FIT TENSION HEATMAP`** on the 3D viewer and check the 5-zone diagnostic table (`Chest & Pectoral`, `Waist & Cinched Dart`, `Hips & Seat`, `Shoulder & Deltoid`, `Sleeve Crown`).
4. Tap **`PROCEED TO DESIGN SIGN-OFF →`**.

---

### Stage 5: Digital Sign-Off & Order Submission
1. Review your **Locked 3D Specification & Order Dossier**, which pairs your reference photo, fabric composition, 8 canonical body measurements, and micro-fit ease settings.
2. Ensure the **Digital Sign-Off Checkbox** is checked.
3. Tap **`LOCK 3D SPEC & SUBMIT BESPOKE ORDER TO WORKSHOP →`**.
   - Your order is created with a unique reference code (e.g., `ATL-2026-8841`) and status `pending_allocation`.

---

### Stage 6: Admin Workshop Allocation & Scheduling
1. Tap the **`WORKSHOP ADMIN`** tab in the top navigation bar (or switch your role to **Workshop Admin** in the `ACCOUNT` tab).
2. Locate the newly submitted commission (highlighted with a Champagne Gold border and `PENDING ALLOCATION` badge).
3. **Inspect 3D Spec Snapshot:** Review the client's reference photo and locked biometric chips (`Height`, `Chest + Ease`, `Waist + Dart`, `Shoulder`, `Sleeve`, `Collar`).
4. **1. Assign Master Tailor & Cutting Station:** Select one of the 4 specialist Master Tailors:
   - *Lord Julian Vance* (Station I • Savile Row Cutting Table A)
   - *Maestro Matteo Conti* (Station II • Via Montenapoleone Wing)
   - *Chief Adewale Okonkwo* (Station III • Victoria Island Bespoke Guild)
   - *Madame Céleste Laurent* (Station IV • Place Vendôme Atelier)
5. **2. Schedule Expected Delivery Date:** Tap a preset (`Express 14 Days`, `Savile Standard 21 Days`, `Haute Couture 30 Days`) or enter a custom `YYYY-MM-DD` date.
6. Tap **`ALLOCATE MASTER TAILOR & PUSH REALTIME DISPATCH →`**.
   - You can also advance the order through **`In Production`**, **`24-Pt Quality Check`**, **`Dispatched`**, and **`Delivered`** using the milestone strip at the bottom of the card.

---

### Stage 7: Real-Time Dispatch Notification & 5-Stage Production Tracker
1. The moment the Workshop Admin allocates a Master Tailor, two things happen in real time:
   - An **Expo Push Notification** is triggered on the device.
   - A **⚡ REALTIME WORKSHOP DISPATCH** gold banner slides down at the top of the app revealing the assigned Master Tailor's name, workshop station, and expected delivery date.
2. Open the **`ORDERS`** tab to view the **Allocated Master Tailor Card** and the **5-Stage Savile Row Live Production Tracker**:
   - `1. 3D Spec Locked & Awaiting Allocation`
   - `2. Master Tailor Allocated & Pattern Cutting`
   - `3. 24-Point Savile Row Quality Inspection`
   - `4. Dispatched via White-Glove Courier`
   - `5. Delivered & Wardrobe Signed Off`

---

### Stage 8: Paystack / Stripe Checkout & Official PDF Tax Invoice
1. In the **`ORDERS`** tab, tap **`SETTLE COMMISSION VIA PAYSTACK / STRIPE →`**.
2. Choose **`PAYSTACK CHECKOUT`** or **`STRIPE GLOBAL`**, review the 7.5% Luxury Bespoke VAT breakdown, and tap **`AUTHORIZE & GENERATE TAX RECEIPT →`**.
3. The order status updates to **`PAID`** with a verified transaction reference (`PSK-...` or `STP-...`).
4. Tap **`DOWNLOAD OFFICIAL PAID TAX RECEIPT (ATL-2026-XXXX) ⬇`**:
   - Generates a print-ready A4 Savile Row **Official Tax Invoice & Locked 3D Biometric Dossier PDF** via `expo-print` and opens the native share/save sheet via `expo-sharing`.

---

## 4. Role-Based Access Control (RBAC) & Instant Role Switcher

Open the **`ACCOUNT`** tab at any time to:
- **Instant 1-Tap Role Switcher:** Switch between **Bespoke Client**, **Workshop Admin**, and **Master Tailor** in a single tap to test the entire 8-stage client-to-workshop-to-client loop on one device.
- **Supabase Auth Sign-In / Sign-Up:** Authenticate with email, password, role, phone, and tailor specialty against your live Supabase project.

---

## 5. Anatomical Measurement Reference Chart (Savile Row Standard)

| Measurement | How to Measure Accurately | Typical Range |
| :--- | :--- | :--- |
| **Chest** | Horizontal tape around the fullest part of the chest and shoulder blades, arms relaxed at sides. | `88 – 126 cm` (`34.5 – 49.5 in`) |
| **Natural Waist** | Around the narrowest part of the torso (just above the hip bone), breathing normally. | `72 – 114 cm` (`28.5 – 45.0 in`) |
| **Seat / Hips** | Horizontal tape around the fullest prominence of the pelvis/seat with pockets empty. | `88 – 128 cm` (`34.5 – 50.5 in`) |
| **Shoulder Width** | From the outer edge of the left acromion bone across the upper back to the right acromion bone. | `41 – 54 cm` (`16.0 – 21.3 in`) |
| **Total Height** | Barefoot stature from heel to crown of head standing against a vertical wall. | `160 – 202 cm` (`63.0 – 79.5 in`) |
| **Sleeve Pitch** | From the shoulder acromion seam down over a slightly bent elbow to the wrist prominence. | `58 – 70 cm` (`22.8 – 27.5 in`) |
| **Collar / Neck** | Around the base of the neck where a dress shirt collar sits, allowing one index finger of ease. | `36 – 46 cm` (`14.2 – 18.1 in`) |
| **Trouser Inseam** | From the crotch fork intersection straight down the inside leg to the ankle shoe break. | `74 – 90 cm` (`29.1 – 35.4 in`) |

---

## 6. Supabase Backend & Edge Function Deployment Guide

To connect the app to your own live Supabase cloud instance (optional—the app includes full offline-resilient studio state out of the box):

1. **Apply Database Migration:**
   Run the SQL script in [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) in your Supabase SQL Editor.
2. **Deploy AI Vision Edge Function:**
   ```bash
   supabase functions deploy process-garment-style
   supabase secrets set OPENAI_API_KEY=sk-your-openai-key
   ```
3. **Configure Environment Variables:**
   Create a `.env` file in `MyFashionApp/`:
   ```ini
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
