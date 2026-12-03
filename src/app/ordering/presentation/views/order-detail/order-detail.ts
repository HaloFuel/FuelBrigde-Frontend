import { Component, computed, inject, Signal } from '@angular/core';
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

  orderId: string | null = null;
  order: Signal<Order | undefined> = computed(() => undefined);

  constructor() {
    // Estado actualizado (la Saga y Payment cambian la orden desde el backend).
    this.store.refresh();

    this.route.params.subscribe(params => {
      this.orderId = params['id'] ?? null;

      if (this.orderId) {
        this.order = this.store.getOrderById(this.orderId);
      }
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
