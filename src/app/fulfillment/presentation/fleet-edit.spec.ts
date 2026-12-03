import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { IamStore } from '../../iam/application/iam.store';
import { AuthenticatedUser } from '../../iam/domain/model/session.entity';
import { DriverForm } from './views/driver-form/driver-form';
import { VehicleForm } from './views/vehicle-form/vehicle-form';

describe('Fleet edit loading', () => {
  const session = signal<AuthenticatedUser | null>(null);
  let http: HttpTestingController;
  beforeEach(() => {
    jasmine.clock().install();
    session.set(new AuthenticatedUser({ id: '1', username: 'provider', token: 'test-token', roles: ['ROLE_PROVIDER'], companyId: null, providerId: '7' }));
    TestBed.configureTestingModule({ imports: [DriverForm, VehicleForm], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideTranslateService(),
      { provide: IamStore, useValue: { session, providerId: () => '7' } },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }) } } },
    ] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { try { http.verify(); } finally { jasmine.clock().uninstall(); } });
  it('populates a driver when the server response takes longer than 500ms', () => {
    const fixture = TestBed.createComponent(DriverForm); fixture.detectChanges(); jasmine.clock().tick(1000);
    http.expectOne(req => req.url.endsWith('/drivers/3')).flush({ id: 3, providerId: 7, firstName: 'Driver', lastName: 'Test', licenseNumber: '12345678', phoneNumber: '999999999', email: 'driver@example.invalid', status: 'ASSIGNED' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[formControlName="firstName"]').value).toBe('Driver');
    expect(fixture.nativeElement.querySelector('[formControlName="licenseNumber"]').value).toBe('12345678');
  });
  it('populates a vehicle after a slow response and keeps its actual capacity', () => {
    const fixture = TestBed.createComponent(VehicleForm); fixture.detectChanges(); jasmine.clock().tick(1000);
    http.expectOne(req => req.url.endsWith('/vehicles/3')).flush({ id: 3, providerId: 7, licensePlate: 'ABC123', brand: 'Truck', model: 'Model', capacity: 250, unit: 'GALLONS', status: 'IN_ROUTE' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[formControlName="licensePlate"]').value).toBe('ABC123');
    expect(fixture.nativeElement.querySelector('[formControlName="capacity"]').value).toBe('250');
  });
});
