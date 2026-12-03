import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { Notification } from '../domain/model/notification.entity';
import { NotificationResource } from './notification-response';
import { NotificationAssembler } from './notification-assembler';

const notificationsUrl = `${environment.serverBasePath}${environment.notificationEndpointPath}`;

/**
 * @summary Endpoint API para notificaciones (notifications).
 * @remarks No extiende BaseApiEndpoint: el backend solo soporta listar por
 * usuario (y su variante "no leídas") y marcar como leída con una acción
 * propia (POST .../mark-as-read); no admite eliminar, marcar como no leída,
 * ni consultar por pedido. Las notificaciones las crea el backend solo
 * cuando un pedido cambia de estado.
 * @author FuelBridge Platform
 */
export class NotificationApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new NotificationAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getByUser(userId: string): Observable<Notification[]> {
    return this.http.get<NotificationResource[]>(`${notificationsUrl}/user/${userId}`).pipe(
      map((resources) => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError(`Failed to fetch notifications for user ${userId}`)),
    );
  }

  getUnreadByUser(userId: string): Observable<Notification[]> {
    return this.http.get<NotificationResource[]>(`${notificationsUrl}/user/${userId}/unread`).pipe(
      map((resources) => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError(`Failed to fetch unread notifications for user ${userId}`)),
    );
  }

  getById(notificationId: string): Observable<Notification> {
    return this.http.get<NotificationResource>(`${notificationsUrl}/${notificationId}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch notification with id ${notificationId}`)),
    );
  }

  markAsRead(notificationId: string): Observable<Notification> {
    return this.http.post<NotificationResource>(`${notificationsUrl}/${notificationId}/mark-as-read`, {}).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to mark notification ${notificationId} as read`)),
    );
  }
}
