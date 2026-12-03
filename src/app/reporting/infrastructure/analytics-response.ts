/**
 * @summary Resource DTO para analítica de ventas (Reporting service).
 * @remarks Refleja ProviderAnalyticsResource real del backend:
 * record ProviderAnalyticsResource(Long providerId, long totalOrders,
 * long confirmedOrders, long cancelledOrders, double totalRevenue,
 * List<MonthlyAmount> monthlyRevenue). MonthlyAmount.month viene en
 * formato "YYYY-MM", no como nombre de mes.
 * @author FuelBridge Platform
 */
export interface MonthlyAmountResource {
  month: string;
  monthIndex: number;
  amount: number;
}

export interface ProviderAnalyticsResource {
  providerId: number;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  monthlyRevenue: MonthlyAmountResource[];
}

/**
 * @summary Resource DTO para analítica de compras (Reporting service).
 * @remarks Refleja BuyerAnalyticsResource real del backend:
 * record BuyerAnalyticsResource(Long companyId, long totalOrders,
 * double totalSpent, long completedPayments, long pendingPayments,
 * List<MonthlyAmount> monthlySpending).
 */
export interface BuyerAnalyticsResource {
  companyId: number;
  totalOrders: number;
  totalSpent: number;
  completedPayments: number;
  pendingPayments: number;
  monthlySpending: MonthlyAmountResource[];
}
