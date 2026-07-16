# Salesforce Connected App Certificate & Env Config Guide

I have automatically generated the RSA private key and self-signed certificate in the root of your project directory using the Git installation's OpenSSL utility. 

You do **not** need to generate them yourself!

---

## 🔑 Generated Files in your Project Root

1. **`private.key`** (PEM Private Key): Used by the BFF backend to sign JWT assertions when requesting OAuth access tokens from Salesforce.
2. **`server.crt`** (X.509 Certificate): Contains the public key associated with your private key. You will upload this file to the Salesforce Connected App.
3. **`.env`** (Backend Config): The generated private key has already been base64-encoded and substituted into `SF_PRIVATE_KEY_BASE64` in `backend/.env`. A random `JWT_SECRET` has also been auto-configured for you!

---

## ⚙️ Step-by-Step Salesforce Setup

### Step 1: Create a Connected App in Salesforce
1. Sign in to your Salesforce org (Sandbox, Developer Edition, or Production).
2. Go to **Setup** -> **App Manager** (under Platform Tools).
3. Click **New Connected App** at the top right.
4. Fill in the required fields:
   - **Connected App Name**: `Customer Portal BFF`
   - **API Name**: `Customer_Portal_BFF`
   - **Contact Email**: `admin@yourcompany.com` (or your email)
5. Under **API (Enable OAuth Settings)**:
   - Check **Enable OAuth Settings**.
   - **Callback URL**: Enter `https://login.salesforce.com/services/oauth2/callback` (or your sandbox URL).
   - Check **Use digital signatures**.
   - Click **Choose File** and upload the **`server.crt`** file located at `C:\Projects\customer-portal\server.crt`.
   - Add the following **OAuth Scopes**:
     - `Access and manage your data (api)`
     - `Perform requests on your behalf at any time (refresh_token, offline_access)`
6. Click **Save** (it can take up to 10 minutes for the app to activate on Salesforce's servers).

---

### Step 2: Configure Connected App OAuth Policies
Once saved, click **Manage** on the Connected App page (or go to **Setup** -> **Manage Connected Apps** -> **Customer Portal BFF** -> **Edit Policies**):
1. Under **OAuth Policies**:
   - Change **Permitted Users** to: **"Admin approved users are pre-authorized"**.
   - Click **Save**.
2. Scroll down to the **Profiles** or **Permission Sets** related list on the management page:
   - Click **Manage Profiles** or **Manage Permission Sets**.
   - Add the Profile or Permission Set associated with your integration user (e.g. System Administrator or your custom permission set).
   - This ensures the API call bypasses user authorization prompts.

---

### Step 3: Retrieve the Consumer Key
1. Go back to **App Manager** -> **Customer Portal BFF** -> **View**.
2. Under **API (Enable OAuth Settings)**, locate the **Consumer Key** (it is a long alphanumeric string).
3. Copy this key.

---

### Step 4: Populate remaining `.env` values
Open `C:\Projects\customer-portal\backend\.env` and complete the configuration:

```ini
# 1. Paste your Connected App Consumer Key here:
SF_CLIENT_ID=YOUR_COPIED_CONSUMER_KEY

# 2. Enter your Salesforce Integration User's username:
SF_USERNAME=your_integration_user@domain.com

# 3. Choose login URL (https://test.salesforce.com for sandbox, or login.salesforce.com for production)
SF_LOGIN_URL=https://login.salesforce.com

# 4. Fill in SMTP details for email triggers (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS)
# (e.g., using SendGrid, Gmail, Mailgun)
```

---

## 🚀 Running Verification
After deploying the Salesforce metadata files from `salesforce/force-app` using:
```powershell
sf project deploy start --source-dir salesforce/force-app
```
And setting up the Connected App, launch the backend and check console logs:
```powershell
cd C:\Projects\customer-portal\backend
npm run dev
```
If configured correctly, you should see:
`[SF] Connection established via JWT Bearer Flow`
`[server] Customer Portal BFF running on http://localhost:4000`
