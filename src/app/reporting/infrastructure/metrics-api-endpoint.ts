import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { FulfillmentMetrics } from '../domain/model/fulfillment-metrics.entity';
import { MetricsAssembler } from './metrics-assembler';
import { DeliveryResource } from './metrics-response';

const deliveriesUrl = `${environment.serverBasePath}${environment.fulfillmentDeliveriesEndpointPath}`;

/**
 * @summary Endpoint API para métricas de cumplimiento logístico.
 * @remarks No extiende BaseApiEndpoint: el backend no tiene un recurso de
 * métricas propio, se calculan desde GET /deliveries/provider/{providerId}.
 * @author FuelBridge Platform
 */
export class MetricsApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new MetricsAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getFulfillmentMetrics(providerId: string): Observable<FulfillmentMetrics> {
    return this.http.get<DeliveryResource[]>(`${deliveriesUrl}/provider/${providerId}`).pipe(
      map((deliveries) => {
        if (deliveries.some(delivery => String(delivery.providerId) !== providerId)) throw new Error('Access denied');
        return this.assembler.toFulfillmentMetrics(providerId, deliveries);
      }),
      catchError(this.handleError(`Failed to fetch fulfillment metrics for provider ${providerId}`)),
    );
  }
}
