/**
 * @summary Resource DTO real de pedidos de combustible (Ordering service).
 * @remarks Forma exacta de FuelOrderResource en el backend:
 * record FuelOrderResource(Long id, Long requestId, Long companyId, Long providerId,
 * Long fuelProductId, Long equipmentId, Double requestedQuantity, Double totalPrice,
 * OrderStatus status, String deliveryAddress, LocalDate scheduledDate).
 * @author FuelBridge Platform
 */
export interface OrderResource {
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
