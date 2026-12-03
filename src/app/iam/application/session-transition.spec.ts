import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IamStore } from './iam.store';
import { AuthenticatedUser } from '../domain/model/session.entity';
import { SessionStorage } from '../infrastructure/session-storage';
import { authInterceptor } from '../infrastructure/auth.interceptor';

describe('Logout and subsequent login isolation', () => {
  let saved: string | null;
  let http: HttpTestingController;
  let store: IamStore;
  const oldUser = new AuthenticatedUser({ id: '1', username: 'provider', token: 'old-test-token', roles: ['ROLE_PROVIDER'], companyId: null, providerId: '7' });
  beforeEach(() => {
    saved = localStorage.getItem('fuelbridge.session'); SessionStorage.save(oldUser);
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()] });
    spyOn(console, 'error'); http = TestBed.inject(HttpTestingController); store = TestBed.inject(IamStore);
  });
  afterEach(() => {
    http.verify();
    if (saved === null) SessionStorage.clear(); else localStorage.setItem('fuelbridge.session', saved);
  });
  function login() {
    store.signIn('buyer', 'test-only-password');
    const signIn = http.expectOne(req => req.url.endsWith('/authentication/sign-in'));
    expect(signIn.request.headers.has('Authorization')).toBeFalse();
    signIn.flush({ id: 2, username: 'buyer', token: 'new-test-token' });
    const user = http.expectOne(req => req.url.endsWith('/users/2'));
    expect(user.request.headers.get('Authorization')).toBe('Bearer new-test-token');
    user.flush({ id: 2, username: 'buyer', roles: ['ROLE_BUYER'], companyId: 2, providerId: null });
  }
  it('uses the newly issued token for user details even with an older stored session', () => {
    login(); expect(store.session()?.companyId).toBe('2'); expect(SessionStorage.getToken()).toBe('new-test-token');
  });
  for (const failed of [false, true]) {
    it(`clears immediately and preserves a new login after late logout ${failed ? 'failure' : 'success'}`, () => {
      store.signOut();
      expect(store.session()).toBeNull(); expect(SessionStorage.load()).toBeNull();
      const logout = http.expectOne(req => req.url.endsWith('/authentication/sign-out'));
      expect(logout.request.headers.get('Authorization')).toBe('Bearer old-test-token');
      login();
      if (failed) logout.flush(null, { status: 503, statusText: 'Unavailable' }); else logout.flush(null);
      expect(store.session()?.id).toBe('2'); expect(SessionStorage.getToken()).toBe('new-test-token');
    });
  }
});
