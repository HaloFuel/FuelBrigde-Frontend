import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser, Role } from '../../../../iam/domain/model/session.entity';
import { Layout } from './layout';

describe('Layout inventory permissions', () => {
  const session = signal<AuthenticatedUser | null>(null);

  beforeEach(() => {
    session.set(null);
    TestBed.configureTestingModule({
      imports: [Layout],
      providers: [
        provideRouter([]), provideTranslateService(),
        { provide: IamStore, useValue: { session } },
      ],
    });
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
  });

  function setRoles(roles: Role[]) {
    session.set(new AuthenticatedUser({
      id: '1', username: 'test', token: 'test-token', roles,
      companyId: roles.includes('ROLE_BUYER') ? '2' : null, providerId: roles.includes('ROLE_PROVIDER') ? '7' : null,
    }));
  }

  it('hides Inventory and its secondary links before session initialization and for buyers', () => {
    const fixture = TestBed.createComponent(Layout);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('nav.inventory');
    expect(fixture.nativeElement.textContent).not.toContain('inventory.add-product');

    setRoles(['ROLE_BUYER']);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('nav.catalog');
    expect(text).not.toContain('nav.inventory');
    expect(text).not.toContain('inventory.add-product');
    expect(text).not.toContain('inventory.product-inventory');
    expect(text).not.toContain('nav.fulfillment');
    expect(text).not.toContain('fulfillment.vehicles');
    expect(text).not.toContain('fulfillment.drivers');
    expect(text).not.toContain('fulfillment.dispatch');
    expect(text).not.toContain('reporting.client-portfolio');
    expect(text).toContain('ordering.create-request');
    expect(text).toContain('nav.purchase-reports');
  });

  it('retains provider inventory and other existing navigation', () => {
    setRoles(['ROLE_PROVIDER']);
    const fixture = TestBed.createComponent(Layout);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('nav.inventory');
    expect(text).toContain('inventory.add-product');
    expect(text).not.toContain('nav.catalog');
    expect(text).not.toContain('ordering.create-request');
    for (const label of ['nav.dashboard', 'nav.ordering', 'nav.fulfillment', 'nav.reports']) {
      expect(text).toContain(label);
    }
  });

  it('reacts to session changes and denies empty or unknown roles', () => {
    setRoles(['ROLE_PROVIDER']);
    const fixture = TestBed.createComponent(Layout);
    fixture.detectChanges();
    for (const roles of [[], ['UNKNOWN'] as unknown as Role[]]) {
      setRoles(roles);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).not.toContain('nav.inventory');
      expect(fixture.nativeElement.textContent).not.toContain('nav.catalog');
    }
    session.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('inventory.add-product');
  });
});
