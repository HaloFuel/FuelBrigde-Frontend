import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { BaseApi } from '../../shared/infrastructure/base-api';
import { Notification } from '../domain/model/notification.entity';
import { NotificationApiEndpoint } from './notification-api-endpoint';

/**
 * @summary API gateway para el bounded context Notification.
 * @remarks Agrega NotificationApiEndpoint, exponiendo operaciones de
 * notificaciones al application layer.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class NotificationApi extends BaseApi {
  private readonly _notificationEndpoint: NotificationApiEndpoint;

  constructor(http: HttpClient) {
    super();
    this._notificationEndpoint = new NotificationApiEndpoint(http);
  }

  getNotificationsByUser(userId: string): Observable<Notification[]> {
    return this._notificationEndpoint.getByUser(userId);
  }

  getUnreadNotificationsByUser(userId: string): Observable<Notification[]> {
    return this._notificationEndpoint.getUnreadByUser(userId);
  }

  getNotificationById(notificationId: string): Observable<Notification> {
    return this._notificationEndpoint.getById(notificationId);
  }

  markAsRead(notificationId: string): Observable<Notification> {
    return this._notificationEndpoint.markAsRead(notificationId);
  }

  /**
   * El backend no tiene una acción "marcar todas como leídas": se llama
   * mark-as-read por cada notificación no leída, una por una.
   */
  markAllAsReadForUser(userId: string): Observable<Notification[]> {
    return this._notificationEndpoint.getUnreadByUser(userId).pipe(
      switchMap((unread) => {
        if (unread.length === 0) {
          return of([] as Notification[]);
        }
        const updates = unread.map((n) => this._notificationEndpoint.markAsRead(n.id));
        return forkJoin(updates);
      }),
    );
  }
}
