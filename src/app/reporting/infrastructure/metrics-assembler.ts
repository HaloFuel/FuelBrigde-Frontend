import { FulfillmentMetrics } from '../domain/model/fulfillment-metrics.entity';
import { DeliveryResource } from './metrics-response';

/**
 * @summary Assembler para calcular métricas de cumplimiento logístico.
 * @remarks El backend no expone un endpoint de métricas: se calculan desde
 * las entregas reales de un proveedor (DeliveryResource), contando por
 * status y comparando scheduledDate con deliveredAt.
 * @author FuelBridge Platform
 */
export class MetricsAssembler {
  toFulfillmentMetrics(providerId: string, deliveries: DeliveryResource[]): FulfillmentMetrics {
    const totalDeliveries = deliveries.length;
    const delivered = deliveries.filter((d) => d.status === 'DELIVERED');

    const onTimeDeliveries = delivered.filter(
      (d) => d.deliveredAt !== null && d.deliveredAt.slice(0, 10) <= d.scheduledDate.slice(0, 10),
    ).length;

    const avgFulfillmentRate = totalDeliveries > 0 ? (delivered.length / totalDeliveries) * 100 : 0;

    const leadTimes = delivered
      .filter((d) => d.dispatchedAt !== null && d.deliveredAt !== null)
      .map(
        (d) =>
          (new Date(d.deliveredAt as string).getTime() - new Date(d.dispatchedAt as string).getTime()) /
          (1000 * 60 * 60 * 24),
      );
    const avgLeadTime = leadTimes.length > 0 ? leadTimes.reduce((sum, t) => sum + t, 0) / leadTimes.length : 0;

    return new FulfillmentMetrics({
      id: `fulfillment-${providerId}`,
      providerId,
      avgFulfillmentRate: Math.round(avgFulfillmentRate * 10) / 10,
      avgLeadTime: Math.round(avgLeadTime * 10) / 10,
      totalDeliveries,
      onTimeDeliveries,
      period: 'LIVE',
      createdAt: new Date().toISOString(),
    });
  }
}
