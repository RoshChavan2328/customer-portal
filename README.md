# Customer Portal — Hackathon v3

Salesforce-backed customer login & order viewing. Covers the full v3 system design doc: signup/login with brute-force protection, password recovery via OTP or Support Case, alternate recovery email management, and order history/detail viewing.

---

## Project Structure

```
customer-portal/
├── backend/          Node.js + Express + TypeScript BFF
├── web/              Next.js 14 (App Router) website
├── salesforce/       Deployable Salesforce metadata (SFDX)
└── README.md
```

---

## Quick Start

### Prerequisites
- Node.js 18+
- A Salesforce org (Developer Edition is fine for hackathon)
- SMTP credentials (SendGrid, Gmail SMTP, Mailgun, etc.)

### 1. Deploy Salesforce Metadata

```powershell
# Install SF CLI if needed
npm install -g @salesforce/cli

# Authenticate to your org
sf org login web --alias my-dev-org

# Deploy all metadata (fields, object, validation rule, permission set)
sf project deploy start --source-dir salesforce/force-app --target-org my-dev-org
```

Then follow `salesforce/README.md` to:
- Create the Connected App (JWT Bearer Flow)
- Create the integration user
- Assign the `CustomerPortal_Integration` permission set

### 2. Backend Setup

```powershell
cd backend

# Install dependencies
npm install

# Configure environment
Copy-Item .env.example .env
# Edit .env — fill in SF credentials, SMTP, JWT_SECRET

# Generate RSA keypair for Salesforce JWT Bearer Flow
# (PowerShell with OpenSSL)
openssl genrsa -out private.key 2048
openssl rsa -in private.key -pubout -out public.pem
# Upload public.pem to your Connected App in Salesforce
# Base64-encode private.key for the env var:
[Convert]::ToBase64String([IO.File]::ReadAllBytes("private.key")) | Set-Content sf_private_key_b64.txt
# Copy the content of sf_private_key_b64.txt into SF_PRIVATE_KEY_BASE64 in .env

# Start dev server (runs on http://localhost:4000)
npm run dev
```

### 3. Frontend Setup

```powershell
cd web

# Install dependencies
npm install

# Configure environment
Copy-Item .env.local.example .env.local
# Edit .env.local: set NEXT_PUBLIC_API_URL=http://localhost:4000

# Start dev server (runs on http://localhost:3000)
npm run dev
```

### 4. Mobile App Setup (Expo / React Native)

```powershell
cd mobile

# Install dependencies
npm install

# Start the Expo development server
npm start
```

- Press `a` to run on an Android emulator.
- Press `i` to run on an iOS simulator.
- Scan the QR code with the Expo Go app on a physical phone to run on a real device.

---

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /health | — | Health check |
| GET | /auth/csrf-token | — | CSRF token for web clients |
| POST | /auth/signup/check | — | Check if email/phone is already registered |
| POST | /auth/signup | — | Create new Account + Contact |
| POST | /auth/login | — | Password login → JWT/cookie |
| POST | /auth/logout | — | Clear session cookie |
| POST | /auth/password/forgot | — | Start password recovery |
| POST | /auth/password/otp/send | — | Send OTP to selected email |
| POST | /auth/password/reset | — | Verify OTP + set new password |
| POST | /auth/password/setup | — | First-time password for rep-created contacts |
| GET | /account/me | ✅ | Current user profile |
| POST | /account/alternate-email | ✅ | Start alternate email add/change |
| POST | /account/alternate-email/confirm | ✅ | Confirm via OTP |
| GET | /orders | ✅ | Order history list |
| GET | /orders/:id | ✅ | Order detail + line items |
| POST | /support/case | — | Create Account Recovery case |

**Web clients**: send `X-Client: web` + CSRF token header (`X-CSRF-Token`). Auth via `auth_token` httpOnly cookie.
**Mobile clients**: send `X-Client: mobile` + `Authorization: Bearer <token>`. No CSRF needed.

---

## Architecture

```
Website (Next.js)          Mobile App (React Native)
        |                              |
        +--------------+---------------+
                       | REST/HTTPS
              Backend BFF (Node.js/Express)
              Auth · Rate Limiting · CSRF · Phone Normalization
                       |
              Salesforce APIs (JWT Bearer Flow)
              Contact · OTP_Verification__c · Account · Case · Order
```

---

## Security Model

| Control | Implementation |
|---------|---------------|
| Password storage | bcrypt (cost 12) — hash only, never plaintext |
| Password_Hash__c access | FLS restricted to integration user permission set only |
| Brute-force protection | 5 failed attempts → lockout (Contact.Locked_Until__c) |
| OTP protection | Max 3 attempts per OTP → invalidate; 3 OTPs/30 min per contact |
| SF ID exposure | Recovery flow uses signed opaque token, never raw ContactId |
| CSRF | Double-submit cookie for all web state-changing endpoints |
| Phone deduplication | E.164 normalization on all intake endpoints |
| Alternate email | Requires confirmation (pending → confirmed) before usable for recovery |
| Agent recovery | Mandatory 2-of-5 checklist enforced by Salesforce validation rule |
| Session | Stateless JWT — document as known gap (no forced invalidation) |

---

## Known Hackathon Gaps

| Gap | Impact | Production Fix |
|-----|--------|----------------|
| Every auth action = live SF API call | API limit / latency | Move auth to Postgres (Section 11 of design doc) |
| Stateless JWT — no force-logout | Stolen token valid until expiry | Add revocation list (Redis or DB) |
| Lockout counter on Contact field | Can race on concurrent requests | Row-level lock in Postgres |
| Text(Encrypted) ≠ encryption-at-rest | SF admin can theoretically access hash | Salesforce Shield (paid) or move to Postgres |

---

## Development Notes

- `backend/src/salesforce/client.ts` — auto-reconnects on `INVALID_SESSION_ID` errors
- `backend/src/services/otp.ts` — attempt counter is in-memory (resets on server restart); move to Redis/DB in production
- `web/middleware.ts` — Next.js edge middleware checks `auth_token` cookie for route protection
- CSRF token is fetched via `GET /auth/csrf-token` and stored in a cookie; the web API client reads it automatically
