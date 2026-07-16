import { checkIdentity, maskEmail, validatePasswordStrength, escapeSoql } from '../../src/services/identity';
import { sfQuery } from '../../src/salesforce/client';

jest.mock('../../src/salesforce/client', () => ({
  sfQuery: jest.fn(),
  sfGetOne: jest.fn(),
}));

const mockSfQuery = sfQuery as jest.MockedFunction<typeof sfQuery>;

describe('Identity Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('escapeSoql', () => {
    test('should escape single quotes', () => {
      expect(escapeSoql("O'Connor")).toBe("O\\'Connor");
      expect(escapeSoql("Test 'Value'")).toBe("Test \\'Value\\'");
    });
  });

  describe('maskEmail', () => {
    test('should mask email addresses correctly', () => {
      expect(maskEmail('john.doe@example.com')).toBe('j***@example.com');
      expect(maskEmail('ab@x.co')).toBe('a***@x.co');
      expect(maskEmail('a@b.com')).toBe('a***@b.com');
      expect(maskEmail('invalid-email')).toBe('***');
    });
  });

  describe('validatePasswordStrength', () => {
    test('should fail when password is less than 8 characters', () => {
      expect(validatePasswordStrength('Short1')).toEqual({
        valid: false,
        message: 'Password must be at least 8 characters long.',
      });
    });

    test('should fail when password contains no uppercase letter', () => {
      expect(validatePasswordStrength('lowercase123')).toEqual({
        valid: false,
        message: 'Password must contain at least one uppercase letter.',
      });
    });

    test('should fail when password contains no digit', () => {
      expect(validatePasswordStrength('NoDigitUpper')).toEqual({
        valid: false,
        message: 'Password must contain at least one digit.',
      });
    });

    test('should pass when password is valid', () => {
      expect(validatePasswordStrength('ValidPass123')).toEqual({
        valid: true,
      });
    });
  });

  describe('checkIdentity', () => {
    test('should return new if no records match', async () => {
      mockSfQuery.mockResolvedValueOnce([]);

      const check = await checkIdentity('test@example.com', '+919876543210');
      expect(check).toEqual({ result: 'new' });
      expect(mockSfQuery).toHaveBeenCalled();
    });

    test('should return already_exists if exactly one record matches same email', async () => {
      const mockContact = {
        Id: 'C1',
        Email: 'test@example.com',
        Phone: '+919876543210',
      };
      mockSfQuery.mockResolvedValueOnce([mockContact]);

      const check = await checkIdentity('test@example.com', '+919876543210');
      expect(check).toEqual({ result: 'already_exists', contact: mockContact });
    });

    test('should return conflict if phone matched a different contact email', async () => {
      const mockContact = {
        Id: 'C1',
        Email: 'other@example.com',
        Phone: '+919876543210',
      };
      mockSfQuery.mockResolvedValueOnce([mockContact]);

      const check = await checkIdentity('test@example.com', '+919876543210');
      expect(check).toEqual({ result: 'conflict', contact: mockContact });
    });

    test('should return conflict if multiple records match', async () => {
      const mockContacts = [
        { Id: 'C1', Email: 'test@example.com', Phone: '+919876543210' },
        { Id: 'C2', Email: 'other@example.com', Phone: '+919876543211' },
      ];
      mockSfQuery.mockResolvedValueOnce(mockContacts);

      const check = await checkIdentity('test@example.com', '+919876543210');
      expect(check).toEqual({ result: 'conflict' });
    });
  });
});
