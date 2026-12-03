import { Injectable, signal, computed } from '@angular/core';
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
  public readonly clientList = this._clientList.asReadonly();
  public readonly fulfillmentMetrics = this._fulfillmentMetrics.asReadonly();
  public readonly providerAnalytics = this._providerAnalytics.asReadonly();
  public readonly isLoading = this._isLoading.asReadonly();
  public readonly error = this._error.asReadonly();
  public readonly successMsg = this._successMsg.asReadonly();

  // ── Computed ──────────────────────────────────────────────────────────────

  /** Ingresos reales del proveedor (pagos COMPLETED), desde /analytics */
  public readonly totalRevenue = computed(() => this._providerAnalytics()?.totalRevenue ?? 0);

  /** Número real de clientes de la cartera */
  public readonly totalClients = computed(() => this._allClients().length);

  /** Suma de órdenes activas de todos los clientes de la cartera */
  public readonly totalActiveOrders = computed(() =>
    this._allClients().reduce((sum, c) => sum + (c.activeOrders ?? 0), 0)
  );

  /** % de crecimiento entre los dos últimos meses de monthlyRevenue */
  public readonly revenueGrowthRate = computed(() => {
    const months = this._providerAnalytics()?.monthlyRevenue ?? [];
    if (months.length < 2) return 0;
    const sorted = [...months].sort((a, b) => a.monthIndex - b.monthIndex);
    const previous = sorted[sorted.length - 2].amount;
    const latest = sorted[sorted.length - 1].amount;
    if (previous === 0) return 0;
    return Math.round(((latest - previous) / previous) * 1000) / 10;
  });

  public readonly avgFulfillmentRate = computed(() =>
    this._fulfillmentMetrics()?.avgFulfillmentRate ?? 0
  );

  /**
   * Distribución por sector calculada desde los clientes reales.
   * Usa totalCost para el porcentaje de revenue por sector.
   */
  public readonly sectorDistribution = computed((): SectorDistribution[] => {
    const clients = this._allClients();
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
    this._allClients().filter((c) => c.status === 'ACTIVE')
  );

  constructor(private api: ReportingApi) {}

  // ── Client Portfolio Operations ──────────────────────────────────────────

  /**
   * Carga la cartera de clientes real (pedidos del proveedor agrupados por
   * empresa). Guarda en _allClients (para KPIs) y en _clientList (tabla).
   */
  loadClientPortfolio(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');
    this._currentProviderId.set(providerId);

    this.api
      .getClientPortfolio(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (clients) => {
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
    const all = this._allClients();
    if (sector === 'all') {
      this._clientList.set(all);
    } else {
      this._clientList.set(all.filter((c) => c.sector === sector));
    }
  }

  // ── Analytics Operations ─────────────────────────────────────────────────

  loadProviderAnalytics(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getProviderAnalytics(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (analytics) => {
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
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getFulfillmentMetrics(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (metrics) => {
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
