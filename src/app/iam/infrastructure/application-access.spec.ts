import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AuthenticatedUser, Role } from '../domain/model/session.entity';
import { SessionStorage } from './session-storage';
import { hasPermission } from '../domain/access-policy';

@Component({ template: 'Authorized screen' }) class Screen {}
@Component({ imports: [RouterOutlet], template: '<router-outlet />' }) class Shell {}

// Keep production route topology, redirects and guards while isolating screen dependencies.
function isolated(config: Routes): Routes {
  return config.map((route) => ({
    ...route,
    ...(route.component ? { component: route.children ? Shell : Screen } : {}),
    ...(route.loadComponent ? { loadComponent: () => Promise.resolve(Screen) } : {}),
    ...(route.children ? { children: isolated(route.children) } : {}),
    ...(route.loadChildren ? { loadChildren: async () => isolated(await (route.loadChildren as () => Promise<Routes>)()) } : {}),
  }));
}

describe('Application role and company route permissions', () => {
  let saved: string | null;
  beforeEach(() => {
    saved = localStorage.getItem('fuelbridge.session');
    SessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(isolated(routes))] });
  });
  afterEach(() => {
    if (saved === null) SessionStorage.clear();
    else localStorage.setItem('fuelbridge.session', saved);
  });
  function login(role: Role, id = role === 'ROLE_BUYER' ? '2' : '7') {
    const user = new AuthenticatedUser({ id: '1', username: 'test', token: 'test-token', roles: [role], companyId: role === 'ROLE_BUYER' ? id : null, providerId: role === 'ROLE_PROVIDER' ? id : null });
    SessionStorage.save(user);
    return user;
  }

  const providerOnly = [
    '/inventory/product-inventory', '/inventory/product-form', '/inventory/product-form/42',
    '/fulfillment', '/fulfillment/vehicle-list', '/fulfillment/vehicle-form', '/fulfillment/vehicle-form/1',
    '/fulfillment/driver-list', '/fulfillment/driver-form', '/fulfillment/driver-form/1', '/fulfillment/dispatch-dashboard',
    '/reporting/report-main', '/reporting/client-reports',
  ];
  for (const path of providerOnly) {
    it(`blocks buyer direct access and re-entry to ${path}`, async () => {
      login('ROLE_BUYER');
      const harness = await RouterTestingHarness.create(path);
      expect(TestBed.inject(Router).url).toBe('/dashboard');
      await harness.navigateByUrl(path);
      expect(TestBed.inject(Router).url).toBe('/dashboard');
    });
  }
  for (const path of ['/catalog', '/ordering/request-form', '/ordering/request-form/1', '/reporting/purchase-summary']) {
    it(`blocks provider access to buyer screen ${path}`, async () => {
      login('ROLE_PROVIDER');
      await RouterTestingHarness.create(path);
      expect(TestBed.inject(Router).url).toBe('/dashboard');
    });
  }
  for (const role of ['ROLE_BUYER', 'ROLE_PROVIDER'] as const) {
    const allowed = role === 'ROLE_BUYER'
      ? ['/dashboard', '/catalog', '/ordering/request-form', '/ordering/order-list', '/ordering/order-detail/42', '/reporting/purchase-summary', '/notification/notification-list', '/iam/profile']
      : ['/dashboard', '/inventory/product-inventory', '/inventory/product-form', '/ordering/request-list', '/ordering/order-list', '/ordering/order-detail/42', '/fulfillment/dispatch-dashboard', '/fulfillment/vehicle-list', '/fulfillment/driver-list', '/reporting/report-main', '/reporting/client-reports', '/notification/notification-list', '/iam/profile'];
    it(`preserves all implemented authorized screens for ${role}`, async () => {
      login(role);
      const harness = await RouterTestingHarness.create();
      for (const path of allowed) {
        await harness.navigateByUrl(path);
        expect(TestBed.inject(Router).url).withContext(path).toBe(path);
      }
    });
    it(`chooses the correct report landing screen for ${role}`, async () => {
      login(role);
      await RouterTestingHarness.create('/reporting');
      expect(TestBed.inject(Router).url).toBe(role === 'ROLE_BUYER' ? '/reporting/purchase-summary' : '/reporting/report-main');
    });
    for (const id of ['', '0', '-1', 'abc']) {
      it(`denies ${role} with invalid association ${JSON.stringify(id)} without redirect loops`, async () => {
        login(role, id);
        await RouterTestingHarness.create('/dashboard');
        expect(TestBed.inject(Router).url).toBe('/iam');
      });
    }
  }
  it('checks child routes again after provider-to-buyer session changes', async () => {
    login('ROLE_PROVIDER');
    const harness = await RouterTestingHarness.create('/fulfillment/vehicle-list');
    login('ROLE_BUYER');
    await harness.navigateByUrl('/fulfillment/driver-list');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
    await harness.navigateByUrl('/ordering/order-detail/42');
    expect(TestBed.inject(Router).url).toBe('/ordering/order-detail/42');
    SessionStorage.clear();
    await harness.navigateByUrl('/ordering/order-list');
    expect(TestBed.inject(Router).url).toBe('/iam');
  });
  it('centralizes provider review and buyer creation permissions', () => {
    const buyer = login('ROLE_BUYER');
    expect(hasPermission(buyer, 'ordering.create')).toBeTrue();
    expect(hasPermission(buyer, 'ordering.review')).toBeFalse();
    expect(hasPermission(buyer, 'fulfillment.manage')).toBeFalse();
    const provider = login('ROLE_PROVIDER');
    expect(hasPermission(provider, 'ordering.create')).toBeFalse();
    expect(hasPermission(provider, 'ordering.review')).toBeTrue();
    expect(hasPermission(buyer, 'ordering.receive')).toBeTrue();
    expect(hasPermission(buyer, 'payments.manage')).toBeTrue();
    expect(hasPermission(provider, 'ordering.receive')).toBeFalse();
    expect(hasPermission(provider, 'payments.manage')).toBeFalse();
  });
  it('allows buyer payments and rejects provider direct access', async () => {
    login('ROLE_BUYER');
    const harness = await RouterTestingHarness.create('/payments');
    expect(TestBed.inject(Router).url).toBe('/payments');
    login('ROLE_PROVIDER');
    await harness.navigateByUrl('/dashboard');
    await harness.navigateByUrl('/payments');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });
});
