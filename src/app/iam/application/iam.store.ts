import { Injectable, signal, computed, inject } from '@angular/core';
import { IamApi } from '../infrastructure/iam-api';
import { SessionStorage } from '../infrastructure/session-storage';
import { AuthenticatedUser, Role, SignUpPayload } from '../domain/model/session.entity';
import {
  BuyerCompanyResource,
  CreateBuyerCompanyRequest,
  CreateProviderCompanyRequest,
  ProviderCompanyResource,
} from '../infrastructure/iam-response';

/**
 * @summary Store para gestión de estado del BC IAM.
 * @remarks Maneja la sesión autenticada usando signals, igual que
 * InventoryStore y FulfillmentStore. Hidrata el estado inicial desde
 * localStorage para que un refresh de página no cierre la sesión.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class IamStore {
  private readonly api = inject(IamApi);

  // ── State ────────────────────────────────────────────────────────────────
  private readonly _session = signal<AuthenticatedUser | null>(SessionStorage.load());
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  // ── Company directory state (para el registro: unirse o crear empresa) ────
  private readonly _buyerCompanies = signal<BuyerCompanyResource[]>([]);
  private readonly _providerCompanies = signal<ProviderCompanyResource[]>([]);
  private readonly _isLoadingCompanies = signal<boolean>(false);
  private readonly _companyError = signal<string | null>(null);

  // ── Selectors (readonly) ─────────────────────────────────────────────────
  readonly session = this._session.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly isAuthenticated = computed(() => this._session() !== null);
  readonly buyerCompanies = this._buyerCompanies.asReadonly();
  readonly providerCompanies = this._providerCompanies.asReadonly();
  readonly isLoadingCompanies = this._isLoadingCompanies.asReadonly();
  readonly companyError = this._companyError.asReadonly();
  /** Empresa proveedora del usuario conectado (null si no tiene). */
  readonly providerId = computed(() => this._session()?.providerId ?? null);
  /** Empresa compradora del usuario conectado (null si no tiene). */
  readonly companyId = computed(() => this._session()?.companyId ?? null);

  signIn(username: string, password: string, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set(null);
    this.api.signIn(username, password).subscribe({
      next: (user: AuthenticatedUser) => {
        SessionStorage.save(user);
        this._session.set(user);
        this._isLoading.set(false);
        onSuccess?.();
      },
      error: (err: Error) => {
        this._error.set(err.message);
        this._isLoading.set(false);
      },
    });
  }

  signUp(
    username: string,
    password: string,
    role: Role,
    companyId: number | null,
    providerId: number | null,
    onSuccess?: () => void,
  ): void {
    this._isLoading.set(true);
    this._error.set(null);
    const payload: SignUpPayload = {
      username,
      password,
      roles: [role],
      companyId,
      providerId,
    };
    this.api.signUp(payload).subscribe({
      next: () => {
        // El backend no devuelve token en sign-up, así que hacemos
        // sign-in inmediatamente después para obtener la sesión.
        this.signIn(username, password, onSuccess);
      },
      error: (err: Error) => {
        this._error.set(err.message);
        this._isLoading.set(false);
      },
    });
  }

  /**
   * Carga las empresas compradoras existentes para el selector de "unirme a
   * una empresa existente" del registro. Público en el backend: no requiere
   * sesión (el usuario todavía no tiene una en ese momento).
   */
  loadBuyerCompanies(): void {
    this._isLoadingCompanies.set(true);
    this._companyError.set(null);
    this.api.getBuyerCompanies().subscribe({
      next: (companies) => {
        this._buyerCompanies.set(companies);
        this._isLoadingCompanies.set(false);
      },
      error: (err: Error) => {
        this._companyError.set(err.message);
        this._isLoadingCompanies.set(false);
      },
    });
  }

  /** Equivalente a loadBuyerCompanies para empresas proveedoras. */
  loadProviderCompanies(): void {
    this._isLoadingCompanies.set(true);
    this._companyError.set(null);
    this.api.getProviderCompanies().subscribe({
      next: (companies) => {
        this._providerCompanies.set(companies);
        this._isLoadingCompanies.set(false);
      },
      error: (err: Error) => {
        this._companyError.set(err.message);
        this._isLoadingCompanies.set(false);
      },
    });
  }

  /**
   * Registra una empresa compradora nueva (POST /buyer-companies, público) y
   * entrega su id a onSuccess para continuar con el sign-up.
   */
  createBuyerCompany(payload: CreateBuyerCompanyRequest, onSuccess: (companyId: number) => void): void {
    this._isLoadingCompanies.set(true);
    this._companyError.set(null);
    this.api.createBuyerCompany(payload).subscribe({
      next: (company) => {
        this._isLoadingCompanies.set(false);
        onSuccess(company.id);
      },
      error: (err: Error) => {
        this._companyError.set(err.message);
        this._isLoadingCompanies.set(false);
      },
    });
  }

  /** Equivalente a createBuyerCompany para empresas proveedoras (POST /provider-companies). */
  createProviderCompany(payload: CreateProviderCompanyRequest, onSuccess: (providerId: number) => void): void {
    this._isLoadingCompanies.set(true);
    this._companyError.set(null);
    this.api.createProviderCompany(payload).subscribe({
      next: (company) => {
        this._isLoadingCompanies.set(false);
        onSuccess(company.id);
      },
      error: (err: Error) => {
        this._companyError.set(err.message);
        this._isLoadingCompanies.set(false);
      },
    });
  }

  clearCompanyError(): void {
    this._companyError.set(null);
  }

  /**
   * Revoca el token en el backend y luego borra la sesión local. La sesión local se
   * borra aunque la revocación falle (por ejemplo, si el servidor no responde).
   */
  signOut(): void {
    const clearLocalSession = () => {
      SessionStorage.clear();
      this._session.set(null);
    };
    if (!this._session()) {
      clearLocalSession();
      return;
    }
    this.api.signOut().subscribe({ next: clearLocalSession, error: clearLocalSession });
  }

  clearError(): void {
    this._error.set(null);
  }
}
