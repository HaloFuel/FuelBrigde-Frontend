import { computed, inject, Injectable, signal } from '@angular/core';
import { forkJoin, Subscription } from 'rxjs';
import { IamStore } from '../../iam/application/iam.store';
import { SessionState } from '../../iam/application/session-state';
import { companyForRole } from '../../iam/domain/access-policy';
import { OrderingApi } from '../../ordering/infrastructure/ordering-api';
import { Order } from '../../ordering/domain/model/order.entity';
import { Payment, PaymentMethod } from '../domain/model/payment.entity';
import { PaymentsApi } from '../infrastructure/payments-api';

@Injectable()
export class PaymentsStore {
  private readonly iam = inject(IamStore);
  private readonly api = inject(PaymentsApi);
  private readonly ordering = inject(OrderingApi);
  private readonly scope = new SessionState();
  private read?: Subscription;
  private readonly paymentRows = signal<Payment[]>([]);
  private readonly orderRows = signal<Order[]>([]);
  readonly payments = computed(() => this.scope.current() ? this.paymentRows() : []);
  readonly orders = computed(() => this.scope.current() ? this.orderRows() : []);
  readonly registerableOrders = computed(() => this.orders().filter(order => !['CANCELLED', 'PAID'].includes(order.status) && !this.payments().some(payment => payment.orderId === order.id)));
  readonly busy = signal(false);
  readonly error = signal('');

  constructor() { this.scope.onChange(() => this.refresh()); this.refresh(); }
  refresh(): void {
    this.read?.unsubscribe();
    this.paymentRows.set([]); this.orderRows.set([]); this.error.set(''); this.busy.set(false);
    const id = companyForRole(this.iam.session(), 'ROLE_BUYER');
    if (!id) { this.error.set('access.invalid-company'); return; }
    this.busy.set(true);
    this.read = forkJoin({ payments: this.api.getByCompany(id), orders: this.ordering.getOrdersByCompany(id) }).pipe(this.scope.request).subscribe({
      next: ({ payments, orders }) => {
        if (payments.some(p => p.companyId !== id) || orders.some(o => o.clientId !== id)) this.error.set('access.denied');
        else { this.paymentRows.set(payments); this.orderRows.set(orders); }
        this.busy.set(false);
      }, error: (error: Error) => { this.error.set(error.message); this.busy.set(false); },
    });
  }
  register(orderId: string, method: PaymentMethod): void {
    const id = companyForRole(this.iam.session(), 'ROLE_BUYER');
    const order = this.orders().find(o => o.id === orderId && o.clientId === id);
    if (!id || !order || this.busy() || ['CANCELLED', 'PAID'].includes(order.status) || this.payments().some(p => p.orderId === orderId)) return;
    if (!['BANK_TRANSFER', 'CREDIT_CARD', 'DEBIT_CARD', 'CASH'].includes(method) || !Number.isFinite(order.totalAmount) || order.totalAmount <= 0) return;
    this.busy.set(true); this.error.set('');
    this.api.create(orderId, id, order.totalAmount, method).pipe(this.scope.request).subscribe({
      next: () => this.refresh(), error: (error: Error) => { this.error.set(error.message); this.busy.set(false); },
    });
  }
  canComplete(payment: Payment): boolean {
    const id = companyForRole(this.iam.session(), 'ROLE_BUYER');
    return !!id && payment.companyId === id && payment.status === 'PENDING' && this.orders().some(o => o.id === payment.orderId && o.clientId === id && o.status === 'PENDING_PAYMENT');
  }
  complete(id: string, reference: string): void {
    const payment = this.payments().find(p => p.id === id);
    if (!payment || !this.canComplete(payment) || !reference.trim() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.api.complete(id, reference.trim()).pipe(this.scope.request).subscribe({
      next: () => this.refresh(), error: (error: Error) => { this.error.set(error.message); this.busy.set(false); },
    });
  }
}
