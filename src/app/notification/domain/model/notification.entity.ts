import { BaseEntity } from '../../../shared/domain/model/base-entity';

/**
 * @summary Entidad de dominio que representa una notificación de usuario.
 * @remarks El backend (NotificationResource) la identifica con read y
 * referenceId; en la pantalla se usan isRead y orderId. Las crea solo el
 * backend cuando un pedido cambia de estado: la pantalla nunca las crea.
 * @author FuelBridge Platform
 */
export class Notification implements BaseEntity {
  id: string;
  userId: string;
  orderId: string | null;
  type: string;
  message: string;
  isRead: boolean;
  createdAt: string;

  constructor(params: {
    id: string;
    userId: string;
    orderId: string | null;
    type: string;
    message: string;
    isRead: boolean;
    createdAt: string;
  }) {
    this.id = params.id;
    this.userId = params.userId;
    this.orderId = params.orderId;
    this.type = params.type;
    this.message = params.message;
    this.isRead = params.isRead;
    this.createdAt = params.createdAt;
  }

  markAsRead(): void { this.isRead = true; }
  isOrderEvent(): boolean { return this.type.startsWith('ORDER_') || this.type === 'NEW_REQUEST' || this.type === 'REQUEST_PENDING'; }
  isPaymentEvent(): boolean { return this.type.startsWith('PAYMENT_'); }
  isDeliveryEvent(): boolean { return this.type.startsWith('DELIVERY_'); }
}
