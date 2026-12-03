export type PaymentMethod = 'BANK_TRANSFER' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CASH';
export interface Payment {
  id: string;
  orderId: string;
  companyId: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  paymentMethod: PaymentMethod;
  transactionReference: string | null;
  paidAt: string | null;
}
