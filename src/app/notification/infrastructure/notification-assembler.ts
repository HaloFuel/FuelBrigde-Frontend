import { Notification } from '../domain/model/notification.entity';
import { NotificationResource } from './notification-response';

/**
 * @summary Assembler para transformar notificaciones entre capas.
 * @remarks Traduce entre el recurso real del backend (NotificationResource,
 * con ids numéricos, read y referenceId) y la entidad de dominio
 * Notification de la pantalla (ids string, isRead y orderId).
 * @author FuelBridge Platform
 */
export class NotificationAssembler {
  toEntityFromResource(resource: NotificationResource): Notification {
    return new Notification({
      id: String(resource.id),
      userId: String(resource.userId),
      orderId: resource.referenceId !== null ? String(resource.referenceId) : null,
      type: resource.type,
      message: resource.message,
      isRead: resource.read,
      createdAt: resource.createdAt,
    });
  }

  toEntitiesFromResources(resources: NotificationResource[]): Notification[] {
    return resources.map((resource) => this.toEntityFromResource(resource));
  }
}
