import { Component, computed, inject, ViewChild } from '@angular/core';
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
import { INVENTORY_MANAGEMENT_ROLES, PRODUCT_CATALOG_ROLES } from '../../../../inventory/domain/inventory-access';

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

  sidenavMode: 'side' | 'over' = 'side';
  sidenavOpened = true;

  /**
   * La gestión de inventario (crear/editar/eliminar productos) es exclusiva
   * del proveedor dueño; un comprador solo ve el catálogo de solo lectura.
   */
  private readonly options = [
    { label: 'nav.dashboard', icon: 'dashboard', link: '/dashboard', roles: null },
    {
      label: 'nav.inventory',
      icon: 'inventory_2',
      link: '/inventory',
      roles: INVENTORY_MANAGEMENT_ROLES,
      children: [
        { label: 'inventory.product-inventory', link: '/inventory/product-inventory' },
        { label: 'inventory.add-product', link: '/inventory/product-form' },
      ]
    },
    {
      label: 'nav.catalog',
      icon: 'inventory_2',
      link: '/catalog',
      roles: PRODUCT_CATALOG_ROLES,
    },
    {
      label: 'nav.ordering',
      icon: 'shopping_cart',
      link: '/ordering',
      roles: null,
      children: [
        { label: 'ordering.requests', link: '/ordering/request-list' },
        { label: 'ordering.create-request', link: '/ordering/request-form' },
        { label: 'ordering.orders', link: '/ordering/order-list' },
      ],
    },
    {
      label: 'nav.fulfillment',
      icon: 'local_shipping',
      link: '/fulfillment',
      roles: null,
      children: [
        { label: 'fulfillment.vehicles', link: '/fulfillment/vehicle-list' },
        { label: 'fulfillment.drivers', link: '/fulfillment/driver-list' },
        { label: 'fulfillment.dispatch', link: '/fulfillment/dispatch-dashboard' },
      ],
    },
    {
      label: 'nav.reports',
      icon: 'analytics',
      roles: null,
      link: '/reporting',
      children: [
        { label: 'reporting.supplier-dashboard', link: '/reporting/report-main' },
        { label: 'reporting.client-portfolio', link: '/reporting/client-reports' },
      ],
    },
  ];

  readonly visibleOptions = computed(() => {
    const session = this.iam.session();
    return this.options.filter((option) =>
      !option.roles || option.roles.some((role) => session?.hasRole(role)),
    );
  });

  constructor(
    private router: Router,
    private observer: BreakpointObserver,
  ) {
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
