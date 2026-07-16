export interface Order {
  Id: string;
  OrderNumber: string;
  Status: string;
  TotalAmount: number;
  CreatedDate: string;
}

export interface OrderItem {
  Id: string;
  Quantity: number;
  UnitPrice: number;
  Product2Id: string;
  Product2?: {
    Name: string;
  };
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  createdDate: string;
  accountId: string;
  lineItems: Array<{
    id: string;
    quantity: number;
    unitPrice: number;
    product2Id: string;
    productName: string;
  }>;
}

export interface ContactProfile {
  id: string;
  name: string;
  email: string;
  alternateEmail: string | null;
  pendingAlternateEmail: string | null;
}

export interface RecoveryOption {
  type: 'primary' | 'alternate';
  masked: string;
}
