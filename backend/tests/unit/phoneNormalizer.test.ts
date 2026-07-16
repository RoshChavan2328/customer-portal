import { Request, Response, NextFunction } from 'express';
import { normalizePhone } from '../../src/middleware/phoneNormalizer';

describe('normalizePhone middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction = jest.fn();

  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    nextFunction = jest.fn();
  });

  test('should pass through when phone is not provided', () => {
    mockRequest.body = {};
    normalizePhone(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(nextFunction).toHaveBeenCalled();
    expect(mockResponse.status).not.toHaveBeenCalled();
  });

  test('should pass through and do nothing when phone is empty string', () => {
    mockRequest.body = { phone: '' };
    normalizePhone(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(nextFunction).toHaveBeenCalled();
    expect(mockResponse.status).not.toHaveBeenCalled();
    expect(mockRequest.body.phone).toBe('');
  });

  test('should normalize valid Indian phone number without country code', () => {
    mockRequest.body = { phone: '9876543210' };
    normalizePhone(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(nextFunction).toHaveBeenCalled();
    expect(mockRequest.body.phone).toBe('+919876543210');
  });

  test('should normalize valid international phone number', () => {
    mockRequest.body = { phone: '+14155552671' };
    normalizePhone(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(nextFunction).toHaveBeenCalled();
    expect(mockRequest.body.phone).toBe('+14155552671');
  });

  test('should respond 400 for invalid phone number', () => {
    mockRequest.body = { phone: '12345' };
    normalizePhone(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(nextFunction).not.toHaveBeenCalled();
    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'Invalid phone number format.',
    });
  });

  test('should respond 400 for totally unparseable input', () => {
    mockRequest.body = { phone: 'abcdefgh' };
    normalizePhone(mockRequest as Request, mockResponse as Response, nextFunction);
    expect(nextFunction).not.toHaveBeenCalled();
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });
});
