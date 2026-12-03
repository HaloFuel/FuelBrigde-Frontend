import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NavigationEnd, provideRouter, Router, RouterOutlet } from '@angular/router';
import { By } from '@angular/platform-browser';
import { filter, firstValueFrom } from 'rxjs';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { routes } from '../../app.routes';
import { AuthenticatedUser, Role } from '../../iam/domain/model/session.entity';
import { SessionStorage } from '../../iam/infrastructure/session-storage';
import { Layout } from '../../shared/presentation/component/layout/layout';
import { ProductResource } from '../infrastructure/product-response';
import { RequestForm } from '../../ordering/presentation/views/request-form/request-form';

@Component({ template: 'Safe destination' })
class SafeDestination {}

describe('Inventory route authorization', () => {
  let http: HttpTestingController;
  let savedSession: string | null;
  const product: ProductResource = {
    id: 42, name: 'Diesel test', fuelType: 'DIESEL', pricePerUnit: 5,
    unit: 'LITERS', availableStock: 100, capacity: 200, providerId: 7, active: true,
  };

  beforeEach(() => {
    savedSession = localStorage.getItem('fuelbridge.session');
    SessionStorage.clear();
    // Keep the real lazy inventory routes and views; isolate redirect destinations.
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'dashboard', component: SafeDestination },
          { path: 'iam', component: SafeDestination },
          ...routes.filter((route) => route.path !== 'dashboard' && route.path !== 'iam'),
        ]),
        provideHttpClient(), provideHttpClientTesting(), provideTranslateService(),
      ],
    });
    TestBed.overrideComponent(Layout, { set: { imports: [RouterOutlet], template: '<router-outlet />' } });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    if (savedSession === null) SessionStorage.clear();
    else localStorage.setItem('fuelbridge.session', savedSession);
  });

  function login(roles: Role[]) {
    SessionStorage.save(new AuthenticatedUser({
      id: '1', username: 'test', token: 'test-token', roles,
      companyId: '2', providerId: '7',
    }));
  }

  for (const path of ['/inventory', '/inventory/product-inventory', '/inventory/product-form', '/inventory/product-form/42']) {
    it(`redirects a restored buyer session from ${path} before rendering or requesting products`, async () => {
      login(['ROLE_BUYER']);
      const harness = await RouterTestingHarness.create(path);
      expect(TestBed.inject(Router).url).toBe('/dashboard');
      expect(harness.routeNativeElement?.querySelector('app-product-form')).toBeNull();
      expect(harness.routeNativeElement?.querySelector('app-product-inventory')).toBeNull();
      http.expectNone(() => true);
      // Re-entering through internal navigation remains denied.
      await harness.navigateByUrl(path);
      expect(TestBed.inject(Router).url).toBe('/dashboard');
    });
  }

  it('redirects unauthenticated users to login without a loop', async () => {
    await RouterTestingHarness.create('/inventory/product-form');
    expect(TestBed.inject(Router).url).toBe('/iam');
  });

  for (const roles of [[], ['UNKNOWN'] as unknown as Role[]]) {
    it(`denies administrative access with roles ${JSON.stringify(roles)}`, async () => {
      login(roles);
      await RouterTestingHarness.create('/inventory/product-form');
      expect(TestBed.inject(Router).url).toBe('/iam');
      http.expectNone(() => true);
    });
  }

  it('fails closed for a saved session whose roles are missing', async () => {
    localStorage.setItem('fuelbridge.session', JSON.stringify({
      id: '1', token: 'test-token', companyId: '2', providerId: null,
    }));
    await RouterTestingHarness.create('/inventory/product-form');
    expect(TestBed.inject(Router).url).toBe('/iam');
  });

  it('retains provider Add, Edit and Delete actions and checks child navigation after a role change', async () => {
    login(['ROLE_PROVIDER']);
    const harness = await RouterTestingHarness.create('/inventory/product-inventory');
    const read = http.expectOne((req) => req.url.endsWith('/fuel-products/mine'));
    expect(read.request.method).toBe('GET');
    read.flush([product]);
    harness.detectChanges();
    const view = harness.routeNativeElement!;
    expect(view.textContent).toContain('product-inventory.add-button');
    expect(view.textContent).toContain('edit');
    expect(view.textContent).toContain('close');
    const deleteButton = Array.from(view.querySelectorAll('button')).find((button) => button.textContent?.includes('close'))!;
    deleteButton.click();
    const deletion = http.expectOne((req) => req.url.endsWith('/fuel-products/42'));
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush(null);

    login(['ROLE_BUYER']);
    await harness.navigateByUrl('/inventory/product-form');
    expect(TestBed.inject(Router).url).toBe('/dashboard');
    http.expectNone(() => true);
  });

  for (const path of ['/inventory/product-form', '/inventory/product-form/42']) {
    it(`allows providers to open ${path}`, async () => {
      login(['ROLE_PROVIDER']);
      const harness = await RouterTestingHarness.create(path);
      expect(TestBed.inject(Router).url).toBe(path);
      expect(harness.routeNativeElement?.querySelector('app-product-form')).not.toBeNull();
      if (path.endsWith('/42')) {
        http.expectOne((req) => req.url.endsWith('/fuel-products/mine/42')).flush(product);
      }
    });
  }

  it('offers buyers an active-product catalog that only issues GET requests, including refresh', async () => {
    login(['ROLE_BUYER']);
    const harness = await RouterTestingHarness.create('/catalog');
    const read = http.expectOne((req) => req.url.endsWith('/fuel-products'));
    expect(read.request.method).toBe('GET');
    read.flush([product, { ...product, id: 43, name: 'Inactive fuel', active: false }]);
    harness.detectChanges();
    const view = harness.routeNativeElement!;
    expect(view.textContent).toContain('Diesel test');
    expect(view.textContent).toContain('#42');
    expect(view.textContent).toContain('#7');
    expect(view.textContent).not.toContain('Inactive fuel');
    expect(view.querySelector('form')).toBeNull();
    expect(view.querySelector('[matColumnDef="actions"]')).toBeNull();
    const buttons = view.querySelectorAll('button');
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent).toContain('refresh');
    buttons[0].click();
    const refresh = http.expectOne((req) => req.url.endsWith('/fuel-products'));
    expect(refresh.request.method).toBe('GET');
    refresh.flush([product]);
    http.expectNone((req) => req.method !== 'GET');
  });

  it('allows stock editing when the real product resource has no description', async () => {
    login(['ROLE_PROVIDER']);
    const harness = await RouterTestingHarness.create('/inventory/product-form/42');
    http.expectOne(req => req.url.endsWith('/fuel-products/mine/42')).flush(product);
    harness.detectChanges();
    const stock = harness.routeNativeElement!.querySelector<HTMLInputElement>('[formControlName="availableStock"]')!;
    stock.value = '50'; stock.dispatchEvent(new Event('input'));
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    const update = http.expectOne(req => req.method === 'PUT');
    expect(update.request.body.availableStock).toBe(50);
    expect(update.request.body.pricePerUnit).toBe(5);
    expect(update.request.body.unit).toBe('LITERS');
    expect(update.request.body.description).toBeUndefined();
    const navigation = firstValueFrom(TestBed.inject(Router).events.pipe(filter(event => event instanceof NavigationEnd)));
    update.flush({ ...product, availableStock: 50 });
    await navigation;
    http.match(req => req.method === 'GET').forEach(req => req.flush([product]));
    expect(TestBed.inject(Router).url).toBe('/inventory/product-inventory');
  });

  it('prefills a catalog selection from the actual product and preserves gallon pricing units', async () => {
    login(['ROLE_BUYER']);
    const harness = await RouterTestingHarness.create('/ordering/request-form?productId=42');
    http.match(req => req.method === 'GET' && !req.url.includes('/fuel-products')).forEach(req => req.flush([]));
    http.expectOne(req => req.url.endsWith('/fuel-products/42')).flush({ ...product, unit: 'GALLONS' });
    const form = harness.routeDebugElement!.query(By.directive(RequestForm)).componentInstance as RequestForm;
    expect(form.form.getRawValue()).toEqual(jasmine.objectContaining({ providerId: '7', productId: '42', unit: 'GALLONS' }));
    expect(form.form.controls.unit.disabled).toBeTrue();
    form.form.patchValue({ quantity: 100, desiredDeliveryDate: new Date(2027, 0, 10), deliveryAddress: 'Av. Industrial 123, Lima' });
    form.submit();
    http.expectOne(req => req.url.endsWith('/fuel-products/42')).flush({ ...product, unit: 'GALLONS' });
    const post = http.expectOne(req => req.method === 'POST');
    expect(post.request.body.unit).toBe('GALLONS'); expect(post.request.body.quantity).toBe(100);
    post.flush({ message: 'Unavailable' }, { status: 409, statusText: 'Conflict' });
    expect(form.store.error()).toContain('Unavailable');
  });

  it('rejects a manually entered incompatible unit without submitting or converting quantities', async () => {
    login(['ROLE_BUYER']);
    const harness = await RouterTestingHarness.create('/ordering/request-form');
    http.match(req => req.method === 'GET').forEach(req => req.flush([]));
    const form = harness.routeDebugElement!.query(By.directive(RequestForm)).componentInstance as RequestForm;
    form.form.patchValue({ providerId: '7', productId: '42', unit: 'LITERS', quantity: 100, desiredDeliveryDate: new Date(2027, 0, 10), deliveryAddress: 'Av. Industrial 123, Lima' });
    form.submit();
    http.expectOne(req => req.url.endsWith('/fuel-products/42')).flush({ ...product, unit: 'GALLONS' });
    expect(form.productError()).toBe('mvp.product-invalid'); http.expectNone(req => req.method === 'POST');
  });

  it('keeps the buyer fuel-request flow working with catalog product and provider IDs', async () => {
    login(['ROLE_BUYER']);
    const harness = await RouterTestingHarness.create('/ordering/request-form');
    http.match((req) => req.method === 'GET').forEach((req) => req.flush([]));
    const form = harness.routeDebugElement!.query(By.directive(RequestForm)).componentInstance as RequestForm;
    expect(form.form.controls.clientId.value).toBe('2');
    expect(form.form.controls.clientId.disabled).toBeTrue();
    form.form.patchValue({
      providerId: '7', productId: '42', quantity: 100, unit: 'LITERS',
      desiredDeliveryDate: new Date(2027, 0, 10), deliveryAddress: 'Av. Industrial 123, Lima',
    });
    form.submit();
    http.expectOne(req => req.url.endsWith('/fuel-products/42')).flush(product);
    const request = http.expectOne((req) => req.method === 'POST' && req.url.endsWith('/fuel-requests'));
    expect(request.request.body).toEqual({
      buyerCompanyId: 2, providerId: 7, fuelProductId: 42, quantity: 100,
      unit: 'LITERS', deliveryDate: '2027-01-10', deliveryAddress: 'Av. Industrial 123, Lima',
    });
    const navigation = firstValueFrom(TestBed.inject(Router).events.pipe(filter((event) => event instanceof NavigationEnd)));
    request.flush({
      ...request.request.body, id: 1, status: 'PENDING', rejectionReason: null,
      createdAt: '2026-12-03T12:00:00', updatedAt: '2026-12-03T12:00:00',
    });
    await navigation;
    http.match((req) => req.method === 'GET').forEach((req) => req.flush([]));
    expect(TestBed.inject(Router).url).toBe('/ordering/request-list');
    http.expectNone((req) => req.url.includes('/fuel-products'));
  });
});
