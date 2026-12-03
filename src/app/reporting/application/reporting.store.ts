import { IamStore } from '../../iam/application/iam.store';
import { SessionState } from '../../iam/application/session-state';
import { companyForRole } from '../../iam/domain/access-policy';
import { Injectable, signal, computed, inject } from '@angular/core';
import { retry } from 'rxjs';
import { ReportingApi } from '../infrastructure/reporting-api';
import { ClientPortfolio } from '../domain/model/client-portfolio.entity';
import { FulfillmentMetrics } from '../domain/model/fulfillment-metrics.entity';
import { SalesMetrics } from '../domain/model/sales-metrics.entity';
import { SectorDistribution } from '../domain/model/sector-distribution.entity';

/**
 * @summary Store de estado para el BC Reporting.
 * @remarks totalRevenue y revenueGrowthRate vienen de la analítica real del
 * proveedor (GET /analytics/providers/{id}). totalClients, totalActiveOrders
 * y sectorDistribution se calculan desde la cartera de clientes real
 * (_allClients), construida agrupando pedidos reales por empresa.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class ReportingStore {
  private readonly iam = inject(IamStore);
  private readonly scope = new SessionState();
  // ── State ────────────────────────────────────────────────────────────────
  private readonly _allClients = signal<ClientPortfolio[]>([]);       // todos, sin filtro
  private readonly _clientList = signal<ClientPortfolio[]>([]);       // con filtro aplicado
  private readonly _fulfillmentMetrics = signal<FulfillmentMetrics | null>(null);
  private readonly _providerAnalytics = signal<SalesMetrics | null>(null);
  private readonly _currentProviderId = signal<string>('');
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string>('');
  private readonly _successMsg = signal<string>('');

  // ── Public Readonly Signals ──────────────────────────────────────────────
  private readonly scopedClients = computed(() => this.scope.current() ? this._allClients() : []);
  public readonly clientList = computed(() => this.scope.current() ? this._clientList() : []);
  public readonly fulfillmentMetrics = computed(() => this.scope.current() ? this._fulfillmentMetrics() : null);
  public readonly providerAnalytics = computed(() => this.scope.current() ? this._providerAnalytics() : null);
  public readonly isLoading = this._isLoading.asReadonly();
  public readonly error = this._error.asReadonly();
  public readonly successMsg = this._successMsg.asReadonly();

  // ── Computed ──────────────────────────────────────────────────────────────

  /** Ingresos reales del proveedor (pagos COMPLETED), desde /analytics */
  public readonly totalRevenue = computed(() => this.providerAnalytics()?.totalRevenue ?? 0);

  /** Número real de clientes de la cartera */
  public readonly totalClients = computed(() => this.scopedClients().length);

  /** Suma de órdenes activas de todos los clientes de la cartera */
  public readonly totalActiveOrders = computed(() =>
    this.scopedClients().reduce((sum, c) => sum + (c.activeOrders ?? 0), 0)
  );

  /** % de crecimiento entre los dos últimos meses de monthlyRevenue */
  public readonly revenueGrowthRate = computed(() => {
    const months = this.providerAnalytics()?.monthlyRevenue ?? [];
    if (months.length < 2) return 0;
    const sorted = [...months].sort((a, b) => a.monthIndex - b.monthIndex);
    const previous = sorted[sorted.length - 2].amount;
    const latest = sorted[sorted.length - 1].amount;
    if (previous === 0) return 0;
    return Math.round(((latest - previous) / previous) * 1000) / 10;
  });

  public readonly avgFulfillmentRate = computed(() =>
    this.fulfillmentMetrics()?.avgFulfillmentRate ?? 0
  );

  /**
   * Distribución por sector calculada desde los clientes reales.
   * Usa totalCost para el porcentaje de revenue por sector.
   */
  public readonly sectorDistribution = computed((): SectorDistribution[] => {
    const clients = this.scopedClients();
    if (clients.length === 0) return [];

    const providerId = this._currentProviderId();
    const totalCost = clients.reduce((sum, c) => sum + (c.totalCost ?? 0), 0);
    const grouped = new Map<string, { volume: number; cost: number }>();

    clients.forEach((c) => {
      const existing = grouped.get(c.sector) ?? { volume: 0, cost: 0 };
      grouped.set(c.sector, {
        volume: existing.volume + c.totalVolume,
        cost: existing.cost + (c.totalCost ?? 0),
      });
    });

    return Array.from(grouped.entries())
      .sort((a, b) => b[1].cost - a[1].cost)
      .map(([sector, data], index) => new SectorDistribution({
        id: `computed-${index}`,
        providerId,
        sector,
        volumePercentage: totalCost > 0 ? Math.round((data.cost / totalCost) * 100) : 0,
        totalVolume: data.volume,
        period: 'LIVE',
        createdAt: new Date().toISOString(),
      }));
  });

  public readonly activeClients = computed(() =>
    this.scopedClients().filter((c) => c.status === 'ACTIVE')
  );

  constructor(private api: ReportingApi) {
    this.scope.onChange(() => {
      this._allClients.set([]); this._clientList.set([]); this._fulfillmentMetrics.set(null);
      this._providerAnalytics.set(null); this._currentProviderId.set('');
      this._isLoading.set(false); this._error.set(''); this._successMsg.set('');
    });
  }

  // ── Client Portfolio Operations ──────────────────────────────────────────

  /**
   * Carga la cartera de clientes real (pedidos del proveedor agrupados por
   * empresa). Guarda en _allClients (para KPIs) y en _clientList (tabla).
   */
  loadClientPortfolio(providerId: string): void {
    if (!companyForRole(this.iam.session(), 'ROLE_PROVIDER') || providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._currentProviderId.set(providerId);

    this.api
      .getClientPortfolio(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (clients) => {
          if (clients.some(client => client.providerId !== providerId)) { this._allClients.set([]); this._clientList.set([]); this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._allClients.set(clients);
          this._clientList.set(clients);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load client portfolio');
          this._isLoading.set(false);
        },
      });
  }

  /**
   * Filtra la tabla client-side desde _allClients.
   * No hace llamada HTTP — instantáneo y sin errores de routing.
   */
  filterBySector(sector: string): void {
    const all = this.scopedClients();
    if (sector === 'all') {
      this._clientList.set(all);
    } else {
      this._clientList.set(all.filter((c) => c.sector === sector));
    }
  }

  // ── Analytics Operations ─────────────────────────────────────────────────

  loadProviderAnalytics(providerId: string): void {
    if (!companyForRole(this.iam.session(), 'ROLE_PROVIDER') || providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getProviderAnalytics(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (analytics) => {
          if (analytics.providerId !== providerId) { this._providerAnalytics.set(null); this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._providerAnalytics.set(analytics);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load provider analytics');
          this._isLoading.set(false);
        },
      });
  }

  // ── Fulfillment Metrics Operations ───────────────────────────────────────

  loadFulfillmentMetrics(providerId: string): void {
    if (!companyForRole(this.iam.session(), 'ROLE_PROVIDER') || providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getFulfillmentMetrics(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (metrics) => {
          if (metrics.providerId !== providerId) { this._fulfillmentMetrics.set(null); this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._fulfillmentMetrics.set(metrics);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load fulfillment metrics');
          this._isLoading.set(false);
        },
      });
  }

  // ── Utility ──────────────────────────────────────────────────────────────
  clearMessages(): void {
    this._error.set('');
    this._successMsg.set('');
  }
}
