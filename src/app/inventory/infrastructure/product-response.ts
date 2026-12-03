/**
 * @summary Resource DTO real de productos de combustible (Inventory service).
 * @remarks Forma exacta de FuelProductResource en el backend:
 * record FuelProductResource(Long id, String name, FuelType fuelType, Double pricePerUnit,
 * String unit, Double availableStock, Double capacity, Long providerId, Boolean active).
 * @author FuelBridge Platform
 */
export interface ProductResource {
  id: number;
  name: string;
  fuelType: string;
  pricePerUnit: number;
  unit: string;
  availableStock: number;
  capacity: number;
  providerId: number;
  active: boolean;
}

/**
 * Cuerpo de POST /fuel-products.
 */
export interface CreateFuelProductBody {
  name: string;
  fuelType: string;
  pricePerUnit: number;
  unit: string;
  availableStock: number;
  capacity: number;
  providerId: number;
  active: boolean;
}

/**
 * Cuerpo de PUT /fuel-products/{id}. El backend reemplaza el recurso
 * completo (no admite PATCH) y no permite cambiar el proveedor propietario.
 */
export interface UpdateFuelProductBody {
  name: string;
  fuelType: string;
  pricePerUnit: number;
  unit: string;
  availableStock: number;
  capacity: number;
  active: boolean;
}

/**
 * Cuerpo de POST /fuel-products/{id}/update-stock.
 */
export interface UpdateStockBody {
  newStock: number;
}
