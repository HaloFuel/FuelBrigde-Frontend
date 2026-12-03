import { BaseEntity } from '../../../shared/domain/model/base-entity';

export class FuelProduct implements BaseEntity {
  id: string;
  name: string;
  type: string;
  description: string;
  pricePerLiter: number;
  unit: string;
  isActive: boolean;
  createdAt: string;
  // El backend sí tiene estos campos (availableStock/capacity en
  // FuelProductResource); se necesitan para precargar el formulario de
  // edición, ya que PUT reemplaza el producto completo.
  availableStock: number;
  capacity: number;
  providerId: string;

  constructor(params: {
    id: string;
    name: string;
    type: string;
    description: string;
    pricePerLiter: number;
    unit: string;
    isActive: boolean;
    createdAt: string;
    availableStock: number;
    capacity: number;
    providerId: string;
  }) {
    this.id = params.id;
    this.name = params.name;
    this.type = params.type;
    this.description = params.description;
    this.pricePerLiter = params.pricePerLiter;
    this.unit = params.unit;
    this.isActive = params.isActive;
    this.createdAt = params.createdAt;
    this.availableStock = params.availableStock;
    this.capacity = params.capacity;
    this.providerId = params.providerId;
  }
}

/**
 * El backend (POST /fuel-products) exige providerId, availableStock y
 * capacity; no existe descripción en FuelProductResource, así que no se
 * envía.
 */
export interface CreateProductPayload {
  name: string;
  type: string;
  description: string;
  pricePerLiter: number;
  unit: string;
  availableStock: number;
  capacity: number;
  providerId: string;
}

/**
 * El backend edita con PUT (reemplaza el recurso completo), no con PATCH:
 * todos los campos son obligatorios.
 */
export interface UpdateProductPayload {
  name: string;
  type: string;
  description: string;
  pricePerLiter: number;
  unit: string;
  isActive: boolean;
  availableStock: number;
  capacity: number;
}
