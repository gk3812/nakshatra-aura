# Nakshatra Aura — Astrology Consultation, AI Kundli & E-commerce Platform

Built strictly in **JavaScript** (React + Vite frontend, Node.js + Express backend) with **MySQL** database, implementing the complete **Apricorn Solutions** project proposal and matching the **Nakshatra Aura** dark-obsidian & antique-gold design.

## Tech Stack
- **Frontend:** React 19 (`.jsx`/`.js`), Vite, React Router, Lucide Icons, custom SVG Vedic Kundli & Celestial artwork
- **Backend:** Node.js, Express.js (`.js`), JWT authentication, `bcryptjs`, `mysql2/promise`
- **Database:** MySQL 8.0 (`backend/src/db/schema.sql`, `backend/src/db/seed.js`)

## Key Implemented Modules
1. **Customer Registration, OTP Auth & Profile Management:** Email/Mobile OTP verification, JWT login, DOB/Time/Place of Birth storage.
2. **Online Vedic Kundli & Aura Analysis:** Real pure-JS Lahiri Sidereal Kundli engine computing Ascendant, Moon/Sun Rashi, Nakshatra & Pada, 12-house North-Indian Diamond Chart, planetary afflictions, Aura Shield vulnerability score, daily horoscope, and automated remedy mapping.
3. **AI-Powered Astrology Chat System:** Saved conversation sessions, context-aware Kundli responses (supports `OPENAI_API_KEY` or built-in Vedic Kundli AI engine), and embedded store product recommendations.
4. **Free Daily Consultation & Paid Subscriptions:** 1 free question/calendar day (auto-resets daily), plus Monthly (30d), Quarterly (3m), Half-Yearly (6m), and Yearly (12m) plans.
5. **E-commerce Store & Weekly/Monthly/Quarterly/Yearly Bookings:** Categories (Incense, Yantras, Celestial Wellness, Gemstones, Rudraksha, Astrology Bracelets, Spiritual Products), Wishlist, Coupons, Reviews, Inventory management, and duration-based bookings.
6. **Referral, Loyalty & Lifetime Reward System:** Unique referral code & WhatsApp share links, 10% welcome discount on first purchase, 10% referrer reward on first purchase & 5% lifetime reward on subsequent purchases, 12-month expiry, min ₹100 wallet redemption, max ₹500 cap/tx, self-referral fraud blocking.
7. **Customer & Admin Dashboards:** Full 12-section customer dashboard and 7-tab admin panel (Analytics, Customers, Astrology & Rules, Products & Orders, Plans & Bookings, Referral Config & Fraud Logs, System Settings).
8. **Payment Gateway Integration:** Supports Razorpay API keys (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`) and interactive UPI / Card / NetBanking / Wallet checkout modal.

## Setup Instructions
1. **Configure Backend Environment:**
   Copy `backend/.env.example` to `backend/.env` and fill in your MySQL credentials (`DB_USER`, `DB_PASSWORD`, `DB_NAME=nakshatra_aura`).
2. **Initialize MySQL Database & Seed Data:**
   ```bash
   cd backend
   npm install
   npm run db:init
   ```
3. **Start Backend & Frontend:**
   ```bash
   # Terminal 1 (Backend on port 5000)
   cd backend
   npm run dev

   # Terminal 2 (Frontend on port 5173)
   cd frontend
   npm install
   npm run dev
   ```
4. **Demo Accounts (created by `npm run db:init`):**
   - **Customer:** `aarav@nakshatraaura.com` / `User@123`
   - **Admin:** `admin@nakshatraaura.com` / `Admin@123`
