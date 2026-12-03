/**
 * @summary Resource DTO para vehículos.
 * @remarks Refleja el VehicleResource real del backend (fuelbridge-fulfillment-service):
 * ids numéricos y sin createdAt.
 * @author FuelBridge Platform
 */
export interface VehicleResource {
  id: number;
  providerId: number;
  licensePlate: string;
  brand: string;
  model: string;
  capacity: number;
  unit: string;
  status: string;
}
