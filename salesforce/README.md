# Salesforce Metadata — Customer Portal

Deploy these in order before running the backend.

## Step 1 — Connected App (manual in Setup UI)

1. **Setup → App Manager → New Connected App**
2. **Basic Info**: Name = `Customer Portal BFF`, Contact Email = your admin email
3. **API (Enable OAuth Settings)**:
   - Callback URL: `http://localhost:4000/oauth/callback` (unused but required)
   - Selected OAuth Scopes: `api`, `refresh_token`
4. **Use Digital Signatures**: Upload your RSA public key (`public.pem`)
   ```bash
   # Generate keypair (run once, store private key securely)
   openssl genrsa -out private.key 2048
   openssl rsa -in private.key -pubout -out public.pem
   # Base64-encode private key for .env
   base64 -w 0 private.key   # Linux
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("private.key"))  # PowerShell
   ```
5. Note the **Consumer Key** → set as `SF_CLIENT_ID` in backend `.env`
6. After saving: **Manage → Edit Policies**:
   - IP Relaxation: Relax IP restrictions
   - Permitted Users: Admin approved users are pre-authorized

## Step 2 — Integration User Setup

1. Create a dedicated Salesforce user: `integration@yourcompany.com`
2. Profile: Minimum System Administrator or a custom Integration profile
3. **This user must NOT have UI login access in production** (set Login Hours to none, or use a Permission Set License)

## Step 3 — Permission Set: `CustomerPortal_Integration`

Create via Setup → Permission Sets → New, then assign to integration user.

**Object Settings to configure:**

| Object | Access |
|--------|--------|
| Account | Read, Create |
| Contact | Read, Create, Edit |
| Case | Read, Create |
| Order | Read |
| Quote (optional) | Read |
| OTP_Verification__c | Read, Create, Edit, Delete |

**Field-Level Security — Contact:**

| Field | Integration User | All Other Profiles |
|-------|----------------|-------------------|
| Password_Hash__c | Read/Edit | NO ACCESS |
| Failed_Login_Attempts__c | Read/Edit | No (or Read-only for admin) |
| Locked_Until__c | Read/Edit | No |
| Alternate_Email__c | Read/Edit | Read |
| Pending_Alternate_Email__c | Read/Edit | No Access |

> ⚠️ `Password_Hash__c` MUST be excluded from every page layout, list view, report type, and all non-integration permission sets. This is the primary security control.

## Step 4 — Deploy Custom Metadata

Use Salesforce CLI (SFDX) to deploy:
```bash
sf project deploy start --source-dir salesforce/force-app
```

Or deploy manually using the field definitions in `fields/` and `objects/` directories.

## Step 5 — Validation Rule on Case

**Field**: Case object
**Rule Name**: `Require_Verification_Before_Resolve`
**Formula**:
```
ISPICKVAL(Status, "Resolved")
AND ISPICKVAL(Category__c, "Account Recovery")
AND NOT(Verification_Checklist_Completed__c)
```
**Error Message**: `Account Recovery cases cannot be resolved until the Verification Checklist is marked complete.`
**Error Location**: Top of page

## Step 6 — Assign Pre-Authorization

In Connected App → Manage:
1. Click **Edit Policies**
2. Set Permitted Users: "Admin approved users are pre-authorized"
3. Click **Manage Profiles** / **Manage Permission Sets**
4. Add the `CustomerPortal_Integration` Permission Set
