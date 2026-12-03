import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { CreateDeliveryPayload, Delivery } from '../domain/model/delivery.entity';
import { DeliveryResource, FailDeliveryBody } from './delivery-response';
import { DeliveryAssembler } from './delivery-assembler';

const deliveriesUrl = `${environment.serverBasePath}${environment.fulfillmentDeliveriesEndpointPath}`;

/**
 * @summary Endpoint API para programación y despacho de entregas (deliveries).
 * @remarks No extiende BaseApiEndpoint: el listado por proveedor usa
 * providerId como parámetro de ruta (no query), y dispatch/complete/fail
 * son acciones propias (POST), no un PATCH genérico. Programar una entrega
 * (create) ejecuta la Saga completa del backend (valida conductor y
 * vehículo, reserva stock, despacha el pedido); una falla responde 404 o
 * 409 con el motivo en el cuerpo del error.
 * @author FuelBridge Platform
 */
export class DeliveryApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new DeliveryAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getDeliveriesByProvider(providerId: string): Observable<Delivery[]> {
    return this.http.get<DeliveryResource[]>(`${deliveriesUrl}/provider/${Number(providerId)}`).pipe(
      map((resources) => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError(`Failed to fetch deliveries for provider ${providerId}`)),
    );
  }

  getById(deliveryId: string): Observable<Delivery> {
    return this.http.get<DeliveryResource>(`${deliveriesUrl}/${deliveryId}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch delivery with id ${deliveryId}`)),
    );
  }

  getByOrder(orderId: string): Observable<Delivery> {
    return this.http.get<DeliveryResource>(`${deliveriesUrl}/order/${Number(orderId)}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch delivery for order ${orderId}`)),
    );
  }

  createDelivery(payload: CreateDeliveryPayload): Observable<Delivery> {
    const body = this.assembler.toCreateBodyFromPayload(payload);
    return this.http.post<DeliveryResource>(deliveriesUrl, body).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError('Failed to schedule delivery')),
    );
  }

  dispatchDelivery(deliveryId: string): Observable<Delivery> {
    return this.http.post<DeliveryResource>(`${deliveriesUrl}/${deliveryId}/dispatch`, {}).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to dispatch delivery ${deliveryId}`)),
    );
  }

  completeDelivery(deliveryId: string): Observable<Delivery> {
    return this.http.post<DeliveryResource>(`${deliveriesUrl}/${deliveryId}/complete`, {}).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to complete delivery ${deliveryId}`)),
    );
  }

  failDelivery(deliveryId: string, reason: string): Observable<Delivery> {
    const body: FailDeliveryBody = { reason };
    return this.http.post<DeliveryResource>(`${deliveriesUrl}/${deliveryId}/fail`, body).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to register failure for delivery ${deliveryId}`)),
    );
  }
}
