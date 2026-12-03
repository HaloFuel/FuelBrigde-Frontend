import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApi } from '../../shared/infrastructure/base-api';

import { ClientPortfolio } from '../domain/model/client-portfolio.entity';
import { SalesMetrics } from '../domain/model/sales-metrics.entity';
import { FulfillmentMetrics } from '../domain/model/fulfillment-metrics.entity';

import { AnalyticsApiEndpoint } from './analytics-api-endpoint';
import { BuyerAnalyticsResource } from './analytics-response';
import { ClientPortfolioApiEndpoint } from './client-portfolio-api-endpoint';
import { MetricsApiEndpoint } from './metrics-api-endpoint';

/**
 * @summary API gateway para el bounded context Reporting.
 * @remarks Agrega AnalyticsApiEndpoint, ClientPortfolioApiEndpoint y
 * MetricsApiEndpoint, exponiendo operaciones de reportes y análisis al
 * application layer.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class ReportingApi extends BaseApi {
  private readonly _analyticsEndpoint: AnalyticsApiEndpoint;
  private readonly _clientPortfolioEndpoint: ClientPortfolioApiEndpoint;
  private readonly _metricsEndpoint: MetricsApiEndpoint;

  constructor(http: HttpClient) {
    super();
    this._analyticsEndpoint = new AnalyticsApiEndpoint(http);
    this._clientPortfolioEndpoint = new ClientPortfolioApiEndpoint(http);
    this._metricsEndpoint = new MetricsApiEndpoint(http);
  }

  // ── Analytics ────────────────────────────────────────────────────────────
  getProviderAnalytics(providerId: string): Observable<SalesMetrics> {
    return this._analyticsEndpoint.getProviderAnalytics(providerId);
  }

  getBuyerAnalytics(companyId: string): Observable<BuyerAnalyticsResource> {
    return this._analyticsEndpoint.getBuyerAnalytics(companyId);
  }

  // ── Client Portfolio ─────────────────────────────────────────────────────
  getClientPortfolio(providerId: string): Observable<ClientPortfolio[]> {
    return this._clientPortfolioEndpoint.getClientPortfolio(providerId);
  }

  // ── Metrics ──────────────────────────────────────────────────────────────
  getFulfillmentMetrics(providerId: string): Observable<FulfillmentMetrics> {
    return this._metricsEndpoint.getFulfillmentMetrics(providerId);
  }
}
