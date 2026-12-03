import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser } from '../../../../iam/domain/model/session.entity';
import { InventoryStore } from '../../../application/inventory.store';
import { InventoryList } from './inventory-list';

describe('Administrative stock inventory', () => {
  const session = signal<AuthenticatedUser | null>(null);
  const product = { id: 42, name: 'Own fuel', fuelType: 'DIESEL', pricePerUnit: 5, unit: 'GALLONS', availableStock: 100, capacity: 200, providerId: 7, active: false };
  let fixture: ComponentFixture<InventoryList>;
  let http: HttpTestingController;
  let store: InventoryStore;
  function provider(id = '7') {
    return new AuthenticatedUser({ id: '1', username: 'provider', token: 'test-token', roles: ['ROLE_PROVIDER'], companyId: null, providerId: id });
  }
  beforeEach(() => {
    session.set(provider());
    TestBed.configureTestingModule({ imports: [InventoryList], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(), { provide: IamStore, useValue: { session } }] });
    spyOn(console, 'error'); http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InventoryList);
    store = fixture.debugElement.injector.get(InventoryStore);
  });
  afterEach(() => http.verify());
  function read() { return http.expectOne(req => req.method === 'GET' && req.url.endsWith('/fuel-products/mine')); }
  function refresh() { fixture.nativeElement.querySelector('button').click(); fixture.detectChanges(); }

  it('uses JWT-scoped inventory and retains inactive stock instead of the active-only commercial list', () => {
    fixture.detectChanges(); read().flush([product]); fixture.detectChanges();
    expect(store.inventoryList().length).toBe(1);
    expect(store.inventoryList()[0].availableQuantity).toBe(100);
    expect(store.inventoryList()[0].unit).toBe('GALLONS');
    refresh(); read().flush([]); fixture.detectChanges();
    expect(store.inventoryList()).toEqual([]);
    http.expectNone(req => req.url.includes('/provider/'));
  });
  it('clears cached stock and stops at 403 without a commercial fallback', () => {
    fixture.detectChanges(); read().flush([product]); fixture.detectChanges();
    refresh(); expect(store.inventoryList()).toEqual([]);
    read().flush(null, { status: 403, statusText: 'Forbidden' }); fixture.detectChanges();
    expect(store.inventoryList()).toEqual([]); expect(store.error()).toBeTruthy();
    http.expectNone(() => true);
  });
  it('rejects foreign responses rather than filtering them into an apparently valid inventory', () => {
    fixture.detectChanges(); read().flush([{ ...product, providerId: 8 }]);
    expect(store.inventoryList()).toEqual([]); expect(store.error()).toBe('inventory-access.foreign-products');
  });
  it('cancels previous stock reads when the provider changes and clears on logout', () => {
    fixture.detectChanges(); const previous = read();
    session.set(provider('8')); fixture.detectChanges();
    expect(previous.cancelled).toBeTrue(); read().flush([]);
    session.set(null); fixture.detectChanges();
    expect(store.inventoryList()).toEqual([]); http.expectNone(() => true);
  });
  it('does not issue administrative requests for buyers or another provider ID', () => {
    session.set(new AuthenticatedUser({ id: '2', username: 'buyer', token: 'test-token', roles: ['ROLE_BUYER'], companyId: '2', providerId: '7' }));
    fixture.detectChanges(); expect(store.error()).toBe('inventory-access.invalid-provider');
    session.set(provider()); fixture.detectChanges(); read().flush([]);
    store.loadInventoryByProvider('8');
    expect(store.inventoryList()).toEqual([]); http.expectNone(() => true);
  });
  it('updates owned stock through the existing write contract', () => {
    fixture.detectChanges(); read().flush([product]); fixture.detectChanges();
    spyOn(window, 'prompt').and.returnValue('80');
    const edit = fixture.nativeElement.querySelector('td button') as HTMLButtonElement;
    edit.click();
    const post = http.expectOne(req => req.method === 'POST' && req.url.endsWith('/fuel-products/42/update-stock'));
    expect(post.request.body).toEqual({ newStock: 80 }); post.flush({ ...product, availableStock: 80 });
    expect(store.inventoryList()[0].availableQuantity).toBe(80);
  });
});
