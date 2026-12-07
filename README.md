# AKHOR Web Studio (অক্ষর ওয়েব)

**নিজের লেখা, নিজের পৃথিবী** — Fast, local-first Bengali & English Book Writing Studio, Literary Reader, and Scene Notes web application for the **AKHOR (অক্ষর)** ecosystem, synced live with **AKHOR Backend** and **AKHOR Android App**.

- **Backend API:** https://github.com/Ashadujjaman50/EBook-Application-BackEnd
- **Android App:** https://github.com/Ashadujjaman50/EBook-Application-Kotlin

---

## Key Features

- **Local-First Instant Performance**
  - Persistent `localStorage` session & workspace cache (`src/lib/localCache.ts`) hydrates books, chapters, notes, and preferences synchronously before first paint — zero reload flash or empty-state flicker.
  - Background route prefetching (`router.prefetch`) and silent 60-second background sync keep navigation instantaneous across all pages.
- **Dual Authentication (`/login`)**
  - **Google Sign-In:** Firebase Web SDK (`GoogleAuthProvider`) authenticated against `/api/auth/session`.
  - **QR Code Login:** 90-second live QR handshake scanned from the AKHOR Android App (`Settings → Link Web`).
- **Google Docs-Style Writing Studio (`/editor/[bookId]/[chapterId]` & `/studio`)**
  - TipTap / ProseMirror rich-text editor with bidirectional `RichBlock[]` sync (`src/lib/editor/richBlocks.ts`).
  - **Rich Formatting:** Headings, **Font Size (`- / input / +` Google Docs style)**, **Line & Paragraph Spacing** (`Single`, `1.15`, `1.5`, `Double`, space before/after paragraph), Bold/Italic/Underline/Strikethrough, Text Color, Highlight, Alignment, Lists, Quotes, and removable `✦` literary dividers.
  - **Page Setup:** `A4`, `Letter`, `A5 Book`, `Pageless`, margin presets (`Narrow`/`Normal`/`Wide`/custom), Zoom (`75%`–`125%`), and **Page Color** (`White`, `Warm Cream`, `Sepia`, `Night Ink`).
  - **Typography:** All 6 AKHOR fonts (`Noto Serif Bengali`, `Noto Sans Bengali`, `Hind Siliguri`, `Lora`, `Plus Jakarta Sans`, `System Font`).
  - **Inline Images:** Upload from computer (`/api/media/upload`), insert by URL, paste/drag-and-drop (`Ctrl+V`), **Default Scenes (8 plates)**, drag-to-resize, wrap modes (`Break text`, `Wrap Left`, `Wrap Right`, `In line`), `Small`/`Medium`/`Full` presets, and double-click inline caption editing.
- **Library, Book Details & Export (`/library`, `/books/[id]`)**
  - Unified 50/50 **Create New Book** & **Edit Book Details** modal and non-scrollable 2-column **Design Book Cover** modal (`Classic Spine`, `Editorial Frame`, `Botanical Art`, `Minimal Type`, `Duotone Arch`, color palettes, Default Scenes, and custom upload).
  - Android-style **Book Options** menu (`Edit Book Details`, `Change Cover`, `Archive/Unarchive`, `Move to Private`, `Delete Book`).
  - **Print & Export:** One-click **Print**, direct **PDF download** (`jsPDF` + `html2canvas` with full Bengali ligature rendering), **HTML**, and **Plain Text (.txt)**.
  - **Public Share Link (`/share/[token]`):** Generates a public readable link shareable on Facebook, WhatsApp, or X — readable without login, with theme switcher & chapter navigation.
  - **Private Shelf Lock:** PBKDF2 (`pbkdf2_sha256:120000`) PIN verification matching Android.
- **Immersive Reader (`/reader/[bookId]`)**
  - Opens directly to any clicked chapter (`?chapter=<id>`) or resumes from `lastReadChapterId`.
  - Automatically tracks & syncs chapter completion (`isRead`) and book reading progress bar (`0%–100%`).
  - Independent Web Paper Themes (`Paper Light`, `Warm Sepia`, `Night Ink`).
- **Scene Notes (`/notes`) & Settings (`/settings`)**
  - Create, edit, reorder (`↑`/`↓`), delete, and **Combine into Story**.
  - Independent Web Theme (`SYSTEM` / `LIGHT` / `DARK`) with zero-flash pre-paint script, Private Lock & Change PIN, and **Device Management** (`/api/auth/devices`).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS v4 + CSS custom properties (Sage & Cream / Deep Forest)
- **Editor:** TipTap (`@tiptap/react`, `@tiptap/starter-kit`, custom ProseMirror extensions & NodeViews)
- **State & Caching:** TanStack Query (`@tanstack/react-query`) + Zustand + `localStorage` local-first cache
- **Export & QR:** `jspdf`, `html2canvas`, `qrcode.react`
- **Auth:** `firebase/auth`

---

## Setup & Run Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local`:
   ```env
   NEXT_PUBLIC_API_BASE_URL=https://fs1mdevn97ytaxa1kcqm7zdd.sin.prisma.build
   NEXT_PUBLIC_FIREBASE_API_KEY=...
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=akhor-51c1d.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=akhor-51c1d
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=akhor-51c1d.firebasestorage.app
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=67080433216
   NEXT_PUBLIC_FIREBASE_APP_ID=...
   ```

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Typecheck & Production Build:**
   ```bash
   npx tsc --noEmit
   npm run build
   npm start
   ```
