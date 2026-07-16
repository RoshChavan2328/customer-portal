// ============================================================
// Salesforce object shapes
// ============================================================

export interface SFContact {
  Id: string;
  AccountId: string;
  Name: string;
  FirstName: string;
  LastName: string;
  Email: string;
  Phone: string | null;
  Alternate_Email__c: string | null;
  Pending_Alternate_Email__c: string | null;
  Password_Hash__c: string | null;
  Failed_Login_Attempts__c: number;
  Locked_Until__c: string | null; // ISO datetime string
}

export interface SFOTPRecord {
  Id: string;
  Contact__c: string;
  Code_Hash__c: string;
  Purpose__c: 'password_reset' | 'password_setup' | 'alternate_email_confirm';
  Sent_To__c: string;
  Expires_At__c: string; // ISO datetime string
  Consumed__c: boolean;
}

export interface SFOrder {
  Id: string;
  OrderNumber: string;
  Status: string;
  TotalAmount: number;
  CreatedDate: string;
  AccountId: string;
}

export interface SFOrderItem {
  Id: string;
  Quantity: number;
  UnitPrice: number;
  Product2Id: string;
  Product2: {
    Name: string;
  };
}

export interface SFCase {
  Id: string;
  CaseNumber: string;
  Category__c: string;
  Subcategory__c: string;
  ContactId: string | null;
  Description: string;
  Status: string;
}

// ============================================================
// JWT payloads
// ============================================================

export interface JWTPayload {
  contactId: string;
  accountId: string;
  email: string;
  iat: number;
  exp: number;
}

export interface RecoveryTokenPayload {
  contactId: string;
  purpose: 'recovery';
  iat: number;
  exp: number;
}

// ============================================================
// Express request augmentation
// ============================================================

import { Request } from 'express';

export interface AuthRequest extends Request {
  user?: JWTPayload;
}

// ============================================================
// Domain types
// ============================================================

export type SignupCheckResult = 'new' | 'already_exists' | 'conflict';

export type RecoveryOption = 'primary' | 'alternate';
