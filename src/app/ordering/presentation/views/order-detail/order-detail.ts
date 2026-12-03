import { SessionState } from '../../../../iam/application/session-state';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { IamStore } from '../../../../iam/application/iam.store';
import { hasPermission } from '../../../../iam/domain/access-policy';
import { FulfillmentApi } from '../../../../fulfillment/infrastructure/fulfillment-api';
import { Delivery } from '../../../../fulfillment/domain/model/delivery.entity';
import { ActivatedRoute, Router } from '@angular/router';
import { OrderingStore } from '../../../application/ordering.store';
import { Order } from '../../../domain/model/order.entity';
import { TranslatePipe } from '@ngx-translate/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatChip, MatChipSet } from '@angular/material/chips';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatError } from '@angular/material/input';
import { MatTooltip } from '@angular/material/tooltip';
import { DatePipe, DecimalPipe } from '@angular/common';

/**
 * OrderDetail - Order Detail View (US-06)
 *
 * Displays the complete information of a fuel order identified by route param.
 * Allows the provider to dispatch, confirm delivery and close an order
 * by updating its status through the OrderingStore.
 */
@Component({
  selector: 'app-order-detail',
  imports: [
    DatePipe,
    DecimalPipe,
    TranslatePipe,
    MatButton,
    MatIconButton,
    MatIcon,
    MatCard,
    MatCardContent,
    MatChip,
    MatChipSet,
    MatProgressSpinner,
    MatError,
    MatTooltip,
  ],
  templateUrl: './order-detail.html',
  styleUrl: './order-detail.css',
})
export class OrderDetail {
  readonly store = inject(OrderingStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private readonly iam = inject(IamStore);
  private readonly fulfillment = inject(FulfillmentApi);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });

  private readonly scope = new SessionState();
  readonly receiptBusy = signal(false);
  readonly receiptError = signal('');
  readonly canReceive = computed(() => {
    const order = this.order();
    const delivery = this.delivery();
    return hasPermission(this.iam.session(), 'ordering.receive') && order?.status === 'DISPATCHED' &&
      delivery?.status === 'DISPATCHED' && delivery.orderId === order.id && delivery.providerId === order.providerId;
  });

  receive(): void {
    const delivery = this.delivery();
    if (!delivery || !this.canReceive() || this.receiptBusy()) return;
    this.receiptBusy.set(true); this.receiptError.set('');
    this.fulfillment.completeDelivery(delivery.id).pipe(this.scope.request).subscribe({
      next: () => { this.receiptBusy.set(false); this.store.refresh(); },
      error: (error: Error) => { this.receiptBusy.set(false); this.receiptError.set(error.message); },
    });
  }

  readonly orderId = computed(() => this.params().get('id'));
  readonly order = computed(() => this.store.orders().find(order => order.id === this.orderId()));
  readonly delivery = signal<Delivery | null>(null);
  readonly trackingLoading = signal(false);
  readonly trackingUnavailable = signal(false);

  constructor() {
    // Estado actualizado (la Saga y Payment cambian la orden desde el backend).
    this.store.refresh();

    effect((onCleanup) => {
      const session = this.iam.session();
      const order = this.order();
      untracked(() => {
        this.delivery.set(null);
        this.trackingLoading.set(!!order);
        this.trackingUnavailable.set(false);
      });
      if (!order || !hasPermission(session, 'ordering.read')) return;
      const subscription = this.fulfillment.getDeliveryByOrder(order.id).subscribe({
        next: (delivery) => {
          if (this.iam.session() !== session) return;
          this.trackingLoading.set(false);
          if (delivery.orderId === order.id && delivery.providerId === order.providerId) this.delivery.set(delivery);
          else this.trackingUnavailable.set(true);
        },
        error: () => {
          if (this.iam.session() === session) { this.trackingLoading.set(false); this.trackingUnavailable.set(true); }
        },
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  back() {
    this.router.navigate(['/ordering/order-list']).then();
  }

  /**
   * Confirma un pedido PENDING (POST /fuel-orders/{id}/confirm). El despacho
   * ya no se hace desde Ordering: se hace creando una entrega en Fulfillment.
   */
  confirmOrder(order: Order) {
    if (order.status !== 'PENDING' || this.store.loading()) {
      return;
    }
    this.store.confirmOrder(order.id);
  }

  /**
   * Cancela un pedido (POST /fuel-orders/{id}/cancel).
   */
  cancelOrder(order: Order) {
    if (this.store.loading()) {
      return;
    }
    if (!window.confirm('¿Cancelar esta orden? Esta acción no se puede deshacer.')) {
      return;
    }
    this.store.cancelOrder(order.id);
  }

  /**
   * Returns the CSS class associated with the order status.
   */
  statusClass(status: string): string {
    return status.toLowerCase();
  }
}
