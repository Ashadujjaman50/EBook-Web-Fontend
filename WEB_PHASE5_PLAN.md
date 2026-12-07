# AKHOR (অক্ষর) — Phase 5: Full Online Web Frontend Plan (`EBook Web Fontend`)

এই ডকুমেন্টটি **AKHOR** প্রজেক্টের **Phase 5 (Web Version)**-এর চূড়ান্ত আর্কিটেকচার ও বাস্তবায়ন পরিকল্পনা।
AKHOR Web হবে **সম্পূর্ণ Online-Only মোড** (কোনো Offline Mode বা Guest Mode থাকবে না) এবং শুধুমাত্র সেই ব্যবহারকারীরাই Web ব্যবহার করতে পারবেন যারা আগে **মোবাইল AKHOR অ্যাপ থেকে Online Mode অন** করেছেন।

---

## ১. মূল নিয়ম ও অ্যাক্সেস পলিসি (Core Rules)

1. **Full Online Mode (No Offline / No Guest Mode):**
   - Web-এ কোনো IndexedDB / অফলাইন স্টোরেজ বা লোকাল Guest ডাটাবেজ থাকবে না।
   - প্রতিটি রিড, রাইট, অটো-সেভ, ইমেজ আপলোড ও ডিলিট সরাসরি লাইভ ব্যাকএন্ড (`https://fs1mdevn97ytaxa1kcqm7zdd.sin.prisma.build/`) ও PostgreSQL-এর সাথে লাইভ কাজ করবে।
   - নেটওয়ার্ক বিচ্ছিন্ন হলে অস্থায়ী কানেকশন ব্যানার দেখাবে এবং কানেকশন ফিরলেই লাইভ স্টেট রিফ্রেশ হবে।

2. **Mobile-First Online Mode Activation Gate (Alert):**
   - শুধু **মোবাইল AKHOR অ্যাপে সাইন-ইন করে Online Mode অন করা ইউজাররাই** Web অ্যাক্সেস পাবেন (`users.web_access_enabled = TRUE`)।
   - কোনো ইউজার Web-এ লগইন করলে যদি তার অ্যাকাউন্টে মোবাইল অ্যাপ থেকে Online Mode অন করা না থাকে (`web_access_enabled = FALSE`), তবে Web ড্যাশবোর্ডে প্রবেশ আটকে দিয়ে একটি স্পষ্ট **Alert ডায়লগ/স্ক্রিন** দেখাবে:
     > *"Web ব্যবহারের আগে অনুগ্রহ করে আপনার মোবাইল AKHOR অ্যাপের Settings থেকে **Online Mode** চালু করুন।"*
     *(সাথে "পুনরায় যাচাই করুন (Check Again)" ও "Sign out" বাটন থাকবে।)*

3. **Web-এ ২টি লগইন পদ্ধতি (Dual Login):**
   - **পদ্ধতি ১ — Sign in with Google:** Firebase Web SDK (`GoogleAuthProvider`) দিয়ে Google লগইন → `POST /api/auth/session` → `web_access_enabled` যাচাই।
   - **পদ্ধতি ২ — QR Code Scan Login (Mobile App Verified):**
     - Web লগইন স্ক্রিনে একটি লাইভ **QR Code** দেখাবে।
     - ইউজার মোবাইল AKHOR অ্যাপ (যেখানে ইতিমধ্যে লগইন ও Online Mode অন আছে) থেকে **Settings → Link Web (Scan QR Code)** দিয়ে ওই QR কোড স্ক্যান ও কনফার্ম করলে সাথে সাথে Web-এ লগইন সফল হয়ে যাবে।

---

## ২. QR Code Login ও Online Gate ফ্লো (Backend + Android + Web)

```mermaid
sequenceDiagram
    participant W as AKHOR Web (Browser)
    participant B as EBook BackEnd (Prisma Cloud)
    participant M as AKHOR Android App

    W->>B: POST /api/auth/qr/create
    B-->>W: { sessionId, qrToken, expiresAt }
    W->>W: Show QR Code + Listen SSE /api/auth/qr/stream/:sessionId
    M->>M: User scans QR via Settings -> Link Web
    M->>B: POST /api/auth/qr/verify (Bearer Firebase ID Token + { sessionId, qrToken })
    B->>B: Verify Mobile Token & Check/Confirm Online Mode -> Issue Signed Web Session JWT
    B-->>M: 200 OK (Web Linked)
    B-->>W: SSE Event { status: "AUTHENTICATED", webToken, user }
    W->>W: Save Web Session Token -> Redirect to Home / Studio
```

### ব্যাকএন্ড (`EBook BackEnd`) ও অ্যান্ড্রয়েডে (`EBook Android`) যা যুক্ত করতে হবে:
1. **PostgreSQL (`users` টেবিল ও নতুন `web_qr_sessions` টেবিল):**
   - `users` টেবিলে `web_access_enabled BOOLEAN NOT NULL DEFAULT FALSE`, `web_access_enabled_at BIGINT`.
   - `web_qr_sessions` (`session_id PK`, `qr_token`, `status` [`PENDING`/`APPROVED`/`EXPIRED`], `approved_uid`, `expires_at`, `created_at`).
2. **নতুন Backend Endpoints (`routes/auth.js` + `middleware/auth.js`):**
   - `PUT /api/auth/online-mode` (Android থেকে টগল করলে `web_access_enabled = true/false` আপডেট)।
   - `POST /api/auth/qr/create` (Public: Web-এর জন্য ৩০–৯০ সেকেন্ড মেয়াদের QR সেশন তৈরি)।
   - `GET /api/auth/qr/stream/:sessionId` / `GET /api/auth/qr/status/:sessionId` (Web লিসেনার)।
   - `POST /api/auth/qr/verify` (Authenticated Android Bearer Token দিয়ে QR অনুমোদন ও Signed Web JWT ইস্যু)।
   - `middleware/auth.js`: Firebase ID Token-এর পাশাপাশি BackEnd-ইস্যুকৃত **Signed Web Session JWT** যাচাই সাপোর্ট।
3. **Android App (`EBook Android`):**
   - **SettingsScreen**-এ **"Online & Web Access"** কার্ড:
     - `Online Mode for Web` সুইচ (`PUT /api/auth/online-mode`)।
     - `Scan QR to Login on Web` বাটন → ক্যামেরা QR স্ক্যানার (CameraX + ML Kit Barcode Scanning) → `POST /api/auth/qr/verify` কল।

---

## ৩. প্রস্তাবিত টেক-স্ট্যাক (`EBook Web Fontend`)

- **Framework:** **Next.js (App Router) + TypeScript**
- **Styling:** **Tailwind CSS** + CSS Variables (Android-এর হুবহু থিম টোকেন)
- **Data Fetching & Realtime:** **TanStack Query (React Query)** + `EventSource` (`GET /api/sync/events`) — *কোনো অফলাইন IndexedDB/PWA ক্যাশিং ছাড়াই সম্পূর্ণ অনলাইন স্টেট*
- **Rich-Text Editor:** **TipTap (ProseMirror)** + `RichBlock[] ↔ TipTap JSON` কনভার্টার
- **QR Code UI:** `qrcode.react` (Web-এ QR রেন্ডার করার জন্য)
- **Authentication:** **Firebase Web SDK (`firebase/auth`)** (Google Sign-In) + **Web Session JWT** (QR Login)

---

## ৪. ডিজাইন সিস্টেম ও থিম প্যারিটি (`Color.kt` অনুযায়ী)

- **Light Mode (Sage & Cream):** Background `#F5F5EF`, Surface `#FFFFFF`, Elevated `#FAFAF6`, Primary `#596B58`, Secondary `#8EAA91`, Soft Surface `#DCE5D8`, Text `#252B26` / `#72786F`, Border `#E4E6DE`
- **Dark Mode (Deep Forest):** Background `#18201B`, Surface `#242E27`, Elevated `#313C33`, Primary `#A3B9A2`, Secondary `#829B84`, Soft Surface `#344337`, Text `#D7E0D4` / `#A5B1A2`, Border `#3B483D`
- **Reader Paper Themes:** Paper Light (`#F5F5EF`), Warm Sepia (`#F4EBD6` / `#3B2E22`), Night Ink (`#18201B` / `#D7E0D4`)
- **Fonts:** `Noto Serif Bengali`, `Noto Sans Bengali`, `Hind Siliguri`, `Lora`, `Playfair Display`
- **Cover Encoding:** `bgHex|titleHex` (`LiteraryCoverColors` + `CoverTitleTextColors`) ও ৮টি ডিফল্ট প্লেট (`public/assets/plates/`).

---

## ৫. ফোল্ডার স্ট্রাকচার (`EBook Web Fontend/`)

```text
EBook Web Fontend/
├── WEB_PHASE5_PLAN.md
├── package.json
├── next.config.ts
├── .env.example              # NEXT_PUBLIC_API_BASE_URL, Firebase Web Config
├── public/
│   └── assets/plates/        # ডিফল্ট ৮টি কভার ও সিন ইমেজ
└── src/
    ├── app/
    │   ├── layout.tsx        # ফন্ট, থিম প্রোভাইডার ও Online-Mode Auth গার্ড
    │   ├── login/page.tsx    # Dual Login (Google Sign-In + Live QR Code) + Mobile Alert
    │   ├── page.tsx          # Home Dashboard (Resume Reading, Recent Writing, Scene Notes)
    │   ├── library/page.tsx  # My Library (Grid/List, Filters, Search)
    │   ├── books/[id]/page.tsx                 # Book Details + Chapters + Export
    │   ├── editor/[bookId]/[chapterId]/page.tsx # Online Rich Writing Studio
    │   ├── notes/[entryId]/page.tsx            # Scene Notes Editor
    │   ├── reader/[bookId]/page.tsx            # Reader Mode (Light/Sepia/Night Ink)
    │   └── settings/page.tsx                   # Account, Theme/Reader Prefs, Lock PIN, Logout
    ├── lib/
    │   ├── api/              # REST Client (Live Backend), QR Auth API, SSE Realtime Client
    │   ├── editor/           # RichBlock[] <-> TipTap JSON কনভার্টার
    │   ├── firebase.ts       # Firebase Web Google Auth
    │   └── crypto.ts         # Private Lock PBKDF2 PIN ভেরিফিকেশন
    ├── components/
    │   ├── auth/             # QRLoginCard, MobileOnlineRequiredAlert
    │   ├── layout/           # Desktop Sidebar + Mobile Top/Bottom Nav
    │   ├── books/            # BookCoverView, CoverDesignerModal
    │   ├── editor/           # TipTap Studio, Floating Selection Menu, S3 Image Block
    │   └── reader/           # Reader Paper Chrome & Bookmark Drawer
    └── store/                # Zustand (auth session, theme, private unlock state)
```

---

## ৬. ধাপভিত্তিক বাস্তবায়ন ক্রম (Execution Phases)

1. **Phase 5.0 (Backend + Android Gate & QR Support):**
   - `EBook BackEnd`: `users.web_access_enabled`, `web_qr_sessions`, `PUT /api/auth/online-mode`, `POST /api/auth/qr/create`, `GET /api/auth/qr/stream/:id`, `POST /api/auth/qr/verify`, Web Session JWT ভেরিফিকেশন।
   - `EBook Android`: Settings-এ **Online Mode for Web** টগল এবং **Scan QR for Web Login** (CameraX + ML Kit) স্ক্রিন।
2. **Phase 5.1 (Web Scaffold, Dual Login & Online Gate):**
   - Next.js + Tailwind + AKHOR থিম + `/login` পেজে **Google Sign-In** এবং **QR Code Login** + `web_access_enabled == false` হলে **Mobile App-এ Online Mode অন করার Alert**।
3. **Phase 5.2 (Live API & Realtime SSE Layer):**
   - TanStack Query দিয়ে সরাসরি `EBook BackEnd`-এ রিড/রাইট (`GET /api/sync/pull?since=0` + `POST /api/sync/push` + `PUT /api/preferences`) এবং `GET /api/sync/events` দিয়ে লাইভ রিফ্রেশ।
4. **Phase 5.3 (Home, My Library & Cover Designer):**
   - Grid/List, Search, Genre/Status ফিল্টার, `bgHex|titleHex` কভার ডিজাইনার ও S3 ইমেজ আপলোড (`/api/media/upload`)।
5. **Phase 5.4 (Book Details, Reader Mode & Export):**
   - চ্যাপ্টার ম্যানেজমেন্ট, Paper Light/Sepia/Night Ink রিডার, বুকমার্ক ও PDF/Markdown/HTML এক্সপোর্ট।
6. **Phase 5.5 (Online Writing Studio & Settings):**
   - TipTap `RichBlock[]` এডিটর, লাইভ অটো-সেভ (`POST /api/sync/push`), কাস্টম ফ্লোটিং সিলেকশন মেনু (`Copy`/`Paste`/`Cut`/`Select All`), Settings ও Private Book Lock (`PBKDF2`)।
