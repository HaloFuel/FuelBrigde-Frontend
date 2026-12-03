import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { SalesMetrics } from '../domain/model/sales-metrics.entity';
import { BuyerAnalyticsResource, ProviderAnalyticsResource } from './analytics-response';
import { AnalyticsAssembler } from './analytics-assembler';

const analyticsUrl = `${environment.serverBasePath}${environment.reportingAnalyticsEndpointPath}`;

/**
 * @summary Endpoint API para analítica de ventas (analytics).
 * @remarks No extiende BaseApiEndpoint: el backend solo expone un recurso
 * calculado por proveedor (GET /analytics/providers/{providerId}), sin CRUD.
 * @author FuelBridge Platform
 */
export class AnalyticsApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new AnalyticsAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getProviderAnalytics(providerId: string): Observable<SalesMetrics> {
    return this.http.get<ProviderAnalyticsResource>(`${analyticsUrl}/providers/${providerId}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch analytics for provider ${providerId}`)),
    );
  }

  getBuyerAnalytics(companyId: string): Observable<BuyerAnalyticsResource> {
    return this.http.get<BuyerAnalyticsResource>(`${analyticsUrl}/buyers/${companyId}`).pipe(
      catchError(this.handleError(`Failed to fetch analytics for company ${companyId}`)),
    );
  }
}
