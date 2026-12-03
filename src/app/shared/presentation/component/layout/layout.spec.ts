import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
  });

  function setRoles(roles: Role[]) {
    session.set(new AuthenticatedUser({
      id: '1', username: 'test', token: 'test-token', roles,
      companyId: null, providerId: null,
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
  });

  it('retains provider inventory and other existing navigation', () => {
    setRoles(['ROLE_PROVIDER']);
    const fixture = TestBed.createComponent(Layout);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('nav.inventory');
    expect(text).toContain('inventory.add-product');
    expect(text).not.toContain('nav.catalog');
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
