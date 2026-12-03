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
