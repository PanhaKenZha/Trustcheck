# TrustCheck

**Problem:** Online shoppers face fake sellers, payment scams, misleading products and fake reviews, with no reliable way to verify a seller before paying.

**Solution:** TrustCheck is a website that lets shoppers verify sellers, see which reviews are genuine, check suspicious links and messages, and report scams to warn others.

## What it is

TrustCheck merges two things into one app:

1. **The ROK marketplace**: buyers post what they need, local shops send offers, plus chat, stories, a discover feed and an admin console.
2. **The TrustCheck trust layer**: every seller gets a trust score, reviews are checked for fakes, and anyone can check links and messages or report scams.

Switch between the three workspaces with the selector at the top of the sidebar (or **More → Switch view** on a phone).

| Workspace | Marketplace | Trust & safety |
|---|---|---|
| **Client / Buyer** | Home feed, Discover, **Shop products** (browse shop listings with trust scores, message the shop), My requests, My offers, Messages, Saved | **Check a seller** (search + trust profiles), **Scam checker** (links & messages), **Scam alerts**, **Report a scam**, **Safety tips**. Shop offers show each shop's trust score. |
| **Business / Seller** (MotoParts KH) | Shop overview, **My products** (add, edit, mark sold out, delete listings), Demand feed, Sent offers, Messages, Shop profile | **Trust & reviews**: own score, verification checklist (business documents, owner ID, phone code `4821`, secure checkout, return policy), public replies to reviews and scam reports. Scam checker and alerts. |
| **Admin Console** | Overview, Requests, Businesses, Product moderation (hide or restore listings), Users, Accounts & permissions, Moderation, Settings | **Scam reports** (confirm / reject), **Fake reviews** (remove / mark genuine), **Seller trust** table, verification requests on the Businesses page, a trust & safety queue on the Overview. |

## Cambodian demo data

All demo content is set in Cambodia and written in **Khmer and English**, the way local shoppers actually post. Every person, shop, review and report is **fictional**, and phone numbers use a `000` block so they don't reach real people.

- **People and places:** Khmer names in both scripts (e.g. លឹម សុខា · Sokha Lim); Phnom Penh districts (Toul Kork, BKK1, Sen Sok, Olympic and Orussey markets), Siem Reap, Battambang, Kampong Speu.
- **Money:** prices in USD with an approximate riel amount (≈ 4,100៛ per dollar, display only). Payment methods are ABA / KHQR, ACLEDA, Wing, cash on delivery, card.
- **Local scam patterns:** deposits (ប្រាក់កក់) sent by ABA to new Facebook pages, deals moved to Telegram, fake KHQR payment screenshots with OTP requests, used phones sold as new, replica sneakers sold as originals, and bursts of "ល្អណាស់!!! ណែនាំ 100%" fake reviews.
- **Khmer-aware checks:** fake-review detection knows common Khmer generic phrases and compares Khmer text by character pairs (Khmer has no spaces between words). The message checker reads Khmer scam phrases such as កក់ប្រាក់, បង់មុន, ទិញក្រៅ page and ផ្ញើលេខកូដ.
- **Profile pictures:** `public/js/avatars.js` draws an illustrated picture for every person and a logo for every shop, as inline SVG. No photos of real people are used, and nothing loads from outside.
- **Font:** Kantumruy Pro for Khmer, Inter for Latin text (Google Fonts).

## Run it

From the `ROk` folder in PowerShell, enter `TrustCheck`, install the dependencies, and start Vite. Use Node.js 20.19+ or 22.12+.

```powershell
cd .\TrustCheck
npm install
npm run dev
```

Open the local URL printed by Vite. To check a production build, run `npm run build` followed by `npm run preview`.

## Accounts and permissions

Use **Create a buyer account** to register. An administrator can promote an existing account to **Seller** or **Admin** from **Accounts & permissions**. Changing an account?s role ends its existing sessions. An administrator needs another administrator to change their own role.

Create the first admin from the `TrustCheck` folder. The command prompts for a password of at least 12 characters with input hidden.

```powershell
npm run account:create -- admin admin@example.com
```

Use `seller` in the same command to provision a seller directly. Run this command on the same machine and from the same project as the server. Account and session records are stored in `.trustcheck/auth.json`, which is ignored by Git. Passwords are salted and hashed, and session cookies are HTTP-only. Both Vite development and preview serve the account API locally.

To seed the local demo admin `admin@gmail.com`, run `npm run seed:admin` from `TrustCheck`. The seeder prints a generated password when it creates the account. Running it again leaves the account and password in place. To supply a password, set `TRUSTCHECK_ACCOUNT_PASSWORD` before running the command.

Open `/panel/login` in your browser to sign in as an administrator. For direct API access, send `POST /api/admin/login` with `Content-Type: application/json` and an object containing `email` and `password`. A successful request returns the admin account and sets the session cookie. Invalid credentials and non-admin accounts receive HTTP 401. Use `GET /api/auth/session` to check the session and `POST /api/auth/logout` with an empty JSON object to end it.

**Accounts & permissions** shows the grants for each role. Guests can browse the catalog, requests, and trust tools. Buyers can also post requests, message shops, and submit reviews and reports. Sellers can manage shop listings and verification, respond to requests, message buyers, and report scams. Admins can moderate the marketplace and assign account roles. The app uses the same policy to show navigation and check actions.

Admins can use **Create permission** or **Edit** in the permission table to change labels and assign grants to buyer, seller, and admin roles. Permission keys stay fixed after creation. Built-in grants change existing feature access; custom keys can be assigned now and wired into features later. Guest browsing and the admin-only grant for account and permission management are fixed. Changes are stored in the same account store. Signed-in users receive changes when they reload or when the app refreshes their session.

The admin dashboard shows marketplace counts, recent requests, and the moderation queues. The **View the admin marketplace console** grant opens the marketplace administration pages. Separate grants control request editing, business verification, product editing, report resolution, scam and review moderation, request exports, and demo resets. Users with console access and without a page?s edit grant can still review its records. Account and permission management uses its own admin-only grant.

The server enforces permissions for account management. Marketplace requests, listings, reviews, and messages continue to use shared demo data in the current browser. The workspace UI gates its pages and actions by role. Seller accounts use the same sample shop. **Settings ? Reset local demo data** is available to admins.

## Project structure

- `src/main.jsx` mounts the React shell and workspace navigation and renders each page in the React app.
- `src/products.jsx` contains the React buyer catalog, seller inventory, and admin product moderation screens.
- `src/ui.jsx` contains shared React icons and avatars.
- `src/auth.jsx` contains sign-in, registration, and the Accounts & permissions screen.
- `server/auth.js` handles passwords, sessions, and account authorization.
- `public/js/` contains the existing demo state, marketplace and trust page templates, dialogs, and business rules.
- `css/` contains the shared light and dark styles.

## How the trust score works

Every seller starts at **40**, then:

- Business registration verified **+15**, owner ID **+10**, contact verified **+5** (unverified contact **−5**)
- History up to **+10** (under 6 months **−8**)
- Secure checkout **+5 / −5**, return policy **+5**
- Genuine reviews: (average − 3) × 7.5, weighted by number of reviews (about −15 to +15)
- Fake-looking reviews: up to **−25** by share of all reviews
- Scam reports: **−12** per confirmed, **−4** per pending (max −45); 3+ confirmed reports cap the score at 25

**75+ Trusted** · **50–74 Use caution** · **below 50 High risk**

## Limitations of this prototype

- Marketplace records are fictional and stored in the browser. Account and session records are stored locally on the server.
- "Proof of purchase" accepts any order-number format, and the phone code is a fixed demo code.
- Verification documents are not really uploaded; only the file name is recorded for the admin.
- Link checks are heuristic: they look at the address only and don't fetch the site.

## Ideas for next steps

1. **Backend + database** (e.g. Node/Express + PostgreSQL, or Firebase/Supabase) so reports and reviews are shared between users.
2. **Verify account email addresses or phone numbers** before granting verified-buyer status.
3. **Moderator dashboard** to confirm or reject reports and remove fake reviews.
4. **Seller verification flow**: upload business registration and ID, verify phone by OTP.
5. **Real link intelligence**: domain age (WHOIS), Google Safe Browsing API, SSL certificate checks.
6. **Mobile app** (React Native / Flutter) or a browser extension that shows the trust score while shopping.
7. **Screenshot scanning (OCR)** so users can upload a chat screenshot instead of pasting text.
