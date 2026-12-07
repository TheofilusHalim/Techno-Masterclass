# Titipin — Design Direction (`DESIGN.md`)

## Identity

- **Product:** Titipin — Smart Digital Locker (IoT locker rental mobile app for students, commuters, and travelers across Surabaya & Sidoarjo, starting at Petra Christian University).
- **Platform:** Android mobile app (Capacitor portrait-locked, primary viewport `360px–390px`, max container `430px`) and companion web preview.
- **Identity Motif:** The rounded smart-locker door frame (`T-Locker` monogram with luminous mint digital latch) paired with ticket-style dashed dividers for VIP membership perks and digital receipts.

## Personality & Mood

- **Personality:** Trustworthy, brisk, utilitarian-warm, and calm under time pressure (users are carrying bags or helmets and need to locate, book, scan QR, unlock, or pay in seconds).
- **Mood:** Daylight-ready crisp utility — clean white working surfaces anchored by deep Titipin emerald headers and deliberate functional status colors.
- **Theme:** Fixed Light Mode for outdoor and campus legibility when scanning QR codes or checking locker availability; dark surfaces are used only inside the live QR camera viewport.

## Dials

`Dial: ENERGY 2 / RHYTHM 2 / MOTION 1`

- **ENERGY 2 (Balanced):** Confident Indonesian super-app clarity — strong green brand headers with calm, high-contrast white working surfaces.
- **RHYTHM 2 (Consistent with intentional breaks):** Reliable navigation and list density with distinct visual hierarchy for primary focal cards (active locker countdown, VIP membership card, ticket-style benefit rows).
- **MOTION 1 (Functional only):** Responsive tap/focus feedback and clean tab/modal transitions; no decorative floating, bouncing, or scroll-jacking animations.

## Color Palette

Active palette is capped at 2 core brand greens + 1 VIP accent, plus neutral surfaces and semantic status colors:

- **Core Brand Emerald:** `#15803D` (primary actions, headers), `#166534` / `#084F28` (deep gradient anchor), `#10B956` (icon gradient highlight, active state)
- **Mint Accent Tint:** `#DCFCE7` (soft green highlight surface), `#9DEFC7` (digital latch accent on logo)
- **VIP Accent (deliberate, VIP membership only):** `#D97706` / `#F59E0B` (amber/gold crown & VIP highlights)
- **Neutrals:** `#FFFFFF` (cards & primary canvas), `#F8FAFC` / `#F3F4F6` (page backdrop), `#111827` (primary ink), `#4B5563` / `#6B7280` (secondary ink), `#E5E7EB` (1px hairline borders)
- **Semantic Status (functional only):** Available `#16A34A`, Overdue / Fine / Destructive `#E11D48` (`rose-600`)

## Typography

- **Primary Typeface:** `Inter` (`system-ui, sans-serif` fallback) — chosen for crisp Indonesian & numeric legibility on compact mobile screens (`360px–390px`).
- **Numeric Discipline:** Use `tabular-nums` for live countdown timers, locker numbers (`M-07`), prices (`Rp 15.000`), and transaction counts.
- **Hierarchy:**
  - Page title: `20px–24px`, bold (`700–800`), tight tracking
  - Section / card heading: `14px–16px`, bold (`700`)
  - Body & controls: `12px–14px`, medium/regular (`400–600`)
  - Metadata / labels: `11px–12px`, medium (`500`) — avoid sub-10px text or stretched all-caps headings

## Surface, Radius & Elevation

- **Radius Scale (hierarchy by element type):**
  - Modals & bottom sheets: `24px` (`rounded-3xl`)
  - Cards & grouped lists: `16px` (`rounded-2xl`)
  - Primary buttons & form inputs: `12px` (`rounded-xl`)
  - Short status tags & filter chips only: `9999px` (`rounded-full`)
- **Borders & Shadows:** Most cards rest flat on `1px solid #E5E7EB` with minimal `shadow-xs`. Larger elevation shadows are reserved strictly for floating layers (BottomNav, Scan QR FAB, sticky checkout/CTA bars, open modals).
- **Glassmorphism Cap:** Matte solid surfaces by default; translucent blur allowed only on camera viewfinder overlays or dark hero chips (max 1–2 elements per screen).

## Mobile Layout & Ergonomics

- **Zero horizontal overflow** at `360px` and `390px` portrait widths.
- **Tap Targets:** Minimum `44px x 44px` hit areas on interactive controls.
- **Bottom Clearance:** Scrollable content includes adequate bottom padding so footers and last list rows never collide with the bottom navigation bar or floating Scan QR button.
- **Concise Labels:** Filter pills and tabs use 1–2 short words so labels never truncate with ellipsis on `360px` screens.

## Icons, Imagery & Copy Voice

- **Icons:** Clean stroke icons (`lucide-react`) matched to functional meaning and custom vector `<TitipinLogo />` for brand marks. **Zero emojis** in UI components, notifications, or release notes.
- **Copy Voice:** Natural Indonesian (with English toggle), direct, concrete, and evidence-backed. Every CTA names the exact action (e.g., "Pesan Loker Sekarang", "Bayar Denda", "Cek benefitmu"). No hype buzzwords, no fabricated statistics, no placeholder testimonials.
