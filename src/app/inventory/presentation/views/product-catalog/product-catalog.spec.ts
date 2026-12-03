import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { InventoryStore } from '../../../application/inventory.store';
import { ProductResource } from '../../../infrastructure/product-response';
import { ProductCatalog } from './product-catalog';
import { provideRouter } from '@angular/router';

describe('ProductCatalog request states', () => {
  let fixture: ComponentFixture<ProductCatalog>;
  let http: HttpTestingController;
  const product: ProductResource = {
    id: 42, name: 'Diesel per gallon', fuelType: 'DIESEL', pricePerUnit: 5,
    unit: 'GALLONS', availableStock: 100, capacity: 200, providerId: 7, active: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProductCatalog],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideTranslateService(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    spyOn(console, 'error');
    fixture = TestBed.createComponent(ProductCatalog);
  });

  afterEach(() => http.verify());

  function request() {
    return http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/fuel-products'));
  }

  function refresh() {
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  function expectOnlyLoading(label: string) {
    const view: HTMLElement = fixture.nativeElement;
    expect(view.querySelector('mat-spinner')).not.toBeNull();
    expect(view.textContent).toContain(label);
    expect(view.querySelector('table')).toBeNull();
    expect(view.querySelector('[role="alert"]')).toBeNull();
    expect(view.textContent).not.toContain('product-catalog.empty');
    expect(view.textContent).not.toContain(product.name);
    expect(view.querySelector('button')?.disabled).toBeTrue();
  }

  function expectOnlyError(message: string) {
    const view: HTMLElement = fixture.nativeElement;
    expect(view.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect(view.querySelector('mat-spinner')).toBeNull();
    expect(view.querySelector('table')).toBeNull();
    expect(view.textContent).not.toContain('product-catalog.empty');
    expect(view.textContent).not.toContain(product.name);
    expect(view.querySelector('button')?.disabled).toBeFalse();
  }

  function failTransientRequest() {
    for (let attempt = 0; attempt < 3; attempt++) {
      request().flush({ message: 'Service unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    }
    fixture.detectChanges();
    http.expectNone(() => true);
  }

  it('shows initial loading without an empty catalog or stale products', () => {
    fixture.detectChanges();
    expectOnlyLoading('product-catalog.loading');
    request().flush([]);
  });

  for (const products of [[], [{ ...product, active: false }]]) {
    it(`shows empty only after a successful query with ${products.length} inactive products`, () => {
      fixture.detectChanges();
      request().flush(products);
      fixture.detectChanges();
      const view: HTMLElement = fixture.nativeElement;
      expect(view.textContent).toContain('product-catalog.empty');
      expect(view.textContent).not.toContain(product.name);
      expect(view.querySelector('mat-spinner')).toBeNull();
      expect(view.querySelector('[role="alert"]')).toBeNull();
    });
  }

  it('renders active products with their original price and unit', () => {
    fixture.detectChanges();
    request().flush([product, { ...product, id: 43, name: 'Inactive fuel', active: false }]);
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    expect(view.querySelector('table')).not.toBeNull();
    expect(view.textContent).toContain(product.name);
    expect(view.textContent).toContain('S/ 5.00');
    expect(view.textContent).toContain('unit.gallons');
    expect(view.textContent).not.toContain('Inactive fuel');
    expect(view.textContent).not.toContain('product-catalog.empty');
    expect(view.querySelector('mat-spinner')).toBeNull();
    expect(view.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows updating while hiding previous results until the refresh succeeds', () => {
    fixture.detectChanges();
    request().flush([product]);
    fixture.detectChanges();
    refresh();
    expectOnlyLoading('product-catalog.updating');
    request().flush([{ ...product, name: 'Updated fuel' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Updated fuel');
    expect(fixture.nativeElement.textContent).not.toContain(product.name);
  });

  it('shows a failed HTTP query without loading or empty messages', () => {
    fixture.detectChanges();
    failTransientRequest();
    expectOnlyError('Service unavailable');
  });

  it('hides previous results when a query fails after a successful load', () => {
    fixture.detectChanges();
    request().flush([product]);
    fixture.detectChanges();
    refresh();
    failTransientRequest();
    expectOnlyError('Service unavailable');
  });

  it('shows access denied after 403 without rendering cached products or retrying', () => {
    fixture.detectChanges();
    request().flush([product]);
    fixture.detectChanges();
    refresh();
    request().flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expectOnlyError('product-catalog.access-denied');
    http.expectNone(() => true);
  });

  it('recovers after a denied query and clears the error during retry and success', () => {
    fixture.detectChanges();
    request().flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expectOnlyError('product-catalog.access-denied');
    refresh();
    expectOnlyLoading('product-catalog.updating');
    request().flush([product]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(product.name);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('isolates catalog results and failures from the provider administrative store', () => {
    const administrativeStore = TestBed.inject(InventoryStore);
    administrativeStore.loadAllProducts();
    request().flush([product]);
    fixture.detectChanges();
    expectOnlyLoading('product-catalog.loading');
    request().flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expectOnlyError('product-catalog.access-denied');
    expect(administrativeStore.productList().map((item) => item.id)).toEqual(['42']);
    expect(administrativeStore.error()).toBeNull();
    expect(administrativeStore.isLoading()).toBeFalse();
  });
});
