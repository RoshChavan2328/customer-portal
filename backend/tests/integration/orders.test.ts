import request from 'supertest';
import app from '../../src/app';
import { sfQuery, sfGetOne } from '../../src/salesforce/client';
import jwt from 'jsonwebtoken';
import config from '../../src/config/env';

jest.mock('../../src/salesforce/client', () => ({
  getSFConnection: jest.fn(),
  sfQuery: jest.fn(),
  sfGetOne: jest.fn(),
}));

const mockSfQuery = sfQuery as jest.MockedFunction<typeof sfQuery>;
const mockSfGetOne = sfGetOne as jest.MockedFunction<typeof sfGetOne>;

describe('Orders Routes Integration', () => {
  let authToken: string;

  beforeAll(() => {
    // Generate valid session token for mock requests
    authToken = jwt.sign(
      {
        contactId: 'C1',
        accountId: 'ACC1',
        email: 'john@example.com',
      },
      config.jwt.secret,
      { expiresIn: '15m' }
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /orders', () => {
    test('should reject request without authentication', async () => {
      const res = await request(app).get('/orders');
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Authentication required');
    });

    test('should return list of orders for the account', async () => {
      const mockOrders = [
        { Id: 'O1', OrderNumber: '000001', Status: 'Draft', TotalAmount: 500, CreatedDate: '2026-07-16' },
      ];
      mockSfQuery.mockResolvedValueOnce(mockOrders);

      const res = await request(app)
        .get('/orders')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.orders).toEqual(mockOrders);
      expect(mockSfQuery).toHaveBeenCalledWith(expect.stringContaining("AccountId = 'ACC1'"));
    });
  });

  describe('GET /orders/:id', () => {
    test('should return order detail with flat line items', async () => {
      const mockOrder = {
        Id: 'O1',
        OrderNumber: '000001',
        Status: 'Draft',
        TotalAmount: 500,
        CreatedDate: '2026-07-16',
        AccountId: 'ACC1',
        OrderItems: {
          records: [
            { Id: 'OI1', Quantity: 2, UnitPrice: 250, Product2Id: 'P1', Product2: { Name: 'Product A' } },
          ],
        },
      };
      mockSfGetOne.mockResolvedValueOnce(mockOrder);

      const res = await request(app)
        .get('/orders/O1')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.order.id).toBe('O1');
      expect(res.body.order.lineItems).toEqual([
        { id: 'OI1', quantity: 2, unitPrice: 250, product2Id: 'P1', productName: 'Product A' },
      ]);
      expect(mockSfGetOne).toHaveBeenCalledWith(expect.stringContaining("Id = 'O1'"));
      expect(mockSfGetOne).toHaveBeenCalledWith(expect.stringContaining("AccountId = 'ACC1'"));
    });

    test('should return 404 if order does not exist or belongs to another account', async () => {
      mockSfGetOne.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/orders/O1')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toContain('not found');
    });
  });
});
