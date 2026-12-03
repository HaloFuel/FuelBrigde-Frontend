import { SalesMetrics } from '../domain/model/sales-metrics.entity';
import { ProviderAnalyticsResource } from './analytics-response';

/**
 * @summary Assembler para transformar analítica de ventas entre capas.
 * @author FuelBridge Platform
 */
export class AnalyticsAssembler {
  toEntityFromResource(resource: ProviderAnalyticsResource): SalesMetrics {
    return new SalesMetrics({
      id: `analytics-${resource.providerId}`,
      providerId: String(resource.providerId),
      totalOrders: resource.totalOrders,
      confirmedOrders: resource.confirmedOrders,
      cancelledOrders: resource.cancelledOrders,
      totalRevenue: resource.totalRevenue,
      monthlyRevenue: resource.monthlyRevenue,
    });
  }
}
