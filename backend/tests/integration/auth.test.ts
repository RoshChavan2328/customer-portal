import request from 'supertest';
import app from '../../src/app';
import { sfGetOne, sfQuery, sfCreate, sfUpdate } from '../../src/salesforce/client';
import { sendOTP } from '../../src/services/email';
import jwt from 'jsonwebtoken';
import config from '../../src/config/env';

jest.mock('../../src/salesforce/client', () => ({
  getSFConnection: jest.fn(),
  sfQuery: jest.fn(),
  sfGetOne: jest.fn(),
  sfCreate: jest.fn(),
  sfUpdate: jest.fn(),
}));

jest.mock('../../src/services/email', () => ({
  sendOTP: jest.fn().mockResolvedValue(undefined),
  sendAlternateEmailNotification: jest.fn().mockResolvedValue(undefined),
  sendAlternateEmailConfirmedNotification: jest.fn().mockResolvedValue(undefined),
}));

const mockSfQuery = sfQuery as jest.MockedFunction<typeof sfQuery>;
const mockSfGetOne = sfGetOne as jest.MockedFunction<typeof sfGetOne>;
const mockSfCreate = sfCreate as jest.MockedFunction<typeof sfCreate>;
const mockSfUpdate = sfUpdate as jest.MockedFunction<typeof sfUpdate>;
const mockSendOTP = sendOTP as jest.MockedFunction<typeof sendOTP>;

describe('Auth Routes Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /auth/signup/check', () => {
    test('should return "new" when no contact matches', async () => {
      mockSfQuery.mockResolvedValueOnce([]);

      const res = await request(app)
        .post('/auth/signup/check')
        .set('X-Client', 'mobile')
        .send({ email: 'new@example.com', phone: '+919876543210' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ path: 'new' });
    });

    test('should return "already_exists" when email matches', async () => {
      mockSfQuery.mockResolvedValueOnce([
        { Id: 'C1', Email: 'existing@example.com', Phone: '+919876543210' },
      ]);

      const res = await request(app)
        .post('/auth/signup/check')
        .set('X-Client', 'mobile')
        .send({ email: 'existing@example.com', phone: '+919876543210' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ path: 'already_exists' });
    });

    test('should validate input parameters', async () => {
      const res = await request(app)
        .post('/auth/signup/check')
        .set('X-Client', 'mobile')
        .send({ email: 'not-an-email' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('POST /auth/signup', () => {
    test('should create account and contact if identity is new', async () => {
      mockSfQuery.mockResolvedValueOnce([]); // identity check passes
      mockSfCreate.mockResolvedValueOnce('ACC1'); // create Account
      mockSfCreate.mockResolvedValueOnce('C1'); // create Contact

      const res = await request(app)
        .post('/auth/signup')
        .set('X-Client', 'mobile') // skip CSRF + return token in body
        .send({
          firstName: 'John',
          lastName: 'Doe',
          companyName: 'ACME Corp',
          email: 'john@example.com',
          phone: '+919876543210',
          password: 'ValidPassword1',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toEqual({
        contactId: 'C1',
        email: 'john@example.com',
        name: 'John Doe',
      });
      expect(mockSfCreate).toHaveBeenCalledTimes(2);
    });

    test('should reject with 409 if identity check fails during signup check race', async () => {
      mockSfQuery.mockResolvedValueOnce([
        { Id: 'C1', Email: 'john@example.com', Phone: '+919876543210' },
      ]); // identity check says already_exists

      const res = await request(app)
        .post('/auth/signup')
        .set('X-Client', 'mobile')
        .send({
          firstName: 'John',
          lastName: 'Doe',
          companyName: 'ACME Corp',
          email: 'john@example.com',
          phone: '+919876543210',
          password: 'ValidPassword1',
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toContain('already exists');
    });

    test('should reject weak password', async () => {
      const res = await request(app)
        .post('/auth/signup')
        .set('X-Client', 'mobile')
        .send({
          firstName: 'John',
          lastName: 'Doe',
          companyName: 'ACME Corp',
          email: 'john@example.com',
          password: 'weak',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Password must be at least');
    });
  });

  describe('POST /auth/login', () => {
    const bcrypt = require('bcryptjs');
    const hashedPassword = bcrypt.hashSync('ValidPassword1', 12);

    test('should return needs_password_setup if Contact has no password', async () => {
      mockSfGetOne.mockResolvedValueOnce({
        Id: 'C1',
        AccountId: 'ACC1',
        Name: 'John Doe',
        Email: 'john@example.com',
        Password_Hash__c: null,
      });

      const res = await request(app)
        .post('/auth/login')
        .set('X-Client', 'mobile')
        .send({ identifier: 'john@example.com', password: 'ValidPassword1' });

      expect(res.status).toBe(200);
      expect(res.body.path).toBe('needs_password_setup');
      expect(res.body).toHaveProperty('setupToken');
    });

    test('should return 423 locked response if contact is locked out', async () => {
      const lockTime = new Date(Date.now() + 60 * 1000).toISOString();
      mockSfGetOne.mockResolvedValueOnce({
        Id: 'C1',
        AccountId: 'ACC1',
        Name: 'John Doe',
        Email: 'john@example.com',
        Password_Hash__c: hashedPassword,
        Locked_Until__c: lockTime,
      });

      const res = await request(app)
        .post('/auth/login')
        .set('X-Client', 'mobile')
        .send({ identifier: 'john@example.com', password: 'ValidPassword1' });

      expect(res.status).toBe(423);
      expect(res.body.error).toContain('locked');
    });
  });
});
