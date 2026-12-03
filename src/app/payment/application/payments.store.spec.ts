import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IamStore } from '../../iam/application/iam.store';
import { AuthenticatedUser, Role } from '../../iam/domain/model/session.entity';
import { PaymentsStore } from './payments.store';

describe('Company payment workflow', () => {
  const session = signal<AuthenticatedUser | null>(null);
  const order = { id: 42, requestId: 10, companyId: 2, providerId: 7, fuelProductId: 4, requestedQuantity: 100, totalPrice: 500, status: 'PENDING_PAYMENT', deliveryAddress: 'Lima', scheduledDate: '2027-01-10' };
  const payment = { id: 9, orderId: 42, companyId: 2, amount: 500, status: 'PENDING', paymentMethod: 'BANK_TRANSFER', transactionReference: null, paidAt: null };
  let http: HttpTestingController;
  let store: PaymentsStore;
  function login(role: Role = 'ROLE_BUYER', companyId = '2') {
    session.set(new AuthenticatedUser({ id: '1', username: 'test', token: 'test-token', roles: [role], companyId, providerId: '7' }));
  }
  beforeEach(() => {
    login();
    TestBed.configureTestingModule({ providers: [PaymentsStore, provideHttpClient(), provideHttpClientTesting(), { provide: IamStore, useValue: { session } }] });
    http = TestBed.inject(HttpTestingController);
    spyOn(console, 'error');
    store = TestBed.inject(PaymentsStore);
  });
  afterEach(() => http.verify());
  function load(payments: object[] = [], status = 'PENDING_PAYMENT', companyId = 2) {
    http.expectOne(req => req.url.endsWith('/payments/company/2')).flush(payments);
    http.expectOne(req => req.url.endsWith('/fuel-orders/company/2')).flush([{ ...order, status, companyId }]);
  }
  it('registers once using the owned order total and real method contract', () => {
    load();
    store.register('42', 'BANK_TRANSFER'); store.register('42', 'BANK_TRANSFER');
    const post = http.expectOne(req => req.method === 'POST');
    expect(post.request.body).toEqual({ orderId: 42, companyId: 2, amount: 500, paymentMethod: 'BANK_TRANSFER' });
    post.flush(payment); load([payment]);
    store.register('42', 'BANK_TRANSFER');
    http.expectNone(req => req.method === 'POST');
  });
  it('does not finalize payment before receipt or without a real reference', () => {
    load([payment], 'DISPATCHED');
    store.complete('9', 'bank-reference');
    expect(store.canComplete(store.payments()[0])).toBeFalse();
    store.refresh(); load([payment]);
    store.complete('9', '   ');
    http.expectNone(req => req.method === 'POST');
  });
  it('completes a received order using the actual transaction reference', () => {
    load([payment]);
    store.complete('9', ' transaction-reference ');
    const post = http.expectOne(req => req.url.endsWith('/payments/9/complete'));
    expect(post.request.body).toEqual({ transactionReference: 'transaction-reference' });
    post.flush({ ...payment, status: 'COMPLETED', transactionReference: 'transaction-reference' });
    load([{ ...payment, status: 'COMPLETED' }], 'PAID');
    expect(store.payments()[0].status).toBe('COMPLETED');
  });
  it('preserves backend conflict errors and never retries a financial write', () => {
    load([payment]); store.complete('9', 'reference');
    http.expectOne(req => req.method === 'POST').flush({ message: 'Order is not pending payment' }, { status: 409, statusText: 'Conflict' });
    expect(store.error()).toContain('Order is not pending payment');
    expect(store.payments()[0].status).toBe('PENDING');
    expect(store.busy()).toBeFalse();
    http.expectNone(req => req.method === 'POST');
  });
  it('rejects foreign company responses and never queries a global list', () => {
    load([{ ...payment, companyId: 99 }]);
    expect(store.payments()).toEqual([]); expect(store.orders()).toEqual([]);
    expect(store.error()).toBe('access.denied');
    http.expectNone(() => true);
  });
  it('cancels pending reads and denies financial actions after changing to provider', () => {
    const pending = http.expectOne(req => req.url.endsWith('/payments/company/2'));
    const orders = http.expectOne(req => req.url.endsWith('/fuel-orders/company/2'));
    login('ROLE_PROVIDER'); TestBed.tick();
    expect(pending.cancelled).toBeTrue(); expect(orders.cancelled).toBeTrue();
    store.register('42', 'CASH'); store.complete('9', 'reference');
    expect(store.payments()).toEqual([]); http.expectNone(() => true);
  });
  it('does not allow old company data to initiate a write before reset effects', () => {
    load([payment]); const previousPayment = store.payments()[0]; login('ROLE_BUYER', '3');
    store.complete('9', 'reference'); store.register('42', 'CASH');
    expect(store.canComplete(previousPayment)).toBeFalse();
    expect(store.payments()).toEqual([]); expect(store.orders()).toEqual([]);
    http.expectNone(() => true);
  });
});
