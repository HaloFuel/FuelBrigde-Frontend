import { BaseEntity } from '../../../shared/domain/model/base-entity';

/**
 * @summary Entidad de dominio que representa una entrega en progreso.
 * @remarks Vincula un pedido con recursos logísticos (conductor + vehículo).
 * Rastrea el estado de la entrega desde su programación hasta su cierre,
 * siguiendo la Saga de despacho real del backend (Fulfillment).
 * @author FuelBridge Platform
 */
export class Delivery implements BaseEntity {
  id: string;
  orderId: string;
  providerId: string;
  driverId: string;
  vehicleId: string;
  status: string; // SCHEDULED, DISPATCHED, DELIVERED, FAILED
  scheduledDate: string;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  notes: string | null;

  constructor(params: {
    id: string;
    orderId: string;
    providerId: string;
    driverId: string;
    vehicleId: string;
    status: string;
    scheduledDate: string;
    dispatchedAt: string | null;
    deliveredAt: string | null;
    notes: string | null;
  }) {
    this.id = params.id;
    this.orderId = params.orderId;
    this.providerId = params.providerId;
    this.driverId = params.driverId;
    this.vehicleId = params.vehicleId;
    this.status = params.status;
    this.scheduledDate = params.scheduledDate;
    this.dispatchedAt = params.dispatchedAt;
    this.deliveredAt = params.deliveredAt;
    this.notes = params.notes;
  }
}

/**
 * POST /deliveries ejecuta la Saga completa del backend: valida conductor y
 * vehículo, reserva stock en Inventory y despacha el pedido en Ordering.
 */
export interface CreateDeliveryPayload {
  orderId: string;
  providerId: string;
  driverId: string;
  vehicleId: string;
  scheduledDate: string;
  notes?: string;
}
