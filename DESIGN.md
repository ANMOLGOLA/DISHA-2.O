# DISHA (दिशा) Design System Specification

## 1. Overview & Taste Rules
DISHA (Disruption Intelligence & Safe Highway Advisor) embodies a calm, high-precision national infrastructure mission control room tailored for Bharat's North-East corridor.
- **Strict Text Budget:** Headlines ≤ 8 words, Sub-lines ≤ 20 words, Card text ≤ 12 words, Paragraphs ≤ 2 lines.
- **Visual-First:** Data, maps, SVG motion, and numeric telemetry carry the narrative.
- **National Restraint:** Saffron (`#FF9933`), Deep Navy Chakra Blue (`#2F4BC0`), Bharat Green (`#138808`), and Warm Paper Cream (`#F6F1E7`). Hairline tricolour accent only; no decorative flags or kitsch.
- **Data Integrity & Honesty:** Saffron is strictly reserved for Brand + Primary CTA; it is NEVER used for map data. All synthetic/demonstration states carry a visible `Simulated` badge.

---

## 2. Color Palette & Tokens

### Core Foundation
| Token | Hex Value | Usage |
|---|---|---|
| `night-950` | `#070D1F` | Deep console base background |
| `night-900` | `#0B1533` | Primary structural panels & glass drawers |
| `night-800` | `#111E45` | Raised cards, hover states, sub-containers |
| `chakra-500` | `#2F4BC0` | Secondary accent, interactive links, focus rings |
| `saffron-500` | `#FF9933` | Brand accent & Primary CTA button ONLY |
| `saffron-600` | `#E67E1A` | Primary CTA active/hover state |
| `bharat-green` | `#138808` | Subtle tricolour hairline brand motif |
| `paper-50` | `#F6F1E7` | Warm editorial landing section background |
| `ink-900` | `#0E1530` | Text on paper background |
| `mist-300` | `#B8C2DD` | Muted secondary text & telemetry labels on dark |

### Risk Telemetry (Triple-Coded for A11y)
Risk status is never indicated by color alone.
- **Low Risk (`risk-low` / `#2BB673`):** Solid 3px line + checkmark icon (`✓`)
- **High Risk (`risk-high` / `#FFC53D`):** Thicker 5px line + warning icon (`!`)
- **Blocked (`risk-blocked` / `#E5383B`):** 6px hatched/dash pattern + pulsing ring + cross icon (`✕`)

---

## 3. Typography
Installed via `@fontsource` for complete offline independence.

- **Display & Headlines:** `Bricolage Grotesque` (Weights: 700, 800; Letter-spacing: `-0.03em`)
- **UI & Body:** `Manrope` (Weights: 400, 500, 600; Line-height: `1.5`)
- **Data, Coordinates & KPIs:** `JetBrains Mono` (Weight: 500; `font-variant-numeric: tabular-nums`)
- **Devanagari Accents:** `Noto Sans Devanagari` (Weight: 600; strictly for दिशा and designated short labels)

### Type Scale
- `display-hero`: 88px (mobile 40px) / leading 1.05
- `display-lg`: 64px (mobile 32px) / leading 1.1
- `heading-1`: 40px / leading 1.15
- `heading-2`: 28px / leading 1.25
- `heading-3`: 20px / leading 1.35
- `body-lg`: 16px / leading 1.5
- `body-md`: 14px / leading 1.5
- `body-sm`: 12px / leading 1.4

---

## 4. Spacing, Shapes & Depth
- **Grid:** Strict 8-point baseline grid (`8px`, `16px`, `24px`, `32px`, `40px`, `48px`, `64px`).
- **Corner Radii:**
  - `rounded-card`: 12px
  - `rounded-panel`: 20px
  - `rounded-pill`: 9999px
- **Borders & Elevation:**
  - Standard border: `1px solid rgba(255, 255, 255, 0.12)`
  - Elevated card shadow: `0 8px 32px -4px rgba(7, 13, 31, 0.65)`
  - Visible focus ring: `2px solid #2F4BC0` with `2px offset`.

---

## 5. Signature Motifs & Motion
- **Ashoka Compass Brand Mark:** A precision 24-spoke navigational radar compass wheel merged with a navigational direction needle.
- **Topographic Contours:** Generative SVG isocline curves referencing Meghalaya & Assam elevation profiles.
- **Motion Principles:** Clean, functional `150ms–300ms ease-out` transitions. Full compliance with `prefers-reduced-motion`.
