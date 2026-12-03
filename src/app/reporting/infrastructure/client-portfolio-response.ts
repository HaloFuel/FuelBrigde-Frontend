/**
 * @summary Resource DTO real de pedidos de combustible (Ordering service).
 * @remarks Misma forma que OrderResource en el BC Ordering: se usa para
 * armar la cartera de clientes agrupando por companyId.
 * @author FuelBridge Platform
 */
export interface FuelOrderResource {
  id: number;
  requestId: number | null;
  companyId: number;
  providerId: number;
  fuelProductId: number;
  equipmentId: number | null;
  requestedQuantity: number;
  totalPrice: number;
  status: string;
  deliveryAddress: string;
  scheduledDate: string;
}

/**
 * @summary Resource DTO real de empresas compradoras (IAM service).
 * @remarks record BuyerCompanyResource(Long id, String name, String ruc,
 * String sector, String address, String contactEmail, String phone).
 * @author FuelBridge Platform
 */
export interface BuyerCompanyResource {
  id: number;
  name: string;
  ruc: string;
  sector: string;
  address: string;
  contactEmail: string;
  phone: string;
}
