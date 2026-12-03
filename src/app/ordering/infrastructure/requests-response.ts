/**
 * @summary Resource DTO real de solicitudes de combustible (Ordering service).
 * @remarks Forma exacta de FuelRequestResource en el backend:
 * record FuelRequestResource(Long id, Long buyerCompanyId, Long providerId, Long equipmentId,
 * Long fuelProductId, String fuelType, String productName, Double quantity, String unit,
 * Double unitPrice, String deliveryAddress, LocalDate deliveryDate, RequestStatus status,
 * String source, String rejectionReason, Date createdAt, Date updatedAt).
 * @author FuelBridge Platform
 */
export interface RequestResource {
  id: number;
  buyerCompanyId: number;
  providerId: number;
  equipmentId: number | null;
  fuelProductId: number;
  fuelType: string;
  productName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  deliveryAddress: string;
  deliveryDate: string;
  status: string;
  source: string;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * @summary Cuerpo de la petición POST /fuel-requests.
 * @remarks El backend completa productName, fuelType y unitPrice a partir del
 * producto indicado; no hay que enviarlos desde el formulario.
 * @author FuelBridge Platform
 */
export interface CreateFuelRequestBody {
  buyerCompanyId: number;
  providerId: number;
  fuelProductId: number;
  equipmentId?: number;
  quantity: number;
  unit: string;
  deliveryAddress: string;
  deliveryDate: string;
  source?: string;
}
