import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OrderResource } from './orders-response';
import { OrderAssembler } from './order-assembler';
import { Order } from '../domain/model/order.entity';

const ordersUrl = `${environment.serverBasePath}${environment.orderingOrdersEndpointPath}`;

/**
 * OrdersApiEndpoint
 *
 * Llama al servicio Ordering real (fuel-orders). No extiende BaseApiEndpoint:
 * el backend no expone un CRUD genérico sobre pedidos, solo lectura filtrada
 * por empresa compradora o proveedora, y las acciones confirm/cancel.
 * El despacho de un pedido no se hace desde Ordering (ver Fulfillment, fase 4).
 */
export class OrdersApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new OrderAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getByCompany(companyId: string): Observable<Order[]> {
    return this.http.get<OrderResource[]>(`${ordersUrl}/company/${companyId}`).pipe(
      map(resources => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError('Failed to fetch orders')),
    );
  }

  getByProvider(providerId: string): Observable<Order[]> {
    return this.http.get<OrderResource[]>(`${ordersUrl}/provider/${providerId}`).pipe(
      map(resources => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError('Failed to fetch orders')),
    );
  }

  getById(id: string): Observable<Order> {
    return this.http.get<OrderResource>(`${ordersUrl}/${id}`).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch order with id ${id}`)),
    );
  }

  confirm(id: string): Observable<Order> {
    return this.http.post<OrderResource>(`${ordersUrl}/${id}/confirm`, {}).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to confirm order with id ${id}`)),
    );
  }

  cancel(id: string): Observable<Order> {
    return this.http.post<OrderResource>(`${ordersUrl}/${id}/cancel`, {}).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to cancel order with id ${id}`)),
    );
  }
}
