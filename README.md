# Oculus Health

> **Clarity between visits, confidence every day.**  
> A preventative health, fitness, and nutrition companion uniting daily movement, rehabilitation tracking, wearable telemetry, and photo-backed clinical nutrition reporting in one calm interface.

---

## The Problem

Most chronic and preventable health challenges do not begin inside a clinic—they build quietly in everyday routines: unnoticed sodium and sugar intake, inconsistent physical activity, missed signs of overtraining or fatigue, and long stretches of silence between medical appointments.

- **For individuals:** Leaving a clinic without clear, low-friction tools makes it difficult to track what actually affects recovery, heart health, and metabolic balance.
- **For clinicians:** Doctors and dietitians are often forced to rely on fragmented patient recall rather than visual and quantitative records of diet and daily activity.
- **Across existing apps:** Fitness trackers, calorie counters, wearable dashboards, and social support groups live in separate silos.

## The Solution

**Oculus Health** bridges the gap between home and clinic by turning everyday habits into clear, readable health records while keeping daily consistency motivating and shareable:

1. **Preventative Movement & Rehab Tracking:** Live GPS activity recording, accessible route discovery, wearable vital syncing, and anatomical muscle-group logging for strength and physical therapy.
2. **Long-Term Baseline Analytics:** Multi-month trend comparisons that reveal sustainable progress or early fatigue against personal baselines.
3. **Dual-Mode Meal Scanning & Reporting:** Snap a photo of any meal to extract estimated calories, macronutrients, sodium, and sugar—then export either a **clinical Doctor Report** (photo + structured nutrient table + symptom notes) or an **encouraging 9:16 story card** built for **WhatsApp Status** and social accountability.

---

## Core Features

### 1. Live Workout Tracker & Sport Picker (`Record`)
- High-contrast dark-mode GPS map with live orange route polylines, start/finish markers, and directional path indicators.
- Instant sport selector across `Your Top Sports` (`Run`, `Ride`, `Workout`, `Yoga`, `Hike`, `Walk`) and categorized lists (`Foot Sports`, `Wheel Sports`, `Strength & Gym`, `Recovery & Rehab`).
- Supports live recording controls (`Start`, `Pause`, `Resume`, `Finish`), browser GPS simulation mode, and dynamic `km/m/kg` ↔ `mi/ft/lbs` unit conversion.

### 2. Strength & Physical Therapy Muscle Map
- Interactive front-and-back anatomical SVG silhouettes that shade worked or rehabilitated muscle groups across 4 intensity levels based on logged sets and volume.
- Manual muscle-group toggling for physical therapy, mobility, and recovery sessions.
- Complete session logs tracking `Elapsed Time`, `Total Volume`, `Total Sets`, and `Average Heart Rate`.

### 3. Wearable & Device Sync Hub
- Live heart-rate monitor pairing via **Web Bluetooth** (BLE Heart Rate Service `0x180D`) alongside client-side `.GPX`, `.FIT`, and `.TCX` workout file imports.
- Companion telemetry view displaying real-time timer, pace, distance, heart rate (bpm), and a color-coded **5-zone heart-rate arc gauge** (`Recovery`, `Easy`, `Tempo`, `Threshold`, `Max`).
- Extensible adapter layer for **Garmin Personal API**, **Android Health Connect**, and **Apple Health**.

### 4. Accessible Route Discovery (`Maps`)
- Interactive dark-mode map with suggested orange route overlays, live user location/heading indicator, `Layers` switcher, `3D` view toggle, and custom polyline route drawing.
- Filter routes by `Length`, `Elevation`, and `Surface` (`Paved`, `Trail`, `Mixed`) to match fitness level, mobility needs, or recovery goals.

### 5. Personalized Baseline Progress (`You → Progress`)
- Dual-series interactive area/line charts comparing current activity metrics (`Distance`, `Time`, `Elevation`, `Activities`) against historical windows (`Prior month`, `Prior 3 months`, `Prior year`).
- Automated percentage delta badges and plain-language summary insight cards.

### 6. AI Meal Scan, Doctor Reports & WhatsApp Status Cards
- **Meal Photo Analysis:** Estimates calories (`kcal`), `Protein`, `Carbs`, `Fat`, `Fiber`, `Sodium (mg)`, and `Sugar (g)` from a meal photo.
- **`Doctor Report` Mode (4:5 Clinical Card):** Pairs the uncropped meal photo with a structured nutrition table, dietary watch flags (e.g., *High Sodium Watch*, *Low Sugar*), timestamp, and user symptom/medication notes—available in dark or print-friendly light theme for direct sharing with a clinician.
- **`Social / Status` Mode (9:16 Story Card):** Overlays meal stats, a macro split bar, a tailored encouraging quote (with quote shuffle & custom editing), and the **Oculus Health** watermark onto the meal or workout photo.
- **Client-Side PNG & Web Share Export:** Renders high-resolution PNG cards locally via HTML5 Canvas and triggers native file sharing (`navigator.share`) for one-tap posting to **WhatsApp Status** or direct **WhatsApp / Email** delivery to a doctor.

### 7. Supportive Community Feed & Discussions (`Home` & `Groups`)
- Activity stream displaying workout milestones, route/muscle cards, achievement badges, kudos counters, and threaded comment discussions to keep users accountable together.

---

## Interface & Design System

- **Navigation Shell:** Persistent 5-tab mobile-first navigation (`Home` | `Maps` | `Record` | `Groups` | `You`) with draggable bottom sheets over full-bleed maps and anatomical views.
- **Color Palette:**
  - **Primary Background:** `#0F0F10` (Deep Obsidian)
  - **Elevated Surfaces / Cards:** `#1A1A1C`
  - **Primary Accent:** `#FC4C02` (Active routes, worked muscles, current-period charts, primary actions)
  - **Historical / Clinical Comparison Accent:** `#2DD4BF` (Baseline comparison lines & macro indicators)

---

## Tech Stack

- **Frontend:** React, TypeScript, Tailwind CSS
- **Data Visualization & Mapping:** Recharts (progress analytics), Leaflet / MapLibre GL or Google Maps JS API (dark-mode routing), custom interactive SVG (anatomical muscle map)
- **Media & Export:** HTML5 Canvas API (client-side 9:16 & 4:5 PNG card rendering), Web Share API (`navigator.share`), Web Bluetooth API (`0x180D` HR telemetry)
- **AI & Persistence:** Google Gemini API (meal nutrition estimation & contextual motivational quotes), `localStorage` / Firebase (optional cloud sync)

---

## Getting Started

### Prerequisites
- Node.js `>= 18.x`
- A **Google AI Studio / Gemini API key** (for meal photo analysis and dynamic quote generation)
- *(Optional)* A **Google Maps API key** if using native Google Maps tiles instead of open dark vector tiles

### Installation
