# FORMOS (فورموس) — Gym Operating System

**The right arm of every gym-goer.** Studio-grade 3D, bilingual AR/EN, local-first, **$0 forever**.

- 100% free for all users — no tiers, no paywalls, no ads, no watermarks.
- Local-first / offline-first from second zero. PWA-installable. No account, ever forced.
- All intelligence is a deterministic pure-TypeScript rules engine (`src/engines/`). No LLM/AI dependency.
- No food prices anywhere — Egyptian foods carry `budgetTier` only (`اقتصادي / متوازن / عالي`).

## Stack

React 18 · Vite · TypeScript (strict) · Tailwind CSS · @react-three/fiber + drei (Three.js) ·
Zustand · Dexie (IndexedDB) + OPFS · Vitest · hash router with lazy routes.
**No backend** — everything is static-hostable (Cloudflare Pages / GitHub Pages / Vercel Hobby — all $0).

## Development

```powershell
npm install
npm run dev        # local dev server
npm run test       # engine unit tests (Vitest)
npm run build      # tsc -b && vite build
```

## 3D anatomy model

Primary asset path: `public/models/anatomy_v1.glb` (Draco-compressed, ≤2MB, per-muscle node
names matching `meshId` in `src/data/muscles.json`). **The file is optional at dev time** —
if absent or corrupt, the app engages the first-class procedural fallback
(`src/three/ProceduralAnatomyFallback.tsx`) with identical mesh IDs, interactions, layer
toggling, emissive selection, heatmap colors, and force arrows. It logs once to console and
never crashes.

## Sync

- **Tier 0 (default, always on):** IndexedDB autosave (debounced 500ms, LWW by deviceId +
  version), OPFS asset cache with IndexedDB fallback, one-click `.gymos` gzip export/import,
  QR transfer for compact payloads (program template / single day log).
- **Tier 1 (optional):** Google Drive `appDataFolder` backup. Set `VITE_GOOGLE_CLIENT_ID` in
  `.env` to enable; **when unset, the entire Tier 1 UI is hidden gracefully.** Scope:
  `https://www.googleapis.com/auth/drive.appdata` only — backups land in the owner's own
  hidden 15GB quota ($0 for us). Exponential backoff on 429/503. No OTP emails, no magic
  links, no email service of any kind.

## Storage scale (no server, nothing to scale)

Static hosting only; the GLB is served from CDN-cached `public/models/`; per-user data never
touches any server we run.

## Out of scope (cancelled — not built, not stubbed)

Music sync with rest timer · Bluetooth/Wi-Fi Direct gym crowd check-in · P2P QR exercise
videos · progress photos · supplement reminder notifications · social feeds · server-side
user data storage.

## ⚠ Pre-launch license checklist (MANDATORY before public launch)

**Verify the exact LICENSE files in each source repository before going public:**

- **Z-Anatomy** — models: CC BY-SA 4.0 © Gauthier Kervyn & Z-Anatomy Contributors. The adapted
  `.glb` and derivatives must carry the same CC BY-SA 4.0 terms; scripts GPL-3.0.
- **free-exercise-db** — data: The Unlicense (public domain). **Images are NOT public domain —
  they are excluded**; FORMOS uses its own icon set (Lucide, ISC).
- Fonts: Cairo & Inter via @fontsource — SIL OFL 1.1.
- Every npm dependency listed on the in-app Credits page (`/#/credits`).

FORMOS is $0 forever: static hosting only, no paid APIs, no paid assets, no watermarks.

*made with FORMOS — free forever*