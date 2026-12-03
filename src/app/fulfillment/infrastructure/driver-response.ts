/**
 * @summary Resource DTO para conductores.
 * @remarks Refleja el DriverResource real del backend (fuelbridge-fulfillment-service):
 * ids numéricos y sin createdAt.
 * @author FuelBridge Platform
 */
export interface DriverResource {
  id: number;
  providerId: number;
  firstName: string;
  lastName: string;
  licenseNumber: string;
  phoneNumber: string;
  email: string;
  status: string;
}
