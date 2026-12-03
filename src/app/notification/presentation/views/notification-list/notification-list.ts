import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatBadgeModule } from '@angular/material/badge';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NotificationStore } from '../../../application/notification.store';
import { Notification } from '../../../domain/model/notification.entity';
import { IamStore } from '../../../../iam/application/iam.store';

/**
 * NotificationList - Notification List View (US-26 / US-27)
 *
 * Displays all notifications for the current user, supporting
 * filtering by unread status and individual or bulk read/unread actions.
 * Notifications are categorized by type: order, payment or delivery events.
 */

@Component({
  selector: 'app-notification-list',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatBadgeModule,
    MatCardModule,
    MatDividerModule,
    RouterModule,
    TranslatePipe,
  ],
  templateUrl: './notification-list.html',
  styleUrl: './notification-list.css',
})
export class NotificationList implements OnInit {
  protected readonly store = inject(NotificationStore);
  private readonly iam = inject(IamStore);

  protected readonly filterMode = signal<'all' | 'unread'>('all');
  protected readonly visibleNotifications = computed(() =>
    this.filterMode() === 'unread'
      ? this.store.unreadNotifications()
      : this.store.notificationList(),
  );

  private get userId(): string {
    return this.iam.session()?.id ?? '';
  }

  ngOnInit(): void {
    this.store.loadNotificationsByUser(this.userId);
  }

  protected onShowAll(): void {
    this.filterMode.set('all');
  }

  protected onShowUnread(): void {
    this.filterMode.set('unread');
  }

  protected onRefresh(): void {
    this.store.loadNotificationsByUser(this.userId);
  }

  /**
   * El backend no admite marcar como no leída: solo se puede marcar como
   * leída una notificación pendiente.
   */
  protected onMarkAsRead(notification: Notification): void {
    if (!notification.isRead) {
      this.store.markAsRead(notification.id);
    }
  }

  protected onMarkAllAsRead(): void {
    this.store.markAllAsRead(this.userId);
  }

  /**
   * Determina el ícono Material a mostrar según el tipo de notificación.
   * @remarks Usa los métodos de dominio de la entidad para clasificar.
   */
  protected getIconFor(notification: Notification): string {
    if (notification.isOrderEvent()) return 'receipt_long';
    if (notification.isPaymentEvent()) return 'payments';
    if (notification.isDeliveryEvent()) return 'local_shipping';
    return 'notifications';
  }

  protected getTypeClass(type: string): string {
    return type.toLowerCase().replace(/_/g, '-');
  }

  protected getCategoryClass(notification: Notification): string {
    if (notification.isOrderEvent()) return 'category-order';
    if (notification.isPaymentEvent()) return 'category-payment';
    if (notification.isDeliveryEvent()) return 'category-delivery';
    return 'category-default';
  }

  /**
   * Devuelve un texto relativo "hace X" para la fecha de creación.
   */
  protected timeAgo(createdAt: string): string {
    const created = new Date(createdAt).getTime();
    const now = Date.now();
    const diffMs = Math.max(0, now - created);
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'hace unos segundos';
    if (diffMin < 60) return `hace ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `hace ${diffH} h`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 30) return `hace ${diffD} d`;
    const diffMo = Math.floor(diffD / 30);
    return `hace ${diffMo} mes${diffMo > 1 ? 'es' : ''}`;
  }

  protected trackById(_index: number, notification: Notification): string {
    return notification.id;
  }
}

