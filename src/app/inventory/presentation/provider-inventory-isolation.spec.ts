import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FormGroupDirective } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthenticatedUser, Role } from '../../iam/domain/model/session.entity';
import { IamStore } from '../../iam/application/iam.store';
import { InventoryStore } from '../application/inventory.store';
import { ProductResource } from '../infrastructure/product-response';
import { ProductInventory } from './views/product-inventory/product-inventory';
import { ProductForm } from './views/product-form/product-form';

const product: ProductResource = {
  id: 42, name: 'Provider A fuel', fuelType: 'DIESEL', pricePerUnit: 5,
  unit: 'GALLONS', availableStock: 100, capacity: 200, providerId: 7, active: true,
};

function provider(providerId: string | null, userId = '1', roles: Role[] = ['ROLE_PROVIDER']) {
  return new AuthenticatedUser({
    id: userId, username: 'test', token: `test-token-${userId}`, roles,
    companyId: '99', providerId,
  });
}

describe('Provider inventory isolation', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let fixture: ComponentFixture<ProductInventory>;
  let http: HttpTestingController;

  beforeEach(() => {
    session.set(provider('7'));
    TestBed.configureTestingModule({
      imports: [ProductInventory],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(),
        { provide: IamStore, useValue: { session, providerId: computed(() => session()?.providerId) } },
      ],
    });
    spyOn(console, 'error');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductInventory);
  });

  afterEach(() => http.verify());

  function read() {
    return http.expectOne((req) => req.url.endsWith('/fuel-products/mine') && req.method === 'GET');
  }

  function refresh() {
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  it('loads and refreshes provider A using its providerId, never userId or companyId', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('product-inventory.empty');
    read().flush([product]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(product.name);
    expect(fixture.nativeElement.textContent).toContain('unit.gallons');
    refresh();
    expect(fixture.nativeElement.textContent).toContain('product-inventory.updating');
    expect(fixture.nativeElement.textContent).not.toContain(product.name);
    read().flush([product]);
    http.expectNone((req) => req.url.endsWith('/fuel-products'));
  });

  it('shows a new provider B an empty inventory with Add Product enabled', () => {
    session.set(provider('8', '2'));
    fixture.detectChanges();
    read().flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('product-inventory.empty');
    const add = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => button.textContent?.includes('product-inventory.add-button'))!;
    expect(add.disabled).toBeFalse();
  });

  for (const id of [null, '', '0', '-1', '1.5', 'abc', 'NaN', ' 7 ', '9007199254740993']) {
    it(`does not query any inventory for invalid providerId ${JSON.stringify(id)}`, () => {
      session.set(provider(id));
      fixture.detectChanges();
      http.expectNone(() => true);
      expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('inventory-access.invalid-provider');
      expect(fixture.nativeElement.querySelector('table')).toBeNull();
    });
  }

  it('clears provider A results when changing identity to B and after logout', () => {
    fixture.detectChanges();
    read().flush([product]);
    fixture.detectChanges();
    session.set(provider('8', '2'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(product.name);
    expect(fixture.debugElement.injector.get(InventoryStore).productList()).toEqual([]);
    read().flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('product-inventory.empty');
    session.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    http.expectNone(() => true);
  });

  it('cancels pending requests when the session changes, even for the same provider', () => {
    fixture.detectChanges();
    const previous = read();
    session.set(provider('7', '2'));
    fixture.detectChanges();
    expect(previous.cancelled).toBeTrue();
    read().flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(product.name);
  });

  it('discards an old response even before the session-change effect executes', () => {
    fixture.detectChanges();
    const previous = read();
    session.set(provider('8', '2'));
    previous.flush([product]);
    expect(fixture.debugElement.injector.get(InventoryStore).productList()).toEqual([]);
    fixture.detectChanges();
    read().flush([]);
  });

  it('discards a late error before retrying under a different session', () => {
    fixture.detectChanges();
    const previous = read();
    session.set(provider('8', '2'));
    previous.flush(null, { status: 503, statusText: 'Service Unavailable' });
    http.expectNone(() => true);
    expect(fixture.debugElement.injector.get(InventoryStore).error()).toBeNull();
    fixture.detectChanges();
    read().flush([]);
  });

  for (const status of [401, 403, 404]) {
    it(`hides old products after HTTP ${status}`, () => {
      fixture.detectChanges();
      read().flush([product]);
      fixture.detectChanges();
      refresh();
      for (let attempt = 0; attempt < (status === 403 ? 1 : 3); attempt++) {
        read().flush(null, { status, statusText: 'Request failed' });
      }
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('table')).toBeNull();
      expect(fixture.nativeElement.querySelector('mat-spinner')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain(product.name);
      expect(fixture.nativeElement.textContent).not.toContain('product-inventory.empty');
    });
  }

  it('rejects an inconsistent provider response instead of filtering foreign rows', () => {
    fixture.detectChanges();
    read().flush([product, { ...product, id: 43, providerId: 8 }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('inventory-access.foreign-products');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    expect(fixture.debugElement.injector.get(InventoryStore).productList()).toEqual([]);
  });
});

describe('Provider product form isolation', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let fixture: ComponentFixture<ProductForm>;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;

  beforeEach(() => {
    session.set(provider('7'));
    params = new BehaviorSubject(convertToParamMap({ id: '42' }));
    TestBed.configureTestingModule({
      imports: [ProductForm],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(),
        { provide: IamStore, useValue: { session } },
        { provide: ActivatedRoute, useValue: { paramMap: params, snapshot: { paramMap: params.value } } },
      ],
    });
    spyOn(console, 'error');
    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(ProductForm);
  });

  afterEach(() => http.verify());

  function read(id = '42') {
    return http.expectOne((req) => req.method === 'GET' && req.url.endsWith(`/fuel-products/mine/${id}`));
  }

  it('edits inactive products through the administrative detail without commercial fallback', () => {
    fixture.detectChanges(); read().flush({ ...product, active: false }); fixture.detectChanges();
    expect(form().get('isActive')?.value).toBeFalse();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    http.expectNone(req => req.url.endsWith('/fuel-products/42'));
  });

  function form() {
    return fixture.debugElement.query(By.directive(FormGroupDirective)).injector.get(FormGroupDirective).form;
  }

  function fillAndSubmit() {
    form().patchValue({
      name: 'Provider fuel', type: 'DIESEL', description: 'Fuel description', pricePerLiter: 5,
      unit: 'GALLONS', availableStock: 100, capacity: 200,
    });
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  it('loads a slow edit response when it completes, without rendering previous data', async () => {
    fixture.detectChanges();
    const pending = read();
    await new Promise((resolve) => setTimeout(resolve, 600));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.querySelector('mat-spinner')).not.toBeNull();
    pending.flush(product);
    fixture.detectChanges();
    expect(form().get('name')?.value).toBe(product.name);
    expect(form().get('unit')?.value).toBe('GALLONS');
  });

  it('clears the previous selection when the next edit fails', () => {
    fixture.detectChanges();
    read().flush(product);
    fixture.detectChanges();
    params.next(convertToParamMap({ id: '43' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.debugElement.injector.get(InventoryStore).selectedProduct()).toBeNull();
    read('43').flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain(product.name);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('cancels an earlier edit request when route parameters change', () => {
    fixture.detectChanges();
    const previous = read();
    params.next(convertToParamMap({ id: '43' }));
    fixture.detectChanges();
    expect(previous.cancelled).toBeTrue();
    read('43').flush({ ...product, id: 43, name: 'Correct requested product' });
    fixture.detectChanges();
    expect(form().get('name')?.value).toBe('Correct requested product');
  });

  for (const response of [{ ...product, providerId: 8 }, { ...product, id: 99 }]) {
    it(`rejects product ${response.id} belonging to provider ${response.providerId} for the requested edit`, () => {
      fixture.detectChanges();
      read().flush(response);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('form')).toBeNull();
      expect(fixture.nativeElement.textContent).toContain('inventory-access.product-unavailable');
      expect(fixture.debugElement.injector.get(InventoryStore).selectedProduct()).toBeNull();
    });
  }

  it('cancels a pending edit and removes a selected product when switching provider', () => {
    fixture.detectChanges();
    const previous = read();
    session.set(provider('8', '2'));
    fixture.detectChanges();
    expect(previous.cancelled).toBeTrue();
    read().flush(product);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('inventory-access.product-unavailable');
  });

  it('creates a product using only the session provider, preserving the current request contract', () => {
    params.next(convertToParamMap({}));
    fixture.detectChanges();
    http.expectNone(() => true);
    fillAndSubmit();
    const create = http.expectOne((req) => req.method === 'POST' && req.url.endsWith('/fuel-products'));
    expect(create.request.body.providerId).toBe(7);
    expect(create.request.body.pricePerUnit).toBe(5);
    expect(create.request.body.unit).toBe('GALLONS');
    create.flush(product);
    expect(navigate).toHaveBeenCalled();
  });

  it('prevents creation for missing or invalid associations without sending providerId zero', () => {
    params.next(convertToParamMap({}));
    for (const id of [null, '', '0', '-1', 'abc']) {
      session.set(provider(id));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('form')).toBeNull();
      expect(fixture.nativeElement.textContent).toContain('inventory-access.invalid-provider');
      http.expectNone(() => true);
    }
  });

  it('preserves editing through PUT without changing ownership', () => {
    fixture.detectChanges();
    read().flush(product);
    fixture.detectChanges();
    fillAndSubmit();
    const update = http.expectOne((req) => req.method === 'PUT' && req.url.endsWith('/fuel-products/42'));
    expect(update.request.body.providerId).toBeUndefined();
    expect(update.request.body.pricePerUnit).toBe(5);
    update.flush(product);
    expect(navigate).toHaveBeenCalled();
  });

  it('cancels a pending creation on session change and resets the form for B', () => {
    params.next(convertToParamMap({}));
    fixture.detectChanges();
    fillAndSubmit();
    const previous = http.expectOne((req) => req.method === 'POST');
    session.set(provider('8', '2'));
    fixture.detectChanges();
    expect(previous.cancelled).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
    expect(form().get('name')?.value).toBe('');
  });
});
