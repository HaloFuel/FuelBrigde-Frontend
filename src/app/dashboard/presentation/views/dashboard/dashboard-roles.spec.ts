import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser, Role } from '../../../../iam/domain/model/session.entity';
import { Dashboard } from './dashboard';

describe('Dashboard business role metrics', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let http: HttpTestingController;
  let fixture: ComponentFixture<Dashboard>;
  function user(role: Role, id = role === 'ROLE_BUYER' ? '2' : '7') {
    return new AuthenticatedUser({ id: '100', username: 'test', token: 'test-token-' + role, roles: [role], companyId: role === 'ROLE_BUYER' ? id : '99', providerId: role === 'ROLE_PROVIDER' ? id : '98' });
  }
  const order = { id: 42, requestId: 10, companyId: 2, providerId: 7, fuelProductId: 4, equipmentId: null, requestedQuantity: 100, totalPrice: 500, status: 'PENDING', deliveryAddress: 'Lima', scheduledDate: '2027-01-10' };
  const request = { id: 10, buyerCompanyId: 2, providerId: 7, fuelProductId: 4, quantity: 100, unit: 'LITERS', deliveryDate: '2027-01-10', deliveryAddress: 'Lima', status: 'PENDING', rejectionReason: null, createdAt: '', updatedAt: '' };

  beforeEach(() => {
    session.set(user('ROLE_BUYER'));
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(), { provide: IamStore, useValue: { session } }],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Dashboard);
    spyOn(console, 'error');
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });
  afterEach(() => http.verify());

  function complete(role: Role, orders = [order], requests = [request], amount = 50, id = role === 'ROLE_BUYER' ? '2' : '7') {
    const buyer = role === 'ROLE_BUYER';
    const ordersRead = http.expectOne((req) => req.url.endsWith('/fuel-orders/' + (buyer ? 'company/' : 'provider/') + id));
    ordersRead.flush(orders);
    http.expectOne((req) => req.url.includes('/fuel-requests')).flush(requests);
    http.expectOne((req) => req.url.endsWith('/analytics/' + (buyer ? 'buyers/' : 'providers/') + id)).flush(buyer
      ? { companyId: Number(id), totalOrders: orders.length, totalSpent: amount, monthlySpending: [], completedPayments: 1, pendingPayments: 0 }
      : { providerId: Number(id), totalOrders: orders.length, totalRevenue: amount, monthlyRevenue: [], confirmedOrders: 0, cancelledOrders: 0 });
    fixture.detectChanges();
  }

  it('uses companyId and actual spending with purchase labels for buyers', () => {
    fixture.detectChanges();
    complete('ROLE_BUYER');
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('dashboard.total-purchased');
    expect(text).toContain('dashboard.purchase-trend');
    expect(text).toContain('dashboard.purchase-empty');
    expect(text).not.toContain('dashboard.selling-trend');
    expect(text).not.toContain('dashboard.chart-empty');
    expect(text).not.toContain('dashboard.total-fuel');
    expect(fixture.componentInstance.amount()).toBe(50);
    expect(fixture.componentInstance.volumes().values).toEqual([{ unit: 'LITERS', quantity: 100 }]);
    expect(fixture.componentInstance.pendingOrders()).toBe(1);
    fixture.componentInstance.goToReports();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/reporting/purchase-summary']);
  });

  it('uses providerId and revenue with sales labels for providers', () => {
    session.set(user('ROLE_PROVIDER'));
    fixture.detectChanges();
    complete('ROLE_PROVIDER', [order], [request], 75);
    expect(fixture.nativeElement.textContent).toContain('dashboard.total-fuel');
    expect(fixture.nativeElement.textContent).toContain('dashboard.selling-trend');
    expect(fixture.nativeElement.textContent).not.toContain('dashboard.purchase-trend');
    expect(fixture.componentInstance.amount()).toBe(75);
  });

  it('counts received orders in the actual pending-payment and paid states', () => {
    fixture.detectChanges();
    complete('ROLE_BUYER', [{ ...order, status: 'PENDING_PAYMENT' }, { ...order, id: 43, status: 'PAID' }]);
    expect(fixture.componentInstance.completedOrders()).toBe(2);
    expect(fixture.componentInstance.formatEta(fixture.componentInstance.orders()[0])).toBe('dashboard.completed');
  });

  it('keeps units separate, excludes cancelled orders and does not guess missing units', () => {
    fixture.detectChanges();
    complete('ROLE_BUYER', [order, { ...order, id: 43, requestId: 11, requestedQuantity: 30, status: 'DELIVERED' }, { ...order, id: 44, requestId: 12 }, { ...order, id: 45, status: 'CANCELLED' }],
      [request, { ...request, id: 11, unit: 'GALLONS' }]);
    expect(fixture.componentInstance.volumes()).toEqual({ values: [{ unit: 'LITERS', quantity: 100 }, { unit: 'GALLONS', quantity: 30 }], unknown: true });
    expect(fixture.componentInstance.completedOrders()).toBe(1);
    expect(fixture.componentInstance.activeOrders().length).toBe(2);
  });

  it('cancels old company reads and removes buyer metrics before loading provider data', () => {
    fixture.detectChanges();
    const previous = http.match(() => true);
    session.set(user('ROLE_PROVIDER'));
    fixture.detectChanges();
    expect(previous.every((req) => req.cancelled)).toBeTrue();
    expect(fixture.componentInstance.orders()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('dashboard.total-purchased');
    complete('ROLE_PROVIDER');
    expect(fixture.nativeElement.textContent).toContain('dashboard.selling-trend');
  });

  it('does not query invalid company associations', () => {
    session.set(user('ROLE_BUYER', '0'));
    fixture.detectChanges();
    http.expectNone(() => true);
    expect(fixture.nativeElement.textContent).toContain('access.invalid-company');
  });

  it('does not display results belonging to another company', () => {
    fixture.detectChanges();
    complete('ROLE_BUYER', [{ ...order, companyId: 999 }]);
    expect(fixture.componentInstance.orders()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('access.denied');
  });

  it('clears previous metrics when a later company query fails', () => {
    fixture.detectChanges();
    complete('ROLE_BUYER');
    session.set(user('ROLE_BUYER', '3'));
    fixture.detectChanges();
    const pending = http.match(() => true);
    pending[0].flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.componentInstance.amount()).toBeNull();
    expect(fixture.componentInstance.orders()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('dashboard.load-error');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
  });
});
