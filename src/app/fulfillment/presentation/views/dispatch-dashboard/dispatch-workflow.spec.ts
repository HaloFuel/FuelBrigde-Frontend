import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser } from '../../../../iam/domain/model/session.entity';
import { DispatchDashboard } from './dispatch-dashboard';

describe('Provider assignment and dispatch', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let http: HttpTestingController;
  let fixture: ComponentFixture<DispatchDashboard>;
  const vehicle = { id: 4, providerId: 7, licensePlate: 'ABC123', brand: 'Truck', model: 'Model', capacity: 200, unit: 'LITERS', status: 'AVAILABLE' };
  const driver = { id: 3, providerId: 7, firstName: 'Driver', lastName: 'Test', licenseNumber: '12345678', phoneNumber: '999999999', email: 'driver@example.invalid', status: 'AVAILABLE' };
  const order = { id: 42, requestId: 10, companyId: 2, providerId: 7, fuelProductId: 4, requestedQuantity: 100, totalPrice: 500, status: 'PENDING', deliveryAddress: 'Lima', scheduledDate: '2027-01-10' };
  const request = { id: 10, buyerCompanyId: 2, providerId: 7, fuelProductId: 4, quantity: 100, unit: 'LITERS', status: 'APPROVED', deliveryDate: '2027-01-10', deliveryAddress: 'Lima' };
  const delivery = { id: 1, orderId: 42, providerId: 7, driverId: 3, vehicleId: 4, status: 'DISPATCHED', scheduledDate: '2027-01-10', dispatchedAt: '2027-01-10T10:00:00', deliveredAt: null, notes: null };
  beforeEach(() => {
    session.set(new AuthenticatedUser({ id: '1', username: 'test', token: 'test-token', roles: ['ROLE_PROVIDER'], companyId: null, providerId: '7' }));
    TestBed.configureTestingModule({ imports: [DispatchDashboard], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(), { provide: IamStore, useValue: { session, providerId: () => session()?.providerId } }] });
    spyOn(console, 'error'); http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DispatchDashboard); fixture.detectChanges();
  });
  afterEach(() => http.verify());
  function load(unit = 'LITERS', capacity = 200) {
    http.match(req => req.method === 'GET').forEach(req => {
      const url = req.request.url;
      req.flush(url.includes('/fuel-orders') ? [order] : url.includes('/fuel-requests') ? [request] : url.includes('/vehicles') ? [{ ...vehicle, unit, capacity }] : url.includes('/drivers') ? [driver] : []);
    });
    fixture.detectChanges();
    Object.assign(fixture.componentInstance, { orderId: '42', vehicleId: '4', driverId: '3', scheduledDate: '2027-01-10' });
  }
  it('uses the saga once and never separately dispatches an already dispatched delivery', () => {
    load(); fixture.componentInstance.assign(); fixture.componentInstance.assign();
    const post = http.expectOne(req => req.method === 'POST');
    expect(post.request.url).toContain('/deliveries');
    expect(post.request.body).toEqual({ orderId: 42, providerId: 7, driverId: 3, vehicleId: 4, scheduledDate: '2027-01-10', notes: undefined });
    post.flush(delivery);
    http.match(req => req.method === 'GET').forEach(req => req.flush([]));
    expect(fixture.componentInstance.scheduling()).toBeFalse();
    http.expectNone(req => req.method === 'POST');
  });
  for (const [unit, capacity] of [['GALLONS', 200], ['LITERS', 50], ['', 200]] as const) {
    it(`rejects incompatible vehicle capacity ${capacity} ${unit} without converting`, () => {
      load(unit, capacity); fixture.componentInstance.assign();
      expect(fixture.componentInstance.assignmentError()).toBe('mvp.capacity-unit');
      http.expectNone(req => req.method === 'POST');
    });
  }
  it('keeps the backend stock conflict visible and allows a deliberate retry', () => {
    load(); fixture.componentInstance.assign();
    http.expectOne(req => req.method === 'POST').flush({ message: 'Insufficient stock' }, { status: 409, statusText: 'Conflict' });
    expect(fixture.componentInstance.scheduling()).toBeFalse();
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Insufficient stock');
    http.expectNone(req => req.method === 'POST');
  });
  it('denies assignment after switching roles even before session reset', () => {
    load(); session.set(new AuthenticatedUser({ id: '2', username: 'buyer', token: 'test-buyer-token', roles: ['ROLE_BUYER'], companyId: '2', providerId: null }));
    fixture.componentInstance.assign(); http.expectNone(req => req.method === 'POST');
    expect(fixture.componentInstance.scheduling()).toBeFalse();
  });
});
