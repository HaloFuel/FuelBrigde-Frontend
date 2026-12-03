import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Component, OnInit, OnChanges, OnDestroy, ElementRef, Input, ViewChild, inject, computed, effect, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin, map, Subject, takeUntil } from 'rxjs';
import { Chart, registerables } from 'chart.js';

import { OrderingApi } from '../../../../ordering/infrastructure/ordering-api';
import { Request } from '../../../../ordering/domain/model/request.entity';
import { businessContext } from '../../../../iam/domain/access-policy';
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
        <div class="chart-title">{{ (mode === 'buyer' ? 'dashboard.purchase-trend' : 'dashboard.selling-trend') | translate }}</div>
        <div class="chart-subtitle">{{ (mode === 'buyer' ? 'dashboard.purchase-subtitle' : 'dashboard.selling-subtitle') | translate }}</div>
      </div>
    </div>

    <div class="chart-area" (click)="onChartClick()">
      @if (months.length === 0) {
        <div class="chart-empty">
          <mat-icon aria-hidden="true">bar_chart</mat-icon>
          <span>{{ (mode === 'buyer' ? 'dashboard.purchase-empty' : 'dashboard.chart-empty') | translate }}</span>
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
  @Input() mode: 'buyer' | 'provider' = 'provider';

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
    this.router.navigate([this.mode === 'buyer' ? '/reporting/purchase-summary' : '/reporting/report-main']);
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
export class Dashboard {
  private readonly iam = inject(IamStore);
  private readonly api = inject(OrderingApi);
  private readonly reportingApi = inject(ReportingApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  readonly context = computed(() => businessContext(this.iam.session()));
  readonly isBuyer = computed(() => this.context()?.role === 'ROLE_BUYER');
  private readonly data = signal({ session: this.iam.session(), orders: [] as Order[], requests: [] as Request[], amount: null as number | null, months: [] as MonthlyAmountResource[], loading: true, error: '' });
  readonly current = computed(() => this.data().session === this.iam.session());
  readonly loading = computed(() => !this.current() || this.data().loading);
  readonly error = computed(() => this.current() ? this.data().error : '');
  readonly orders = computed(() => this.current() ? this.data().orders : []);
  readonly monthlyTrend = computed(() => this.current() ? this.data().months : []);
  readonly amount = computed(() => this.current() ? this.data().amount : null);
  readonly pendingOrders = computed(() => this.orders().filter(o => o.status === 'PENDING').length);
  readonly activeOrders = computed(() => this.orders().filter(o => ['PENDING', 'CONFIRMED', 'DISPATCHED', 'PENDING_PAYMENT', 'IN_PROGRESS'].includes(o.status)));
  readonly completedOrders = computed(() => this.orders().filter(o => ['DELIVERED', 'PENDING_PAYMENT', 'PAID'].includes(o.status)).length);
  readonly volumes = computed(() => {
    const totals = new Map<string, number>();
    let unknown = false;
    for (const order of this.orders().filter(o => o.status !== 'CANCELLED')) {
      const raw = order.unit || this.data().requests.find(r => r.id === order.requestId)?.unit;
      if (!raw) { unknown = true; continue; }
      const unit = ['L', 'LITERS'].includes(raw) ? 'LITERS' : ['GAL', 'GALLONS'].includes(raw) ? 'GALLONS' : raw;
      totals.set(unit, (totals.get(unit) ?? 0) + order.quantity);
    }
    return { values: Array.from(totals, ([unit, quantity]) => ({ unit, quantity })), unknown };
  });
  protected readonly displayedColumns = ['orderId', 'destination', 'volume', 'eta', 'actions'];

  constructor() {
    effect((onCleanup) => {
      const session = this.iam.session();
      const context = businessContext(session);
      untracked(() => this.data.set({ session, orders: [], requests: [], amount: null, months: [], loading: !!context, error: '' }));
      if (!context) return;
      const buyer = context.role === 'ROLE_BUYER';
      const orders = buyer ? this.api.getOrdersByCompany(context.id) : this.api.getOrdersByProvider(context.id);
      const requests = buyer ? this.api.getRequestsByBuyerCompany(context.id) : this.api.getRequestsByProvider(context.id);
      const analytics = buyer
        ? this.reportingApi.getBuyerAnalytics(context.id).pipe(map(a => ({ id: String(a.companyId), amount: a.totalSpent, months: a.monthlySpending })))
        : this.reportingApi.getProviderAnalytics(context.id).pipe(map(a => ({ id: a.providerId, amount: a.totalRevenue, months: a.monthlyRevenue })));
      const subscription = forkJoin({ orders, requests, analytics }).subscribe({
        next: ({ orders, requests, analytics }) => {
          if (this.iam.session() !== session) return;
          const foreign = [...orders, ...requests].some(o => (buyer ? o.clientId : o.providerId) !== context.id);
          if (foreign || analytics.id !== context.id) {
            this.data.update(d => ({ ...d, loading: false, error: 'access.denied' }));
            return;
          }
          this.data.set({ session, orders, requests, amount: analytics.amount, months: analytics.months, loading: false, error: '' });
        },
        error: () => {
          if (this.iam.session() === session) this.data.update(d => ({ ...d, loading: false, error: 'dashboard.load-error' }));
        },
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  formatVolume(quantity: number, unit: string): string {
    return quantity.toLocaleString() + (unit ? ' ' + unit : ' (' + this.translate.instant('dashboard.unit-unavailable') + ')');
  }
  formatEta(order: Order): string {
    if (['DELIVERED', 'PENDING_PAYMENT', 'PAID'].includes(order.status)) return this.translate.instant('dashboard.completed');
    return order.scheduledDate ? new Date(order.scheduledDate + 'T00:00:00').toLocaleDateString(this.translate.getCurrentLang() === 'es' ? 'es-PE' : 'en-US') : '—';
  }
  getStatusClass(status: string): string { return status?.toLowerCase().replace('_', '-') ?? ''; }
  goToOrders(): void { this.router.navigate(['/ordering/order-list']); }
  goToReports(): void { this.router.navigate([this.isBuyer() ? '/reporting/purchase-summary' : '/reporting/report-main']); }
  viewOrder(order: Order): void { this.router.navigate(['/ordering/order-detail', order.id]); }
}
