/**
 * @summary Resource DTO para entregas.
 * @remarks Refleja el DeliveryResource real del backend (fuelbridge-fulfillment-service):
 * ids numéricos, status es el enum DeliveryStatus (SCHEDULED, DISPATCHED,
 * DELIVERED, FAILED) y dispatchedAt/deliveredAt son fechas-hora nulas hasta
 * que ocurre cada paso de la Saga.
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

/** Cuerpo de POST /deliveries: programa la entrega y dispara la Saga completa. */
export interface CreateDeliveryBody {
  orderId: number;
  providerId: number;
  driverId: number;
  vehicleId: number;
  scheduledDate: string;
  notes?: string;
}

/** Cuerpo de POST /deliveries/{id}/fail: el motivo se guarda en notes. */
export interface FailDeliveryBody {
  reason: string;
}
