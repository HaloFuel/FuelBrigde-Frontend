import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { Request } from '../domain/model/request.entity';
import { Order } from '../domain/model/order.entity';
import { OrderingApi } from '../infrastructure/ordering-api';
import { IamStore } from '../../iam/application/iam.store';
import { Observable } from 'rxjs';
import { SessionState } from '../../iam/application/session-state';
import { businessContext, hasPermission } from '../../iam/domain/access-policy';

@Injectable({ providedIn: 'root' })
export class OrderingStore {
  private readonly iam = inject(IamStore);
  private readonly scope = new SessionState();

  private readonly requestsSignal = signal<Request[]>([]);
  private readonly ordersSignal = signal<Order[]>([]);
  private readonly loadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly requests = computed(() => this.scope.current() ? this.requestsSignal() : []);
  readonly requestCount = computed(() => this.requests().length);
  readonly orders = computed(() => this.scope.current() ? this.ordersSignal() : []);
  readonly orderCount = computed(() => this.orders().length);

/**
 * Sprint 1 - US-12
 * Counts dispatched fuel orders.
 */
readonly dispatchedOrderCount = computed(() =>
  this.orders().filter(order => order.status === 'DISPATCHED').length
);

  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  // Computed selectors by status (estados reales del backend de Ordering)
  readonly pendingRequests = computed(() =>
    this.requests().filter(r => r.status === 'PENDING')
  );
  readonly approvedRequests = computed(() =>
    this.requests().filter(r => r.status === 'APPROVED')
  );
  // Incluye todos los estados no finales del enum OrderStatus del backend.
  readonly activeOrders = computed(() =>
    this.orders().filter(o =>
      o.status === 'PENDING' || o.status === 'CONFIRMED' || o.status === 'DISPATCHED' ||
      o.status === 'PENDING_PAYMENT' || o.status === 'IN_PROGRESS')
  );
  readonly closedOrders = computed(() =>
    this.orders().filter(o => o.status === 'PAID' || o.status === 'DELIVERED' || o.status === 'CANCELLED')
  );

  constructor(private orderingApi: OrderingApi) {
    this.scope.onChange(() => {
      this.requestsSignal.set([]);
      this.ordersSignal.set([]);
      this.errorSignal.set(null);
      this.loadingSignal.set(false);
      this.refresh();
    });
    this.refresh();
  }

  /**
   * Vuelve a cargar solicitudes y pedidos de la sesión actual. Las vistas lo
   * llaman al abrirse para ver lo que hizo la contraparte y para no mostrar
   * datos de un usuario anterior tras cambiar de sesión (el store es raíz).
   */
  refresh(): void {
    this.loadRequests();
    this.loadOrders();
  }

  /**
   * Pedidos y solicitudes se cargan de la empresa de la sesión: companyId
   * si el usuario es compradora, providerId si es proveedora.
   */
  private requestsForSession(): Observable<Request[]> | null {
    const context = businessContext(this.iam.session());
    if (!context) return null;
    return context.role === 'ROLE_BUYER' ? this.orderingApi.getRequestsByBuyerCompany(context.id)
      : this.orderingApi.getRequestsByProvider(context.id);
  }

  private ordersForSession(): Observable<Order[]> | null {
    const context = businessContext(this.iam.session());
    if (!context) return null;
    return context.role === 'ROLE_BUYER' ? this.orderingApi.getOrdersByCompany(context.id)
      : this.orderingApi.getOrdersByProvider(context.id);
  }

  // SessionState captures DestroyRef during construction, so calls from actions
  // also cancel safely without requiring a new injection context.
  private loadRequests() {
    this.requestsSignal.set([]);
    const requests$ = this.requestsForSession();
    if (!requests$) {
      this.requestsSignal.set([]);
      return;
    }
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    requests$.pipe(this.scope.request).subscribe({
      next: requests => {
        this.requestsSignal.set(requests.filter((request) => this.owns(request)));
        this.loadingSignal.set(false);
        this.errorSignal.set(null);
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to load requests'));
        this.loadingSignal.set(false);
      }
    });
  }

  private loadOrders() {
    this.ordersSignal.set([]);
    const orders$ = this.ordersForSession();
    if (!orders$) {
      this.ordersSignal.set([]);
      return;
    }
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    orders$.pipe(this.scope.request).subscribe({
      next: orders => {
        this.ordersSignal.set(orders.filter((order) => this.owns(order)));
        this.loadingSignal.set(false);
        this.errorSignal.set(null);
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to load orders'));
        this.loadingSignal.set(false);
      }
    });
  }

  getRequestById(id: string): Signal<Request | undefined> {
    return computed(() => id ? this.requests().find(r => r.id === id) : undefined);
  }

  getOrderById(id: string): Signal<Order | undefined> {
    return computed(() => id ? this.orders().find(o => o.id === id) : undefined);
  }

  /**
   * Acepta una solicitud PENDING: el backend crea el pedido y marca la
   * solicitud como APPROVED. Recarga ambas listas en vez de simularlo
   * localmente.
   */
  acceptRequest(request: Request): void {
    if (!hasPermission(this.iam.session(), 'ordering.review') || !this.owns(request) || request.status !== 'PENDING' || this.loading()) return;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.orderingApi.acceptRequest(request.id).pipe(this.scope.request).subscribe({
      next: () => {
        this.loadRequests();
        this.loadOrders();
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to accept request'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Rechaza una solicitud PENDING con un motivo obligatorio. El backend no
   * borra la solicitud, solo la marca como REJECTED.
   */
  rejectRequest(id: string, reason: string): void {
    const request = this.requests().find((item) => item.id === id);
    if (!hasPermission(this.iam.session(), 'ordering.review') || !request || !this.owns(request) || request.status !== 'PENDING' || !reason.trim() || this.loading()) return;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.orderingApi.rejectRequest(id, reason).pipe(this.scope.request).subscribe({
      next: rejectedRequest => {
        this.requestsSignal.update(requests =>
          requests.map(r => r.id === rejectedRequest.id ? rejectedRequest : r)
        );
        this.loadingSignal.set(false);
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to reject request'));
        this.loadingSignal.set(false);
      }
    });
  }

  addRequest(request: Request, onSuccess?: () => void): void {
    if (!hasPermission(this.iam.session(), 'ordering.create') || !this.owns(request)) return;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.orderingApi.createRequest(request).pipe(this.scope.request).subscribe({
      next: createdRequest => {
        this.requestsSignal.update(requests => [...requests, createdRequest]);
        this.loadingSignal.set(false);
        onSuccess?.();
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to create request'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Cambia un pedido PENDING a CONFIRMED.
   */
  confirmOrder(id: string): void {
    if (!hasPermission(this.iam.session(), 'ordering.confirm') || !this.orders().some((order) => order.id === id && this.owns(order))) return;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.orderingApi.confirmOrder(id).pipe(this.scope.request).subscribe({
      next: order => {
        this.ordersSignal.update(orders => orders.map(o => o.id === order.id ? order : o));
        this.loadingSignal.set(false);
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to confirm order'));
        this.loadingSignal.set(false);
      }
    });
  }

  /**
   * Cancela un pedido. El backend no lo borra, solo lo pasa a CANCELLED.
   */
  cancelOrder(id: string): void {
    if (!hasPermission(this.iam.session(), 'ordering.cancel') || !this.orders().some((order) => order.id === id && this.owns(order))) return;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.orderingApi.cancelOrder(id).pipe(this.scope.request).subscribe({
      next: order => {
        this.ordersSignal.update(orders => orders.map(o => o.id === order.id ? order : o));
        this.loadingSignal.set(false);
      },
      error: error => {
        this.errorSignal.set(this.formatError(error, 'Failed to cancel order'));
        this.loadingSignal.set(false);
      }
    });
  }

  private owns(item: { clientId: string; providerId: string }): boolean {
    const context = businessContext(this.iam.session());
    return !!context && (context.role === 'ROLE_BUYER' ? item.clientId : item.providerId) === context.id;
  }

  private formatError(error: any, fallback: string): string {
    if (error instanceof Error) {
      return error.message.includes('Resource not found') ? `${fallback}: Not found` : error.message;
    }
    return fallback;
  }
}
