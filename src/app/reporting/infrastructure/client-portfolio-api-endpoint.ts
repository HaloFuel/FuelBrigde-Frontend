import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { ClientPortfolio } from '../domain/model/client-portfolio.entity';
import { BuyerCompanyResource, FuelOrderResource } from './client-portfolio-response';
import { ClientPortfolioAssembler } from './client-portfolio-assembler';

const ordersUrl = `${environment.serverBasePath}${environment.orderingOrdersEndpointPath}`;
const buyerCompaniesUrl = `${environment.serverBasePath}${environment.iamBuyerCompaniesEndpointPath}`;

/**
 * @summary Endpoint API para el portafolio de clientes de un proveedor.
 * @remarks El backend no tiene un endpoint de cartera de clientes: se arma
 * agrupando GET /fuel-orders/provider/{providerId} por companyId y
 * consultando GET /buyer-companies/{companyId} por cada empresa distinta.
 * @author FuelBridge Platform
 */
export class ClientPortfolioApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new ClientPortfolioAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getClientPortfolio(providerId: string): Observable<ClientPortfolio[]> {
    return this.http.get<FuelOrderResource[]>(`${ordersUrl}/provider/${providerId}`).pipe(
      switchMap((orders) => {
        if (orders.some(order => String(order.providerId) !== providerId)) return throwError(() => new Error('Access denied'));
        if (orders.length === 0) return of([]);

        const companyIds = Array.from(new Set(orders.map((o) => o.companyId)));
        return forkJoin(
          companyIds.map((companyId) =>
            this.http.get<BuyerCompanyResource>(`${buyerCompaniesUrl}/${companyId}`).pipe(
              catchError(() => of(null)),
            ),
          ),
        ).pipe(
          map((companies) => {
            const companiesById = new Map<number, BuyerCompanyResource>();
            companies.forEach((company) => {
              if (company) companiesById.set(company.id, company);
            });
            return this.assembler.buildPortfolio(orders, companiesById);
          }),
        );
      }),
      catchError(this.handleError(`Failed to fetch client portfolio for provider ${providerId}`)),
    );
  }
}
