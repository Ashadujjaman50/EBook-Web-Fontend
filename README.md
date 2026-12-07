# AKHOR Web Studio (অক্ষর ওয়েব)

**নিজের লেখা, নিজের পৃথিবী** — Online-Only Bengali & English Book Writing Studio, Reader, and Scene Notes web application for the **AKHOR** ecosystem, synced live with **EBook BackEnd (PostgreSQL + S3)** and **AKHOR Android App**.

---

## Features

- **Dual Authentication (`/login`)**
  - **Google Sign-In:** Firebase Web SDK (`GoogleAuthProvider`) authenticated against `/api/auth/session`.
  - **QR Code Login:** Live QR session (`/api/auth/qr/create`, `/api/auth/qr/status/:sessionId`) scanned from the AKHOR Android App (`Settings → Link Web`).
- **Google Docs-Style Writing Studio (`/editor/[bookId]/[chapterId]` & `/studio`)**
  - TipTap / ProseMirror rich-text editor with `RichBlock[]` bidirectional sync (`src/lib/editor/richBlocks.ts`).
  - **Page Setup:** `A4`, `Letter`, `A5 Book`, `Pageless` page widths, `Narrow`/`Normal`/`Wide`/custom padding margins, `Zoom` (`75%`–`125%`), and **Page Color** (`White`, `Warm Cream`, `Sepia`, `Night Ink`).
  - **Typography:** All 6 AKHOR fonts (`Noto Serif Bengali`, `Noto Sans Bengali`, `Hind Siliguri`, `Lora`, `Plus Jakarta Sans`, `System Font`) switchable directly inside the editor toolbar.
  - **Media & Dividers:** Upload from computer (`/api/media/upload`), insert by URL, paste/drag-and-drop images (`Ctrl+V`), **Default Scenes (8 mobile plates)**, Google Docs drag-to-resize + text wrap (`Break text`, `Wrap Left`, `Wrap Right`, `In line`), `Small`/`Medium`/`Full` presets, inline caption/replace/remove, and removable `✦` literary dividers.
- **Library & Cover Designer (`/library`, `/books/[id]`)**
  - App-parity **Create New Book** & **Design Book Cover** (`Classic Spine`, `Editorial Frame`, `Botanical Art`, `Minimal Type`, `Duotone Arch`, `bgHex|titleHex` palettes, Default Scenes, and custom cover upload).
  - Two-column Book Details view with Chapter Rename & Delete confirmation.
  - **Private Book Lock:** PBKDF2 (`pbkdf2_sha256:120000`) PIN verification matching Android to protect locked books.
- **Paragraph & Scene Notes (`/notes`)**
  - Create, edit, reorder (`↑`/`↓`), delete, and **Combine into Story** (into a new book or existing book chapter).
- **Reader Mode (`/reader/[bookId]`)**
  - Synced typography and independent Web Paper Themes (`Paper Light`, `Warm Sepia`, `Night Ink`).
- **Settings & Device Management (`/settings`)**
  - Independent Web Theme (`SYSTEM` / `LIGHT` / `DARK`) with zero-flash pre-paint initialization.
  - Account controls, Private Lock toggle & Change PIN (`Current PIN`, `New PIN`, `Confirm New PIN`), and **Device Management** (`/api/auth/devices`).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS v4 + CSS custom properties (Sage & Cream / Deep Forest)
- **Editor:** TipTap (`@tiptap/react`, `@tiptap/starter-kit`, custom NodeViews)
- **State & Data:** TanStack Query (`@tanstack/react-query`) + Zustand
- **Auth & QR:** `firebase/auth`, `qrcode.react`

---

## Setup & Run Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and set your backend URL and Firebase Web config:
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
