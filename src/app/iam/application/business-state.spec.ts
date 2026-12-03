import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IamStore } from './iam.store';
import { AuthenticatedUser, Role } from '../domain/model/session.entity';
import { OrderingStore } from '../../ordering/application/ordering.store';
import { FulfillmentStore } from '../../fulfillment/application/fulfillment.store';
import { ReportingStore } from '../../reporting/application/reporting.store';
import { NotificationStore } from '../../notification/application/notification.store';
import { Request } from '../../ordering/domain/model/request.entity';

describe('Business operation permissions and session state', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let http: HttpTestingController;
  const request = new Request({ id: '10', clientId: '2', providerId: '7', productId: '4', quantity: 100, unit: 'LITERS', desiredDeliveryDate: '2027-01-10', deliveryAddress: 'Lima', status: 'PENDING', rejectionReason: null, createdAt: '', updatedAt: '' });
  function login(role: Role, id = role === 'ROLE_BUYER' ? '2' : '7') {
    session.set(new AuthenticatedUser({ id: '1', username: 'test', token: 'test-token-' + id, roles: [role], companyId: role === 'ROLE_BUYER' ? id : null, providerId: role === 'ROLE_PROVIDER' ? id : null }));
  }
  beforeEach(() => {
    login('ROLE_BUYER');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: IamStore, useValue: { session } }] });
    http = TestBed.inject(HttpTestingController);
    spyOn(console, 'error');
  });
  afterEach(() => http.verify());
  function flushOrdering() {
    http.match((req) => req.method === 'GET').forEach((req) => req.flush([]));
  }

  it('does not let a buyer approve or reject provider requests', () => {
    const store = TestBed.inject(OrderingStore);
    flushOrdering();
    store.acceptRequest(request);
    store.rejectRequest('10', 'Not allowed');
    store.confirmOrder('42');
    http.expectNone(() => true);
  });
  it('does not let providers create purchase requests', () => {
    login('ROLE_PROVIDER');
    const store = TestBed.inject(OrderingStore);
    flushOrdering();
    store.addRequest(request);
    http.expectNone(() => true);
  });
  it('does not let buyers request fleet, dispatch, or sales/client reports', () => {
    const fleet = TestBed.inject(FulfillmentStore);
    const reporting = TestBed.inject(ReportingStore);
    fleet.loadVehiclesByProvider('7'); fleet.loadDriversByProvider('7'); fleet.loadDeliveriesByProvider('7');
    fleet.loadVehicleById('1'); fleet.loadDriverById('1'); fleet.dispatchDelivery('1');
    reporting.loadClientPortfolio('7'); reporting.loadProviderAnalytics('7'); reporting.loadFulfillmentMetrics('7');
    http.expectNone(() => true);
  });
  it('does not issue provider queries for a missing or different company association', () => {
    login('ROLE_PROVIDER', '0');
    const fleet = TestBed.inject(FulfillmentStore);
    const reporting = TestBed.inject(ReportingStore);
    fleet.loadVehiclesByProvider('0'); reporting.loadProviderAnalytics('0');
    login('ROLE_PROVIDER');
    fleet.loadVehiclesByProvider('8'); reporting.loadProviderAnalytics('8');
    http.expectNone(() => true);
  });
  it('cancels old fleet requests and removes cached data on a provider-to-buyer change', () => {
    login('ROLE_PROVIDER');
    const store = TestBed.inject(FulfillmentStore);
    store.loadVehiclesByProvider('7');
    http.expectOne((req) => req.url.includes('/vehicles')).flush([{ id: 1, providerId: 7, licensePlate: 'ABC123', brand: 'Truck', model: 'Model', capacity: 100, unit: 'LITERS', status: 'AVAILABLE' }]);
    expect(store.vehicleList().length).toBe(1);
    store.loadDriversByProvider('7');
    const pending = http.expectOne((req) => req.url.includes('/drivers'));
    login('ROLE_BUYER');
    expect(store.vehicleList()).toEqual([]);
    TestBed.tick();
    expect(pending.cancelled).toBeTrue();
    expect(store.vehicleList()).toEqual([]);
    expect(store.selectedVehicle()).toBeNull();
  });
  it('discards late report errors and data before the session-reset effect executes', () => {
    login('ROLE_PROVIDER');
    const store = TestBed.inject(ReportingStore);
    store.loadProviderAnalytics('7');
    const pending = http.expectOne((req) => req.url.includes('/analytics/providers/7'));
    login('ROLE_BUYER');
    pending.flush(null, { status: 503, statusText: 'Service unavailable' });
    http.expectNone(() => true);
    TestBed.tick();
    expect(store.providerAnalytics()).toBeNull();
    expect(store.totalRevenue()).toBe(0);
  });
  it('invalidates populated sales metrics immediately when the role changes', () => {
    login('ROLE_PROVIDER');
    const store = TestBed.inject(ReportingStore);
    store.loadProviderAnalytics('7');
    http.expectOne((req) => req.url.includes('/analytics/providers/7')).flush({ providerId: 7, totalOrders: 1, confirmedOrders: 1, cancelledOrders: 0, totalRevenue: 500, monthlyRevenue: [] });
    expect(store.totalRevenue()).toBe(500);
    login('ROLE_BUYER');
    expect(store.providerAnalytics()).toBeNull();
    expect(store.totalRevenue()).toBe(0);
    TestBed.tick();
  });
  it('preserves provider reads with the correct ID and rejects foreign resource responses', () => {
    login('ROLE_PROVIDER');
    const store = TestBed.inject(FulfillmentStore);
    store.loadVehiclesByProvider('7');
    http.expectOne((req) => req.url.includes('providerId=7')).flush([{ id: 1, providerId: 8, licensePlate: 'OTHER', brand: 'Truck', model: 'Model', capacity: 100, unit: 'LITERS', status: 'AVAILABLE' }]);
    expect(store.vehicleList()).toEqual([]);
    expect(store.error()).toBeTruthy();
  });
  it('keeps notifications for the current user and clears them on logout', () => {
    const store = TestBed.inject(NotificationStore);
    store.loadNotificationsByUser('1');
    http.expectOne((req) => req.url.endsWith('/notifications/user/1')).flush([{ id: 1, userId: 1, referenceId: null, type: 'GENERAL', message: 'Own notification', read: false, createdAt: '' }]);
    expect(store.notificationList().length).toBe(1);
    session.set(null);
    expect(store.notificationList()).toEqual([]);
    TestBed.tick();
    store.loadNotificationsByUser('1');
    http.expectNone(() => true);
  });
});
