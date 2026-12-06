# Sikka — Micro-Investment, Pay-Anywhere & Spare-Change Round-Up Platform

**Sikka** is a full-stack FinTech micro-investment and automated spare-change savings application built with **React**, **Node.js/Express**, **MongoDB/Mongoose** (with automatic in-memory fallback), **Socket.IO**, **Razorpay**, and **Google Gemini AI**.

Users can link and log into their own bank accounts via a simulated NetBanking/OTP + MPIN portal, pay anywhere across the platform (UPI transfers, utility bills, merchants, investments, and savings goals), save spare-change round-offs into their Sikka Wallet via an instant post-payment pop-up, track live NSE/BSE/US market tickers, consult certified advisors, and chat with an AI financial copilot.

---

## Table of Contents

- [Key Features](#-key-features)
- [Money Flow & Wallet Policy](#-money-flow--wallet-policy)
- [Tech Stack](#-tech-stack)
- [Security & Safety Controls](#-security--safety-controls)
- [Project Structure](#-project-structure)
- [Frontend Routes & Pages](#-frontend-routes--pages)
- [Backend API Reference](#-backend-api-reference)
- [Environment Variables](#-environment-variables)
- [Local Setup & Running](#-local-setup--running)
- [Demo Accounts & Testing Walkthrough](#-demo-accounts--testing-walkthrough)
- [Deployment Notes](#-deployment-notes)

---

## ✨ Key Features

### 1. Role-Based Authentication & Portals
- **Investor Portal** (`investor`), **Advisor Portal** (`advisor`), and **Admin KYC Review** (`admin`) endpoints.
- JWT-authenticated sessions (`7d` expiry), `bcryptjs` password hashing, and strict login role validation (prevents role switching/escalation).

### 2. Bank Account Linking & Login (`/banks`)
- Link Indian bank accounts (HDFC, ICICI, SBI, Axis, Kotak, or custom bank with IFSC validation).
- **Simulated Bank Portal Login:** Users authenticate their linked bank account using a Customer ID / Mobile, 6-digit OTP, and a `bcryptjs`-hashed 4–6 digit Payment **MPIN**.
- Displays **Logged In & Active** vs **Bank Login Required** status, live INR bank balance, UPI ID, **Set Primary**, **Re-Auth**, and **Disconnect** controls.

### 3. Unified "Pay Anywhere" Hub (`/payments`) & Site-Wide Checkout
- **Dedicated Payments Page (`/payments`):**
  - **UPI / P2P Transfer:** Pay any UPI ID or mobile number from a logged-in bank account.
  - **Bills & Merchants:** Quick presets (Electricity, Mobile Recharge, Broadband, Food Delivery, Grocery) or custom merchant payments.
  - **Bank → Wallet Top-Up:** Transfer funds directly from a logged-in bank account into the Sikka Wallet.
  - **Receipts & History:** Complete payment ledger showing funding source, status, and round-off status (with an option to claim any unclaimed round-off later).
- **Reusable Site-Wide `<CheckoutModal />`:** Integrated across **Investments**, **Goals**, **Wallet**, and **Transactions** so users can pay directly from a logged-in bank account, Razorpay, or Sikka Wallet (where permitted).

### 4. Post-Payment Round-Off Savings Pop-Up
- Immediately after any bank or Razorpay payment (merchants, bills, UPI, investments, goals), `<RoundUpPopupModal />` appears.
- Suggests spare change rounded up to the next `₹10` (e.g., paying `₹243.00` rounds to `₹250.00` → **`₹7.00`** spare change; customizable via preset chips or manual input).
- Clicking **Proceed** atomically deducts the round-off amount from the user's **logged-in bank account**, credits it to their **Sikka Wallet**, logs a `WalletTransaction`, and saves a `RoundUp` record.
- Clicking **Skip** completes the payment without any extra debit.

### 5. Sikka Cash Wallet (`/wallet`)
- Metallic virtual cash card UI with live INR balance, total deposits, total withdrawals/redemptions, and ledger history.
- Supports **Add Funds** via logged-in bank account or Razorpay Checkout (with HMAC-SHA256 verification and simulated test fallback when keys are omitted).
- Supports **Redeem Wallet To Bank**, crediting redeemed wallet funds directly back into a selected logged-in bank account.

### 6. Micro-Investments & Live Market Watcher (`/investments`)
- **Live Market Watcher:** Tracks Indian equities (`RELIANCE.NS`, `TCS.NS`, `HDFCBANK.NS`, `INFY.NS`, `TATAMOTORS.NS`), ETFs/Digital Gold (`NIFTYBEES.NS`, `GOLDBEES.NS`, `SILVERBEES.NS`), and Global Tech (`NVDA`, `AAPL`, `GOOGL`, `MSFT`), plus synthesized indices (`NIFTY 50`, `SENSEX`, `Sikka Gold Index`, `NASDAQ 100`).
- Fetches initial quotes from Yahoo Finance (`query1.finance.yahoo.com`) and streams simulated 2.5-second live price ticks + sparklines via **Socket.IO**.
- Invest in Conservative, Moderate, or Aggressive managed portfolios using **Sikka Wallet**, **Logged-in Bank**, or **Razorpay**.

### 7. Goal-Based Savings (`/goals`) & Risk Profiling (`/risk-profile`)
- Create target savings goals with target amount & target date and track progress bars.
- Fund goals directly from **Sikka Wallet** or a **Logged-in Bank Account**.
- Risk tolerance questionnaire maps investor scores to recommended portfolio allocations.

### 8. AI Financial Copilot (`/ai`) & Advisory Room (`/advisory`)
- **Sikka AI:** Aggregates the user's live wallet balance, linked bank count, risk profile, active goals, and last 5 transactions into a personalized system prompt for Google Gemini (`gemini-1.5-flash`), with a rule-based offline simulator fallback if `GEMINI_API_KEY` is not set.
- **Advisory Consultations:** Direct messaging threads between investors and seeded certified advisors (`CFP®`, `SEBI RIA`, `CFA`).

### 9. KYC Compliance (`/kyc`)
- Upload KYC documents (`passport`, `national_id`, `driver_license` in `.jpg`, `.jpeg`, `.png`, or `.pdf`, max 5 MB) via `multer` (stored in `/tmp/uploads` and served at `/uploads/<filename>`).
- Admin-only endpoints allow approving or rejecting pending KYC submissions with rejection reasons.

### 10. Dual-Mode Persistence (MongoDB + In-Memory Fallback)
- If `MONGODB_URI` is configured and reachable, all data is persisted in MongoDB via Mongoose.
- If `MONGODB_URI` is missing or unavailable, all `*Store.js` modules automatically fall back to in-memory `Map`/`Array` storage for zero-setup local development.

---

## 💰 Money Flow & Wallet Policy

| Action | Allowed Funding Sources | Triggers Round-Off Pop-Up? |
| :--- | :--- | :---: |
| **UPI / P2P Transfer** (`/payments`) | Logged-in Bank Account, Razorpay | ✅ Yes |
| **Bills & Merchants** (`/payments`, `/transactions`) | Logged-in Bank Account, Razorpay | ✅ Yes |
| **Micro-Investments** (`/investments`) | **Sikka Wallet**, Logged-in Bank Account, Razorpay | ✅ Yes (when paid via Bank / Razorpay) |
| **Goal Contributions** (`/goals`) | **Sikka Wallet**, Logged-in Bank Account, Razorpay | ✅ Yes (when paid via Bank / Razorpay) |
| **Wallet Top-Up** (`/wallet`, `/payments`) | Logged-in Bank Account, Razorpay | ❌ No |
| **Wallet Redemption** (`/wallet`) | **Sikka Wallet** → Credits Logged-in Bank Account | ❌ No |

> **Important Rule Enforced on Server:** Sikka Wallet balance **cannot** be used for external payments (`upi_transfer`, `bill`, `merchant`, `wallet_topup`). The backend (`POST /api/payments/pay`) returns `403 Forbidden` if `source: "wallet"` is attempted on external payments. Wallet funds are strictly for **Investments**, **Goals**, and **Bank Redemption**.

---

## 🛠 Tech Stack

### Frontend
- **React 18** + **Vite 5** (`@vitejs/plugin-react`)
- **Redux Toolkit** & **React Redux** (`authSlice` persisted in `localStorage`)
- **React Router DOM v6** (`ProtectedRoute` wrapper)
- **Tailwind CSS v3** + **PostCSS** + **Autoprefixer**
- **Axios** (request Bearer token injection + global response error/toast interceptor)
- **React Hook Form** (form validation)
- **Recharts** (sparkline & portfolio charts)
- **Socket.IO Client** (`socket.io-client`)
- **React Icons** (`react-icons`) & **React Toastify** (`react-toastify`)

### Backend
- **Node.js (ES Modules)** + **Express 4**
- **MongoDB** & **Mongoose 9** (`Decimal128` for currency precision)
- **Socket.IO 4** (real-time market ticks & symbol room subscriptions)
- **Razorpay Node SDK** (`razorpay`) + **Node `crypto`** (HMAC-SHA256 verification)
- **JSON Web Tokens** (`jsonwebtoken`) & **`bcryptjs`**
- **Helmet**, **`express-rate-limit`**, **CORS**, **Morgan**, **`express-validator`**, **Multer 2**, **`dotenv`**

---

## 🔒 Security & Safety Controls

- **JWT Bearer Authentication:** `protect` middleware verifies signed JWTs and loads the sanitized user on every protected route; `authorizeRoles` enforces role-based permissions.
- **No Plaintext Bank Passwords or MPIN Exposure:** Bank login does not store NetBanking passwords. Payment MPINs are hashed with `bcryptjs` (`saltRounds: 10`), marked `select: false` in Mongoose, and stripped by `sanitizeBankAccount`.
- **Constant-Time Signature Verification:** Razorpay payment verification uses `crypto.timingSafeEqual` on HMAC-SHA256 digests (`gatewayOrderId|gatewayPaymentId`) and checks order ownership (`userId`) and capture status.
- **Idempotency & Anti-Replay:**
  - `POST /api/payments/pay` checks `idempotencyKey` to prevent duplicate payment submissions (`409 Conflict`).
  - `POST /api/payments/:id/roundup` uses an atomic `roundUpClaimed: false -> true` transition (`markPaymentRoundUpClaimed`) so spare change can never be deducted or credited twice for the same payment.
- **Optimistic Concurrency & Rollback:** Bank and wallet balance updates check the expected prior `Decimal128` balance on write to prevent negative-balance race conditions, and roll back debits if downstream fulfillment fails.
- **Rate Limiting & Headers:** Global `/api` limiter (`100` req / 15 min), tighter limiters (`30`–`40` req / 15 min) on bank login and payment routes, `helmet()` security headers, and `express-validator` rules.

---

## 📁 Project Structure

```text
micro-investment-app/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json
│   ├── api/
│   │   └── index.js                      # Serverless entry wrapper
│   └── src/
│       ├── app.js                        # Express app, middleware, CORS, routes, static /uploads
│       ├── server.js                     # HTTP server + Socket.IO initialization
│       ├── config/
│       │   ├── db.js                     # MongoDB connection & isMongoAvailable()
│       │   └── multer.js                 # KYC upload config (/tmp/uploads, 5MB limit)
│       ├── controllers/
│       │   ├── aiController.js           # Builds live financial context & queries Gemini
│       │   ├── authController.js         # Register, login (with role guard), profile
│       │   ├── bankController.js         # CRUD, bank login/OTP/MPIN, logout, set primary
│       │   ├── goalController.js         # Savings goals CRUD & wallet contributions
│       │   ├── investmentController.js   # List & create portfolio investments
│       │   ├── kycController.js          # Submit KYC & admin review
│       │   ├── marketController.js       # Stocks, overview, single quote endpoints
│       │   ├── messageController.js      # Investor-Advisor contacts & threads
│       │   ├── paymentController.js      # Intent, unified pay, round-up claim, history
│       │   ├── riskProfileController.js  # Risk assessment & portfolio catalog
│       │   ├── roundUpController.js      # Round-up ledger CRUD
│       │   ├── transactionController.js  # Spend/deposit ledger & auto round-up trigger
│       │   └── walletController.js       # Wallet balance, deposit intent/confirm, bank redemption
│       ├── middleware/
│       │   ├── auth.js                   # protect & authorizeRoles middleware
│       │   └── validate.js               # express-validator error formatter
│       ├── models/
│       │   ├── BankAccount.js
│       │   ├── Goal.js
│       │   ├── Investment.js
│       │   ├── KYC.js
│       │   ├── Message.js
│       │   ├── Payment.js
│       │   ├── Portfolio.js
│       │   ├── RiskProfile.js
│       │   ├── RoundUp.js
│       │   ├── Transaction.js
│       │   ├── User.js
│       │   ├── Wallet.js
│       │   └── WalletTransaction.js
│       ├── routes/                       # Express routers for all API domains
│       ├── services/
│       │   ├── geminiService.js          # Gemini 1.5 Flash API + offline simulator
│       │   ├── marketService.js          # Yahoo Finance sync & live tick generator
│       │   ├── paymentService.js         # Razorpay, Pay Anywhere, Round-Up claim, Redeem
│       │   ├── riskProfileService.js     # Risk score calculation & portfolio matching
│       │   └── roundUpService.js         # Nearest-₹10 round-off calculator & processor
│       ├── socket/
│       │   └── marketSocket.js           # Socket.IO connection & 2.5s market:tick loop
│       ├── utils/                        # Dual-mode (MongoDB / memory) stores & helpers
│       └── validations/                  # auth, bank, payment, transaction validator rules
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vercel.json
    ├── vite.config.js
    └── src/
        ├── App.jsx                       # Navigation, toast container, route definitions
        ├── main.jsx                      # React root + Redux Provider + BrowserRouter
        ├── components/
        │   ├── invest/
        │   │   └── LiveMarketWatcher.jsx # Real-time Socket.IO market dashboard & charts
        │   └── payments/
        │       ├── BankLoginModal.jsx    # Simulated Bank NetBanking + OTP + MPIN modal
        │       ├── CheckoutModal.jsx     # Reusable Wallet / Bank / Razorpay checkout
        │       └── RoundUpPopupModal.jsx # Post-payment spare-change Bank → Wallet popup
        ├── pages/                        # Home, Login, Register, Dashboard, Wallet, Banks,
        │                                 # Payments, Transactions, RoundUps, RiskProfile,
        │                                 # Investments, Goals, Ai, Advisory, Kyc
        ├── redux/
        │   ├── authSlice.js
        │   └── store.js
        ├── routes/
        │   └── ProtectedRoute.jsx
        ├── services/
        │   ├── api.js                    # Axios instance & JWT/error interceptors
        │   └── socket.js                 # Socket.IO client singleton
        ├── styles/
        │   └── index.css
        └── utils/
            └── parseAmount.js            # Decimal128 / string / number parser
```

---

## 🧭 Frontend Routes & Pages

| Route | Access | Page Component | Purpose |
| :--- | :--- | :--- | :--- |
| `/` | Public | `HomePage` | Landing page & platform overview |
| `/login` | Public | `LoginPage` | Sign in with one-click Investor & Advisor demo buttons |
| `/register` | Public | `RegisterPage` | Create Investor or Advisor account |
| `/dashboard` | Protected | `DashboardPage` | Role-based Investor, Advisor, or Admin KYC review terminal |
| `/banks` | Protected | `BankAccountsPage` | Link banks, log into bank accounts (OTP + MPIN), manage primary bank |
| `/payments` | Protected | `PaymentsPage` | Pay Anywhere hub (UPI, Bills, Bank→Wallet) + payment receipts & round-offs |
| `/wallet` | Protected | `WalletPage` | Sikka Wallet card, add funds, redeem to logged-in bank, wallet ledger |
| `/transactions` | Protected | `TransactionsPage` | Pay merchants via bank or simulate checking transactions |
| `/roundups` | Protected | `RoundUpsPage` | Spare-change round-up analytics & ledger |
| `/risk-profile` | Protected | `RiskProfilePage` | Risk tolerance questionnaire & portfolio recommendation |
| `/investments` | Protected | `InvestmentsPage` | Live Socket.IO share market + invest via Wallet / Bank / Razorpay |
| `/goals` | Protected | `GoalsPage` | Create savings goals & fund via Wallet / Bank / Razorpay |
| `/ai` | Protected | `AiPage` | Sikka AI Financial Advisor chat |
| `/advisory` | Protected | `AdvisoryPage` | Investor ↔ Certified Advisor messaging |
| `/kyc` | Protected | `KycPage` | Upload identity verification documents & track KYC status |

---

## 📡 Backend API Reference

All endpoints are prefixed under `/api`. Protected routes require `Authorization: Bearer <token>`.

### Health (`/api/health`)
- `GET /api/health` — API health check & timestamp.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new `investor` or `advisor` account.
- `POST /api/auth/login` — Authenticate and receive JWT token (rejects role mismatch with `403`).
- `GET /api/auth/profile` *(Protected)* — Retrieve authenticated user profile.

### Bank Accounts (`/api/banks`)
- `GET /api/banks` *(Protected)* — List user's linked bank accounts (auto-seeds a default HDFC Bank mandate if none exist).
- `POST /api/banks` *(Protected)* — Link a new bank account.
- `PUT /api/banks/:id` *(Protected)* — Update bank account metadata.
- `POST /api/banks/:id/login` *(Protected, Rate-Limited)* — Authenticate bank account with Customer ID, 6-digit OTP, and 4–6 digit MPIN (`mpinHash` stored with `bcryptjs`).
- `POST /api/banks/:id/logout` *(Protected)* — Disconnect active bank payment session.
- `PATCH /api/banks/:id/primary` *(Protected)* — Set bank account as primary.
- `DELETE /api/banks/:id` *(Protected)* — Unlink bank account.

### Payments & Round-Offs (`/api/payments`)
- `GET /api/payments/history` *(Protected)* — List user's payment receipts and round-off status.
- `POST /api/payments/intent` *(Protected, Rate-Limited)* — Initialize a Razorpay (or simulated gateway) payment order.
- `POST /api/payments/pay` *(Protected, Rate-Limited)* — Execute a payment across `bank`, `wallet`, or `razorpay` for `upi_transfer`, `bill`, `merchant`, `wallet_topup`, `investment`, or `goal_contribution` (enforces Wallet non-payable rule on external payments; returns `roundUpPrompt`).
- `POST /api/payments/:id/roundup` *(Protected, Rate-Limited)* — Deduct user-confirmed round-off spare change from a logged-in bank account and credit it to Sikka Wallet (atomic single-claim guard).

### Wallet (`/api/wallet`)
- `GET /api/wallet` *(Protected)* — Get or create user's INR wallet.
- `POST /api/wallet/deposit` *(Protected)* — Create a deposit payment order.
- `POST /api/wallet/confirm-deposit` *(Protected)* — Verify Razorpay signature / capture deposit and credit wallet.
- `POST /api/wallet/withdraw` *(Protected)* — Redeem wallet funds back into a logged-in bank account.
- `GET /api/wallet/transactions` *(Protected)* — List wallet deposit, withdrawal, and investment spend logs.

### Transactions (`/api/transactions`)
- `GET /api/transactions` *(Protected)* — List transaction history.
- `POST /api/transactions` *(Protected)* — Create transaction (auto-calculates round-up on withdrawal/spending transactions).
- `PUT /api/transactions/:id` *(Protected)* — Update transaction.
- `DELETE /api/transactions/:id` *(Protected)* — Delete transaction.

### Round-Ups (`/api/roundups`)
- `GET /api/roundups` *(Protected)* — List saved round-up records.
- `POST /api/roundups` *(Protected)* — Create round-up record.
- `PUT /api/roundups/:id` *(Protected)* — Update round-up record.
- `DELETE /api/roundups/:id` *(Protected)* — Delete round-up record.

### Risk Profile & Investments (`/api/risk-profile`, `/api/investments`)
- `GET /api/risk-profile` *(Protected)* — Get user's saved risk profile.
- `POST /api/risk-profile` *(Protected)* — Submit risk assessment & compute score/level.
- `GET /api/risk-profile/portfolios` *(Protected)* — List available managed portfolios.
- `GET /api/investments` *(Protected)* — List user's investment allocations.
- `POST /api/investments` *(Protected)* — Create investment allocation from wallet balance.

### Goals (`/api/goals`)
- `GET /api/goals` *(Protected)* — List user's savings goals.
- `POST /api/goals` *(Protected)* — Create a new goal.
- `POST /api/goals/:id/contribute` *(Protected)* — Contribute from wallet balance toward a goal.
- `DELETE /api/goals/:id` *(Protected)* — Delete a goal.

### Market Data (`/api/market`)
- `GET /api/market/stocks` — List tracked stocks/ETFs (supports `?category=indian_equity|etf_gold|global_tech|all`).
- `GET /api/market/overview` — Market indices, top gainers, and top losers.
- `GET /api/market/quote/:symbol` — Quote details for a specific symbol/ticker.

### AI & Advisory (`/api/ai`, `/api/messages`)
- `POST /api/ai/chat` *(Protected)* — Send prompt to Sikka AI Financial Advisor (with live user financial context).
- `GET /api/messages/contacts` *(Protected)* — List advisors (for investors) or investors (for advisors).
- `GET /api/messages/thread/:userId` *(Protected)* — Fetch conversation thread.
- `POST /api/messages` *(Protected)* — Send advisory message.

### KYC (`/api/kyc`)
- `GET /api/kyc` *(Protected)* — Get current user's KYC status.
- `POST /api/kyc/submit` *(Protected)* — Upload KYC document (`multipart/form-data`, field: `document`).
- `GET /api/kyc/admin/pending` *(Admin Only)* — List pending KYC submissions.
- `PUT /api/kyc/admin/review/:id` *(Admin Only)* — Approve or reject a KYC submission.

---

## ⚙️ Environment Variables

### Backend (`backend/.env` — see [backend/.env.example](backend/.env.example))
```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/micro_investment
JWT_SECRET=supersecretjwtkey
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
# Optional: Enables live Gemini 1.5 Flash responses (falls back to local simulator if omitted)
GEMINI_API_KEY=your_gemini_api_key_here
```

### Frontend (`frontend/.env` — see [frontend/.env.example](frontend/.env.example))
```env
VITE_API_URL=http://localhost:5000
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id
```

---

## 🚀 Local Setup & Running

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/AmanLaxmanSharma/micro-investment-and-roundup-saving-app.git
cd micro-investment-and-roundup-saving-app

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Environment Files
Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
*(If MongoDB is not running locally, you can leave `MONGODB_URI` blank to run in automatic in-memory mode.)*

### 3. Start Backend & Frontend
```bash
# Terminal 1 — Backend (Express + Socket.IO on port 5000)
cd backend
npm run dev

# Terminal 2 — Frontend (Vite dev server on port 5173)
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

### Production Frontend Build
```bash
cd frontend
npm run build
```

---

## 🧪 Demo Accounts & Testing Walkthrough

### Seeded Demo Credentials
| Role | Email | Password |
| :--- | :--- | :--- |
| **Investor (Demo Button)** | `user@sikka.com` | `Password123!` |
| **Advisor (Demo Button)** | `advisor@sikka.com` | `Password123!` |
| **Certified Advisors** | `rajesh.sharma@sikka.advisory.in`<br>`ananya.verma@sikka.advisory.in`<br>`vikram.malhotra@sikka.advisory.in` | `Password@123` |

### End-to-End Payment & Round-Off Walkthrough
1. Go to `/login` and click **Investor Demo** → **Sign In To Sikka**.
2. Navigate to **Banks** (`/banks`) → click **Login to Bank** on the linked HDFC Bank card → click **Auto-Fill** (OTP: `123456`, MPIN: `1234`) → **Verify & Connect Bank**.
3. Navigate to **Pay** (`/payments`) → choose **Bills & Pay** or **UPI / Transfer**, enter an amount like `₹243`, enter MPIN `1234`, and click **Pay ₹243 Securely**.
4. Your bank balance drops by `₹243.00`, and the **Round-Off Pop-Up** opens suggesting `₹7.00` (rounding up to `₹250.00`).
5. Click **Proceed & Save ₹7.00** → `₹7.00` is deducted from your logged-in bank account and added straight to your **Sikka Wallet** (`/wallet`) and **Round-Ups** (`/roundups`).
6. Use your **Sikka Wallet** balance on **Investments** (`/investments`), **Goals** (`/goals`), or redeem it back to your logged-in bank on **Wallet** (`/wallet`).

---

## ☁️ Deployment Notes

- **Frontend (`frontend/vercel.json`):** Configured with SPA fallback rewrites (`/(.*) -> /index.html`) for Vercel static hosting.
- **Backend (`backend/vercel.json`):** Configured for Node deployment. Note that Socket.IO's persistent WebSocket connections and the 2.5s `setInterval` market ticker in `backend/src/socket/marketSocket.js` require a persistent Node server host (such as Render, Railway, or Fly.io) rather than stateless serverless functions; on Vercel serverless (`VERCEL=1`), REST endpoints continue to work normally.
- **KYC File Uploads:** Uploaded files are written to `/tmp/uploads` (ephemeral in serverless environments); for production document persistence, replace disk storage in `backend/src/config/multer.js` with object storage (e.g., S3 or Cloudinary).
