/**
 * @summary Resource DTO para notificaciones.
 * @remarks Refleja el NotificationResource real del backend
 * (fuelbridge-notification-service): id/userId/referenceId numéricos,
 * read en vez de isRead y referenceId en vez de orderId. title existe en
 * el backend pero ninguna pantalla lo muestra, así que no se mapea.
 * @author FuelBridge Platform
 */
export interface NotificationResource {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  read: boolean;
  referenceId: number | null;
  createdAt: string;
}
