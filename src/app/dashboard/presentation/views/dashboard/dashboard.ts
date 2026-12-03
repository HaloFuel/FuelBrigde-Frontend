import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Component, OnInit, OnChanges, OnDestroy, ElementRef, Input, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { of, Subject, takeUntil } from 'rxjs';
import { Chart, registerables } from 'chart.js';

import { DashboardStore } from '../../../application/dashboard.store';
import { DashboardApiService } from '../../../infrastructure/dashboard-api.service';
import { OrderingStore } from '../../../../ordering/application/ordering.store';
import { Order } from '../../../../ordering/domain/model/order.entity';
import { IamStore } from '../../../../iam/application/iam.store';
import { ReportingApi } from '../../../../reporting/infrastructure/reporting-api';
import { MonthlyAmountResource } from '../../../../reporting/infrastructure/analytics-response';

Chart.register(...registerables);

// ── Trend Bar Chart (inline component) ──────────────────────────────────────
@Component({
  selector: 'app-trend-chart',
  standalone: true,
  imports: [CommonModule, TranslatePipe, MatIconModule],
  template: `
    <div class="chart-header">
      <div>
        <div class="chart-title">{{ 'dashboard.selling-trend' | translate }}</div>
        <div class="chart-subtitle">{{ 'dashboard.selling-subtitle' | translate }}</div>
      </div>
    </div>

    <div class="chart-area" (click)="onChartClick()">
      @if (months.length === 0) {
        <div class="chart-empty">
          <mat-icon aria-hidden="true">bar_chart</mat-icon>
          <span>{{ 'dashboard.chart-empty' | translate }}</span>
        </div>
      } @else {
        <canvas #chartCanvas></canvas>
      }
    </div>
  `,

  styles: [`
    .chart-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 24px;
    }

    .chart-title {
      font-size: 18px;
      font-weight: 600;
      color: #1a2744;
    }

    .chart-subtitle {
      font-size: 13px;
      color: #64748b;
      margin-top: 2px;
      line-height: 1.5;
    }
    .chart-area {
      cursor: pointer;
      height: 220px;
      width: 100%;
      min-width: 0;
      position: relative;
    }
    .chart-empty {
      height: 220px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      gap: 12px;
      text-align: center;
      color: #64748b;
      font-size: 14px;
    }
    .chart-empty mat-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      font-size: 28px;
      border-radius: 50%;
      background: #e2e8f0;
    }
    canvas {
      height: 220px !important;
      max-width: 100%;
    }

    @media (max-width: 600px) {
      .chart-header {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        margin-bottom: 16px;
      }

      .chart-title {
        font-size: 16px;
      }

      .chart-subtitle {
        font-size: 12px;
      }
    }
  `]
})
export class TrendChartComponent implements OnInit, OnChanges, OnDestroy {
  @ViewChild('chartCanvas') chartCanvas?: ElementRef<HTMLCanvasElement>;

  /** Desglose mensual real: GET /analytics/providers/{id} o /analytics/buyers/{id}. */
  @Input() monthlyData: MonthlyAmountResource[] = [];

  months: MonthlyAmountResource[] = [];
  private chart: Chart | null = null;
  private readonly destroy$ = new Subject<void>();
  private renderTimer?: ReturnType<typeof setTimeout>;
  private router = inject(Router);
  private readonly translate = inject(TranslateService);

  ngOnInit(): void {
    this.translate.onLangChange
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.scheduleRender());
  }

  private scheduleRender(): void {
    clearTimeout(this.renderTimer);
    this.renderTimer = setTimeout(() => this.render());
  }

  ngOnChanges(): void {
    this.months = [...this.monthlyData].sort((a, b) => a.month.localeCompare(b.month));
    // El canvas solo existe en el DOM cuando hay meses que mostrar.
    this.scheduleRender();
  }

  ngOnDestroy(): void {
    clearTimeout(this.renderTimer);
    this.destroy$.next();
    this.destroy$.complete();
    this.chart?.destroy();
  }

  onChartClick(): void {
    this.router.navigate(['/reporting']);
  }

  private render(): void {
    this.chart?.destroy();
    this.chart = null;
    if (this.months.length === 0 || !this.chartCanvas) return;

    const labels = this.months.map((m) => this.formatMonthLabel(m.month));
    const amounts = this.months.map((m) => m.amount);

    this.chart = new Chart(this.chartCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            data: amounts,
            backgroundColor: '#2563eb',
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#8b9ab5', font: { size: 11 } },
          },
          y: { display: false, beginAtZero: true },
        },
      },
    });
  }

  private formatMonthLabel(month: string): string {
    const [year, monthNum] = month.split('-').map(Number);
    const date = new Date(year, (monthNum || 1) - 1, 1);
    const locale = this.translate.getCurrentLang() === 'es' ? 'es-PE' : 'en-US';
    return date.toLocaleDateString(locale, { month: 'short', year: '2-digit' });
  }
}

// ── Dashboard Component ──────────────────────────────────────────────────────
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatProgressSpinnerModule,
    TrendChartComponent,
    TranslatePipe,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private readonly store = inject(DashboardStore);
  private readonly api = inject(DashboardApiService);
  private readonly orderingStore = inject(OrderingStore);
  private readonly iam = inject(IamStore);
  private readonly reportingApi = inject(ReportingApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  // From existing DashboardStore
  totalFuel = this.store.totalFuel;
  pendingOrders = this.store.pendingOrders;

  // From OrderingStore — real orders from db.json
  activeOrders = this.orderingStore.activeOrders;
  pendingRequests = this.orderingStore.pendingRequests;

  // Desglose mensual real para el gráfico "Selling trend"
  monthlyTrend: MonthlyAmountResource[] = [];

  protected readonly displayedColumns = ['orderId', 'destination', 'volume', 'eta', 'actions'];

  ngOnInit(): void {
    this.loadDashboardData();
    this.loadMonthlyTrend();
  }

  private loadDashboardData(): void {
    // Es la primera vista tras el login: recarga el store de Ordering para no
    // mostrar solicitudes/órdenes de una sesión anterior.
    this.orderingStore.refresh();

    const providerId = this.iam.providerId();
    const companyId = this.iam.companyId();

    const orders$ = providerId
      ? this.api.getOrdersByProvider(providerId)
      : companyId
        ? this.api.getOrdersByCompany(companyId)
        : of([]);

    orders$.subscribe((orders) => {
      const pending = orders.filter((o: any) => o.status === 'PENDING').length;

      this.store.totalFuel.set(
        orders.reduce((sum: number, o: any) => sum + Number(o.requestedQuantity || 0), 0)
      );

      this.store.pendingOrders.set(pending);
    });
  }

  private loadMonthlyTrend(): void {
    const providerId = this.iam.providerId();
    const companyId = this.iam.companyId();

    if (providerId) {
      this.reportingApi.getProviderAnalytics(String(providerId)).subscribe({
        next: (analytics) => (this.monthlyTrend = [...analytics.monthlyRevenue]),
        error: () => (this.monthlyTrend = []),
      });
    } else if (companyId) {
      this.reportingApi.getBuyerAnalytics(String(companyId)).subscribe({
        next: (analytics) => (this.monthlyTrend = [...analytics.monthlySpending]),
        error: () => (this.monthlyTrend = []),
      });
    }
  }

  formatVolume(quantity: number, unit: string): string {
    return `${quantity.toLocaleString()} ${unit === 'LITERS' ? 'L' : unit}`;
  }

  formatEta(order: Order): string {
    const locale = this.translate.getCurrentLang() === 'es'
      ? 'es-PE'
      : 'en-US';

    if (order.status === 'DELIVERED' || order.status === 'CLOSED') {
      return this.translate.instant('dashboard.completed');
    }

    if (order.dispatchedAt) {
      const date = new Date(order.dispatchedAt);

      return date.toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    if (order.createdAt) {
      const eta = new Date(
        new Date(order.createdAt).getTime() + 2 * 24 * 60 * 60 * 1000
      );

      return eta.toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    return '—';
  }

  getStatusClass(status: string): string {
    return status?.toLowerCase().replace('_', '-') ?? '';
  }

  goToOrders(): void {
    this.router.navigate(['/ordering/order-list']);
  }

  goToReports(): void {
    this.router.navigate(['/reporting']);
  }

  viewOrder(order: Order): void {
    this.router.navigate(['/ordering/order-detail', order.id]);
  }
}
