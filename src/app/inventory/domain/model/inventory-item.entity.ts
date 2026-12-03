import { BaseEntity } from '../../../shared/domain/model/base-entity';

/**
 * El backend no tiene un recurso de inventario aparte: el stock vive dentro
 * de FuelProductResource. Cada InventoryItem se construye a partir de un
 * producto real (ver InventoryAssembler); reservedQuantity siempre es 0
 * porque las reservas las maneja Fulfillment y ya están restadas de
 * availableStock.
 */
export class InventoryItem implements BaseEntity {
  id: string;
  productId: string;
  providerId: string;
  availableQuantity: number;
  reservedQuantity: number;
  unit: string;
  lastUpdated: string;

  constructor(params: {
    id: string;
    productId: string;
    providerId: string;
    availableQuantity: number;
    reservedQuantity: number;
    unit: string;
    lastUpdated: string;
  }) {
    this.id = params.id;
    this.productId = params.productId;
    this.providerId = params.providerId;
    this.availableQuantity = params.availableQuantity;
    this.reservedQuantity = params.reservedQuantity;
    this.unit = params.unit;
    this.lastUpdated = params.lastUpdated;
  }
}

/**
 * Cuerpo real de POST /fuel-products/{id}/update-stock.
 */
export interface UpdateStockPayload {
  newStock: number;
}
