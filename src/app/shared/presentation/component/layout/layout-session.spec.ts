import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { filter, firstValueFrom } from 'rxjs';
import { routes } from '../../../../app.routes';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser } from '../../../../iam/domain/model/session.entity';
import { SessionStorage } from '../../../../iam/infrastructure/session-storage';

describe('Layout session change with real routed screens', () => {
  it('unmounts provider fleet content and redirects a new buyer to its own dashboard', async () => {
    const saved = localStorage.getItem('fuelbridge.session');
    const provider = new AuthenticatedUser({ id: '1', username: 'provider', token: 'test-token-provider', roles: ['ROLE_PROVIDER'], companyId: null, providerId: '7' });
    const buyer = new AuthenticatedUser({ id: '2', username: 'buyer', token: 'test-token-buyer', roles: ['ROLE_BUYER'], companyId: '9', providerId: null });
    const session = signal<AuthenticatedUser | null>(provider);
    SessionStorage.save(provider);
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes), provideHttpClient(), provideHttpClientTesting(), provideTranslateService(),
      { provide: IamStore, useValue: { session, providerId: computed(() => session()?.providerId), companyId: computed(() => session()?.companyId) } },
    ] });
    const http = TestBed.inject(HttpTestingController);
    try {
      const harness = await RouterTestingHarness.create('/fulfillment/vehicle-list');
      http.expectOne((req) => req.url.includes('/vehicles?providerId=7')).flush([{ id: 1, providerId: 7, licensePlate: 'PROVIDER-ONLY', brand: 'Truck', model: 'Model', capacity: 100, unit: 'LITERS', status: 'AVAILABLE' }]);
      harness.detectChanges();
      expect(harness.routeNativeElement?.textContent).toContain('PROVIDER-ONLY');
      const redirected = firstValueFrom(TestBed.inject(Router).events.pipe(filter(event => event instanceof NavigationEnd)));
      SessionStorage.save(buyer);
      session.set(buyer);
      harness.detectChanges();
      await redirected;
      harness.detectChanges();
      expect(TestBed.inject(Router).url).toBe('/dashboard');
      expect(harness.routeNativeElement?.textContent).not.toContain('PROVIDER-ONLY');
      http.expectOne((req) => req.url.endsWith('/fuel-orders/company/9')).flush([]);
      http.expectOne((req) => req.url.includes('/fuel-requests') && req.url.includes('buyerCompanyId=9')).flush([]);
      http.expectOne((req) => req.url.endsWith('/analytics/buyers/9')).flush({ companyId: 9, totalSpent: 0, totalOrders: 0, completedPayments: 0, pendingPayments: 0, monthlySpending: [] });
      harness.detectChanges();
      expect(harness.routeNativeElement?.textContent).toContain('dashboard.purchase-trend');
      expect(harness.routeNativeElement?.textContent).not.toContain('nav.fulfillment');
      http.verify();
    } finally {
      if (saved === null) SessionStorage.clear();
      else localStorage.setItem('fuelbridge.session', saved);
    }
  });
});
