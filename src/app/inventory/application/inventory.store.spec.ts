import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { InventoryStore } from './inventory.store';
import { IamStore } from '../../iam/application/iam.store';
import { AuthenticatedUser } from '../../iam/domain/model/session.entity';

describe('InventoryStore authorization retries', () => {
  let store: InventoryStore;
  let http: HttpTestingController;
  const payload = {
    name: 'Diesel', type: 'DIESEL', description: '', pricePerLiter: 5,
    unit: 'LITERS', availableStock: 100, capacity: 200, providerId: '7',
  };

  beforeEach(() => {
    const session = new AuthenticatedUser({ id: '1', username: 'provider', token: 'test-token', roles: ['ROLE_PROVIDER'], companyId: null, providerId: '7' });
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: IamStore, useValue: { session: () => session } }] });
    store = TestBed.inject(InventoryStore);
    http = TestBed.inject(HttpTestingController);
    spyOn(console, 'error');
  });

  afterEach(() => http.verify());

  const operations: { name: string; execute: (store: InventoryStore) => void }[] = [
    { name: 'all products', execute: (store) => store.loadAllProducts() },
    { name: 'provider products', execute: (store) => store.loadProductsByProvider('7') },
    { name: 'product details', execute: (store) => store.loadProductById('42') },
    { name: 'product creation', execute: (store) => store.createProduct(payload) },
    { name: 'product update', execute: (store) => store.updateProduct('42', { ...payload, isActive: true }) },
    { name: 'product deletion', execute: (store) => store.deleteProduct('42') },
    { name: 'provider inventory', execute: (store) => store.loadInventoryByProvider('7') },
    { name: 'stock update', execute: (store) => store.updateStock('42', 10) },
  ];

  for (const operation of operations) {
    it(`does not retry 403 for ${operation.name}, including backend error details`, () => {
      operation.execute(store);
      http.expectOne(() => true).flush(
        { details: 'Insufficient permissions' }, { status: 403, statusText: 'Forbidden' },
      );
      http.expectNone(() => true);
      expect(store.isLoading()).toBeFalse();
      expect(store.error()).toContain('Insufficient permissions');
    });
  }

  it('preserves two retries for transient failures and can recover', () => {
    store.loadAllProducts();
    for (let attempt = 0; attempt < 2; attempt++) {
      http.expectOne(() => true).flush(null, { status: 503, statusText: 'Service Unavailable' });
      expect(store.isLoading()).toBeTrue();
      expect(store.error()).toBeNull();
    }
    http.expectOne(() => true).flush([]);
    expect(store.isLoading()).toBeFalse();
    expect(store.error()).toBeNull();
    expect(store.productLoadErrorStatus()).toBeNull();
  });

  it('stops at 403 even after a transient failure and preserves its status', () => {
    store.loadAllProducts();
    http.expectOne(() => true).flush(null, { status: 500, statusText: 'Server Error' });
    http.expectOne(() => true).flush(null, { status: 403, statusText: 'Forbidden' });
    http.expectNone(() => true);
    expect(store.productLoadErrorStatus()).toBe(403);
    expect(store.isLoading()).toBeFalse();
  });
});
