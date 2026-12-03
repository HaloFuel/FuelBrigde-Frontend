import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { AuthenticatedUser } from '../../../../iam/domain/model/session.entity';
import { IamStore } from '../../../../iam/application/iam.store';
import { OrderDetail } from './order-detail';

describe('Authorized buyer delivery tracking', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let fixture: ComponentFixture<OrderDetail>;
  let http: HttpTestingController;
  const order = { id: 42, requestId: 10, companyId: 2, providerId: 7, fuelProductId: 4, equipmentId: null, requestedQuantity: 100, totalPrice: 500, status: 'PENDING', deliveryAddress: 'Lima', scheduledDate: '2027-01-10' };
  const delivery = { id: 1, orderId: 42, providerId: 7, driverId: 3, vehicleId: 4, status: 'DISPATCHED', scheduledDate: '2027-01-10', dispatchedAt: '2027-01-10T10:00:00', deliveredAt: null, notes: null };
  beforeEach(() => {
    session.set(new AuthenticatedUser({ id: '1', username: 'test', token: 'test-token', roles: ['ROLE_BUYER'], companyId: '2', providerId: null }));
    TestBed.configureTestingModule({
      imports: [OrderDetail],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(),
        { provide: IamStore, useValue: { session } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '42' })), snapshot: { paramMap: convertToParamMap({ id: '42' }) } } },
      ],
    });
    spyOn(console, 'error');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrderDetail);
  });
  afterEach(() => http.verify());
  function loadOrders(companyId = 2) {
    http.match((req) => !req.url.includes('/deliveries')).forEach((req) => req.flush(req.request.url.includes('/fuel-orders') ? [{ ...order, companyId }] : []));
    fixture.detectChanges();
  }
  function tracking() { return http.expectOne((req) => req.method === 'GET' && req.url.endsWith('/deliveries/order/42')); }

  it('shows real delivery status and dates without provider fleet or dispatch actions', () => {
    loadOrders();
    tracking().flush(delivery);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('tracking.title');
    expect(fixture.nativeElement.textContent).toContain('delivery-status.dispatched');
    expect(fixture.nativeElement.textContent).not.toContain('fulfillment.vehicles');
    expect(fixture.nativeElement.textContent).not.toContain('fulfillment.drivers');
    expect(fixture.nativeElement.querySelector('input,select')).toBeNull();
    http.expectNone((req) => req.method !== 'GET');
  });
  it('never asks for delivery tracking of an order belonging to another buyer', () => {
    loadOrders(99);
    http.expectNone((req) => req.url.includes('/deliveries'));
    expect(fixture.nativeElement.textContent).toContain('order-detail.not-found');
  });
  it('rejects a delivery response belonging to a different provider', () => {
    loadOrders();
    tracking().flush({ ...delivery, providerId: 8 });
    fixture.detectChanges();
    expect(fixture.componentInstance.delivery()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('tracking.unavailable');
  });
  it('handles denied tracking without showing cached delivery data', () => {
    loadOrders();
    tracking().flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.componentInstance.delivery()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('tracking.unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('delivery-status.dispatched');
  });
});
