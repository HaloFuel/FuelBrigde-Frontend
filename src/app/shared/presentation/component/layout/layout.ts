import { Component, computed, effect, inject, signal, untracked, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { RouterOutlet, RouterLink } from '@angular/router';
import { LanguageSwitcher } from '../language-switcher/language-switcher';
import { MatExpansionModule } from '@angular/material/expansion';
import { UserMenu } from '../user-menu/user-menu';
import { IamStore } from '../../../../iam/application/iam.store';
import { businessContext, hasPermission, Permission } from '../../../../iam/domain/access-policy';

interface NavigationOption { label: string; icon: string; link: string; permission: Permission; children?: { label: string; link: string; permission: Permission }[]; }

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    MatSidenavModule,
    MatToolbarModule,
    MatExpansionModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    TranslatePipe,
    RouterOutlet,
    RouterLink,
    LanguageSwitcher,
    UserMenu,
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
})
export class Layout {
  @ViewChild(MatSidenav) drawer!: MatSidenav;

  private readonly iam = inject(IamStore);
  private readonly viewSession = signal(this.iam.session());
  protected readonly canRenderContent = computed(() => this.viewSession() === this.iam.session());

  sidenavMode: 'side' | 'over' = 'side';
  sidenavOpened = true;

  /**
   * La gestión de inventario (crear/editar/eliminar productos) es exclusiva
   * del proveedor dueño; un comprador solo ve el catálogo de solo lectura.
   */
  private readonly options: NavigationOption[] = [
    { label: 'payments.title', icon: 'payments', link: '/payments', permission: 'payments.manage' },
    { label: 'nav.dashboard', icon: 'dashboard', link: '/dashboard', permission: 'dashboard' },
    {
      label: 'nav.inventory',
      icon: 'inventory_2',
      link: '/inventory',
      permission: 'inventory',
      children: [
        { label: 'inventory.product-inventory', link: '/inventory/product-inventory', permission: 'inventory' },
        { label: 'inventory.add-product', link: '/inventory/product-form', permission: 'inventory' },
      ]
    },
    {
      label: 'nav.catalog',
      icon: 'inventory_2',
      link: '/catalog',
      permission: 'catalog',
    },
    {
      label: 'nav.ordering',
      icon: 'shopping_cart',
      link: '/ordering',
      permission: 'ordering.read',
      children: [
        { label: 'ordering.requests', link: '/ordering/request-list', permission: 'ordering.read' },
        { label: 'ordering.create-request', link: '/ordering/request-form', permission: 'ordering.create' },
        { label: 'ordering.orders', link: '/ordering/order-list', permission: 'ordering.read' },
      ],
    },
    {
      label: 'nav.fulfillment',
      icon: 'local_shipping',
      link: '/fulfillment',
      permission: 'fulfillment.manage',
      children: [
        { label: 'fulfillment.vehicles', link: '/fulfillment/vehicle-list', permission: 'fulfillment.manage' },
        { label: 'fulfillment.drivers', link: '/fulfillment/driver-list', permission: 'fulfillment.manage' },
        { label: 'fulfillment.dispatch', link: '/fulfillment/dispatch-dashboard', permission: 'fulfillment.manage' },
      ],
    },
    {
      label: 'nav.reports',
      icon: 'analytics',
      permission: 'reporting.sales',
      link: '/reporting',
      children: [
        { label: 'reporting.supplier-dashboard', link: '/reporting/report-main', permission: 'reporting.sales' },
        { label: 'reporting.client-portfolio', link: '/reporting/client-reports', permission: 'reporting.sales' },
      ],
    },
  ];

  readonly visibleOptions = computed(() => {
    const session = this.iam.session();
    const options = this.options.filter((option) => hasPermission(session, option.permission))
      .map((option) => ({ ...option, children: option.children?.filter((child) => hasPermission(session, child.permission)) }));
    if (hasPermission(session, 'reporting.purchases')) {
      options.push({ label: 'nav.purchase-reports', icon: 'analytics', link: '/reporting/purchase-summary', permission: 'reporting.purchases', children: undefined });
    }
    return options;
  });

  constructor(
    private router: Router,
    private observer: BreakpointObserver,
  ) {
    effect(() => {
      const session = this.iam.session();
      if (session !== this.viewSession()) {
        untracked(() => this.router.navigateByUrl(businessContext(session) ? '/dashboard' : '/iam').then(() => {
          if (this.iam.session() === session) this.viewSession.set(session);
        }));
      }
    });
    this.observer.observe(['(max-width: 768px)']).subscribe((result) => {
      if (result.matches) {
        this.sidenavMode = 'over';
        this.sidenavOpened = false;
      } else {
        this.sidenavMode = 'side';
        this.sidenavOpened = true;
      }
    });
  }

  navigateTo(link: string): void {
    this.router.navigate([link]).then();
    if (this.sidenavMode === 'over') {
      this.drawer.toggle().then();
    }
  }

  isActive(link: string): boolean {
    return this.router.url.startsWith(link);
  }

  getCurrentYear(): number {
    return new Date().getFullYear();
  }
}
