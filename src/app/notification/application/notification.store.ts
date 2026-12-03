import { IamStore } from '../../iam/application/iam.store';
import { SessionState } from '../../iam/application/session-state';
import { BUSINESS_ROLES, validCompanyId } from '../../iam/domain/access-policy';
import { Injectable, signal, computed, inject } from '@angular/core';
import { retry } from 'rxjs';
import { NotificationApi } from '../infrastructure/notification-api';
import { Notification } from '../domain/model/notification.entity';

/**
 * @summary Store de estado para el BC Notification.
 * @remarks El backend solo permite listar por usuario y marcar como leída;
 * no admite crear, eliminar ni marcar como no leída desde la pantalla.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class NotificationStore {
  private readonly iam = inject(IamStore);
  private readonly scope = new SessionState();
  constructor() {
    this.scope.onChange(() => {
      this._notificationList.set([]); this._selectedNotification.set(null);
      this._isLoading.set(false); this._error.set(''); this._successMsg.set('');
    });
  }
  private readonly api = inject(NotificationApi);

  private readonly _notificationList = signal<Notification[]>([]);
  private readonly _selectedNotification = signal<Notification | null>(null);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string>('');
  private readonly _successMsg = signal<string>('');

  public readonly notificationList = computed(() => this.scope.current() ? this._notificationList() : []);
  public readonly selectedNotification = computed(() => this.scope.current() ? this._selectedNotification() : null);
  public readonly isLoading = this._isLoading.asReadonly();
  public readonly error = this._error.asReadonly();
  public readonly successMsg = this._successMsg.asReadonly();

  public readonly unreadNotifications = computed(() =>
    this.notificationList().filter((n) => !n.isRead),
  );
  public readonly readNotifications = computed(() =>
    this.notificationList().filter((n) => n.isRead),
  );
  public readonly unreadCount = computed(() => this.unreadNotifications().length);

  /**
   * Sprint 1 - US-29 / US-30
   * Counts unread fuel order notifications.
   */
  public readonly unreadOrderCount = computed(() =>
    this.unreadNotifications().filter(
      notification => notification.isOrderEvent()
    ).length
  );

  public readonly orderNotifications = computed(() =>
    this.notificationList().filter((n) => n.isOrderEvent()),
  );
  public readonly paymentNotifications = computed(() =>
    this.notificationList().filter((n) => n.isPaymentEvent()),
  );
  public readonly deliveryNotifications = computed(() =>
    this.notificationList().filter((n) => n.isDeliveryEvent()),
  );

  loadNotificationsByUser(userId: string): void {
    if (!validCompanyId(userId) || userId !== this.iam.session()?.id || !BUSINESS_ROLES.some(role => this.iam.session()?.hasRole(role))) return;
    this._notificationList.set([]);
    this._isLoading.set(true);
    this._error.set('');
    this.api.getNotificationsByUser(userId).pipe(this.scope.request, retry(2)).subscribe({
      next: (notifications) => {
        if (notifications.some(notification => notification.userId !== userId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
        this._notificationList.set(notifications);
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(err.message || 'Failed to load notifications');
        this._isLoading.set(false);
      },
    });
  }

  loadUnreadNotificationsByUser(userId: string): void {
    if (!validCompanyId(userId) || userId !== this.iam.session()?.id || !BUSINESS_ROLES.some(role => this.iam.session()?.hasRole(role))) return;
    this._notificationList.set([]);
    this._isLoading.set(true);
    this._error.set('');
    this.api.getUnreadNotificationsByUser(userId).pipe(this.scope.request, retry(2)).subscribe({
      next: (notifications) => {
        if (notifications.some(notification => notification.userId !== userId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
        this._notificationList.set(notifications);
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(err.message || 'Failed to load unread notifications');
        this._isLoading.set(false);
      },
    });
  }

  loadNotificationById(notificationId: string): void {
    if (!validCompanyId(this.iam.session()?.id)) return;
    this._isLoading.set(true);
    this._error.set('');
    this.api.getNotificationById(notificationId).pipe(this.scope.request, retry(2)).subscribe({
      next: (notification) => {
        if (notification.userId !== this.iam.session()?.id) { this._error.set('access.denied'); this._isLoading.set(false); return; }
        this._selectedNotification.set(notification);
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(err.message || 'Failed to load notification');
        this._isLoading.set(false);
      },
    });
  }

  markAsRead(notificationId: string): void {
    if (!this.notificationList().some(notification => notification.id === notificationId && notification.userId === this.iam.session()?.id)) return;
    this._isLoading.set(true);
    this._error.set('');
    this.api.markAsRead(notificationId).pipe(this.scope.request, retry(2)).subscribe({
      next: (updated) => {
        this._notificationList.update((list) =>
          list.map((n) => (n.id === notificationId ? updated : n)),
        );
        this._selectedNotification.set(updated);
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(err.message || 'Failed to mark notification as read');
        this._isLoading.set(false);
      },
    });
  }

  markAllAsRead(userId: string): void {
    if (!validCompanyId(userId) || userId !== this.iam.session()?.id || !BUSINESS_ROLES.some(role => this.iam.session()?.hasRole(role))) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');
    this.api.markAllAsReadForUser(userId).pipe(this.scope.request, retry(2)).subscribe({
      next: () => {
        this._notificationList.update((list) =>
          list.map((n) => { n.markAsRead(); return n; }),
        );
        this._successMsg.set('All notifications marked as read');
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(err.message || 'Failed to mark all notifications as read');
        this._isLoading.set(false);
      },
    });
  }

  clearMessages(): void {
    this._error.set('');
    this._successMsg.set('');
  }
}
