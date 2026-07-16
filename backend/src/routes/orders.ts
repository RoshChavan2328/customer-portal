import { Router, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { sfQuery, sfGetOne } from '../salesforce/client';
import { SFOrder, SFOrderItem, AuthRequest } from '../types';
import { escapeSoql } from '../services/identity';

const router: Router = Router();

// All order routes require authentication
router.use(requireAuth);

// -----------------------------------------------------------------------
// GET /orders  — list orders for the authenticated account
// -----------------------------------------------------------------------

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user!;

  try {
    const orders = await sfQuery<SFOrder>(`
      SELECT Id, OrderNumber, Status, TotalAmount, CreatedDate
      FROM Order
      WHERE AccountId = '${escapeSoql(user.accountId)}'
      ORDER BY CreatedDate DESC
      LIMIT 50
    `);

    res.json({ orders });
  } catch (err) {
    console.error('[orders/list] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// -----------------------------------------------------------------------
// GET /orders/:id  — fetch a single order with line items
// -----------------------------------------------------------------------

interface OrderWithItems extends SFOrder {
  OrderItems?: {
    records: SFOrderItem[];
  };
}

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user!;
  const orderId = req.params['id'];

  if (!orderId) {
    res.status(400).json({ error: 'Order ID is required.' });
    return;
  }

  try {
    const order = await sfGetOne<OrderWithItems>(`
      SELECT Id, OrderNumber, Status, TotalAmount, CreatedDate,
             (SELECT Id, Quantity, UnitPrice, Product2Id, Product2.Name
              FROM OrderItems)
      FROM Order
      WHERE Id = '${escapeSoql(orderId)}'
        AND AccountId = '${escapeSoql(user.accountId)}'
      LIMIT 1
    `);

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    // Flatten the nested relationship response
    const lineItems: SFOrderItem[] = order.OrderItems?.records ?? [];

    res.json({
      order: {
        id: order.Id,
        orderNumber: order.OrderNumber,
        status: order.Status,
        totalAmount: order.TotalAmount,
        createdDate: order.CreatedDate,
        accountId: order.AccountId,
        lineItems: lineItems.map((item) => ({
          id: item.Id,
          quantity: item.Quantity,
          unitPrice: item.UnitPrice,
          product2Id: item.Product2Id,
          productName: item.Product2?.Name ?? null,
        })),
      },
    });
  } catch (err) {
    console.error('[orders/detail] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
