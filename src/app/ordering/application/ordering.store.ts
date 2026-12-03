import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { Request } from '../domain/model/request.entity';
import { Order } from '../domain/model/order.entity';
import { OrderingApi } from '../infrastructure/ordering-api';
import { IamStore } from '../../iam/application/iam.store';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OrderingStore {
  private readonly iam = inject(IamStore);

  private readonly requestsSignal = signal<Request[]>([]);
  private readonly ordersSignal = signal<Order[]>([]);
  private readonly loadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly requests = this.requestsSignal.asReadonly();
  readonly requestCount = computed(() => this.requests().length);
  readonly orders = this.ordersSignal.asReadonly();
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
    const companyId = this.iam.companyId();
    const providerId = this.iam.providerId();
    if (companyId) return this.orderingApi.getRequestsByBuyerCompany(companyId);
    if (providerId) return this.orderingApi.getRequestsByProvider(providerId);
    return null;
  }

  private ordersForSession(): Observable<Order[]> | null {
    const companyId = this.iam.companyId();
    const providerId = this.iam.providerId();
    if (companyId) return this.orderingApi.getOrdersByCompany(companyId);
    if (providerId) return this.orderingApi.getOrdersByProvider(providerId);
    return null;
  }

  // Sin takeUntilDestroyed: se llama también fuera del constructor (p. ej. tras
  // aceptar una solicitud), donde no hay contexto de inyección y lanzaba NG0203.
  // Las peticiones HTTP completan solas y el store vive toda la app.
  private loadRequests() {
    const requests$ = this.requestsForSession();
    if (!requests$) {
      this.requestsSignal.set([]);
      return;
    }
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    requests$.subscribe({
      next: requests => {
        this.requestsSignal.set(requests);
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
    const orders$ = this.ordersForSession();
    if (!orders$) {
      this.ordersSignal.set([]);
      return;
    }
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    orders$.subscribe({
      next: orders => {
        this.ordersSignal.set(orders);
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
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.orderingApi.acceptRequest(request.id).subscribe({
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
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.orderingApi.rejectRequest(id, reason).subscribe({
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
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.orderingApi.createRequest(request).subscribe({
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
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.orderingApi.confirmOrder(id).subscribe({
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
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.orderingApi.cancelOrder(id).subscribe({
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

  private formatError(error: any, fallback: string): string {
    if (error instanceof Error) {
      return error.message.includes('Resource not found') ? `${fallback}: Not found` : error.message;
    }
    return fallback;
  }
}
