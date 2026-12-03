/**
 * @summary Resource DTO real de entregas (Fulfillment service).
 * @remarks Misma forma que DeliveryResource en el BC Fulfillment: se usa
 * para calcular métricas de cumplimiento agregando por status.
 * @author FuelBridge Platform
 */
export interface DeliveryResource {
  id: number;
  orderId: number;
  providerId: number;
  driverId: number;
  vehicleId: number;
  status: string;
  scheduledDate: string;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  notes: string | null;
}
