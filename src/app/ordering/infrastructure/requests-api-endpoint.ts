import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { Request } from '../domain/model/request.entity';
import { Order } from '../domain/model/order.entity';
import { RequestResource } from './requests-response';
import { RequestAssembler } from './request-assembler';
import { OrderResource } from './orders-response';
import { OrderAssembler } from './order-assembler';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

const requestsUrl = `${environment.serverBasePath}${environment.orderingRequestsEndpointPath}`;

/**
 * RequestsApiEndpoint
 *
 * Llama al servicio Ordering real (fuel-requests): listar por comprador o
 * proveedor, crear, aceptar (crea el pedido y lo devuelve) y rechazar con
 * un motivo obligatorio.
 */
export class RequestsApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new RequestAssembler();
  private readonly orderAssembler = new OrderAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getByBuyerCompany(buyerCompanyId: string): Observable<Request[]> {
    return this.http.get<RequestResource[]>(`${requestsUrl}?buyerCompanyId=${buyerCompanyId}`).pipe(
      map(resources => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError('Failed to fetch requests')),
    );
  }

  getByProvider(providerId: string): Observable<Request[]> {
    return this.http.get<RequestResource[]>(`${requestsUrl}?providerId=${providerId}`).pipe(
      map(resources => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError('Failed to fetch requests')),
    );
  }

  getById(id: string): Observable<Request> {
    return this.http.get<RequestResource>(`${requestsUrl}/${id}`).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch request with id ${id}`)),
    );
  }

  create(request: Request): Observable<Request> {
    const body = this.assembler.toCreateBodyFromEntity(request);
    return this.http.post<RequestResource>(requestsUrl, body).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError('Failed to create request')),
    );
  }

  accept(id: string): Observable<Order> {
    return this.http.post<OrderResource>(`${requestsUrl}/${id}/accept`, {}).pipe(
      map(resource => this.orderAssembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to accept request with id ${id}`)),
    );
  }

  reject(id: string, reason: string): Observable<Request> {
    return this.http.post<RequestResource>(`${requestsUrl}/${id}/reject`, { reason }).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to reject request with id ${id}`)),
    );
  }
}
