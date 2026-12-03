import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import { IamStore } from '../../../application/iam.store';
import { Role } from '../../../domain/model/session.entity';
import { CreateBuyerCompanyRequest, CreateProviderCompanyRequest } from '../../../infrastructure/iam-response';

type Mode = 'login' | 'register';
type CompanyMode = 'existing' | 'new';

/**
 * @summary Pantalla combinada de inicio de sesión y registro.
 * @remarks Un solo componente con dos modos porque comparten el mismo
 * formulario base (usuario/contraseña); registro agrega la selección de rol
 * y, para la empresa, dos caminos: unirse a una ya registrada (GET público
 * /buyer-companies o /provider-companies) o registrar una nueva (POST público
 * en el mismo recurso) antes de completar el sign-up con el id resultante.
 * Al registrarse, el store hace sign-up y luego sign-in automático para que
 * el usuario quede logueado sin un paso extra.
 * @Diego FuelBridge Platform
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatButtonToggleModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly store = inject(IamStore);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  constructor() {
    // IamStore es un singleton (providedIn: 'root') que vive durante toda la
    // sesión de la SPA: si un intento anterior falló y el usuario navegó a
    // otra pantalla sin recargar la página, el error quedaba en el store y
    // esta vista lo mostraba de nuevo sin que hubiera un submit real aquí.
    this.store.clearError();
    this.store.clearCompanyError();
  }

  readonly mode = signal<Mode>('login');
  readonly selectedRole = signal<Role>('ROLE_BUYER');
  readonly companyMode = signal<CompanyMode>('existing');
  readonly selectedCompanyId = signal<number | null>(null);
  readonly hidePassword = signal(true);
  readonly companySelectionError = signal<string | null>(null);

  readonly isLoading = this.store.isLoading;
  readonly error = this.store.error;
  readonly isLoadingCompanies = this.store.isLoadingCompanies;
  readonly companyError = this.store.companyError;

  readonly isRegisterMode = computed(() => this.mode() === 'register');
  readonly isBuyer = computed(() => this.selectedRole() === 'ROLE_BUYER');
  readonly isJoiningExisting = computed(() => this.companyMode() === 'existing');
  readonly existingCompanies = computed(() =>
    this.isBuyer() ? this.store.buyerCompanies() : this.store.providerCompanies(),
  );

  protected readonly sectors = [
    { value: 'Transport', label: 'client-portfolio.sectors.transport' },
    { value: 'Mining', label: 'client-portfolio.sectors.mining' },
    { value: 'Construction', label: 'client-portfolio.sectors.construction' },
    { value: 'Maritime', label: 'client-portfolio.sectors.maritime' },
    { value: 'Logistics', label: 'client-portfolio.sectors.logistics' },
  ];

  protected readonly fuelTypes = [
    { value: 'DIESEL', label: 'fuel-type.diesel' },
    { value: 'GASOLINE_90', label: 'fuel-type.gasoline_90' },
    { value: 'GASOLINE_95', label: 'fuel-type.gasoline_95' },
    { value: 'GASOLINE_97', label: 'fuel-type.gasoline_97' },
  ];

  protected credentialsForm: FormGroup = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  /** Campos reales de POST /buyer-companies (CreateBuyerCompanyResource en el backend). */
  protected buyerCompanyForm: FormGroup = this.fb.group({
    name: ['', Validators.required],
    ruc: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
    sector: ['', Validators.required],
    address: ['', Validators.required],
    contactEmail: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
  });

  /** Campos reales de POST /provider-companies (CreateProviderCompanyResource en el backend). */
  protected providerCompanyForm: FormGroup = this.fb.group({
    name: ['', Validators.required],
    ruc: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
    rating: [null],
    address: ['', Validators.required],
    phone: ['', Validators.required],
    fuelTypesOffered: [[], [Validators.required, Validators.minLength(1)]],
    description: [''],
  });

  setMode(mode: Mode): void {
    if (this.isLoading()) return;
    this.mode.set(mode);
    this.hidePassword.set(true);
    this.store.clearError();
    if (mode === 'register') {
      this.loadCompaniesForCurrentRole();
    }
  }

  pickRole(role: Role): void {
    if (this.isLoading()) return;
    this.selectedRole.set(role);
    this.selectedCompanyId.set(null);
    this.companySelectionError.set(null);
    this.store.clearError();
    this.store.clearCompanyError();
    if (this.companyMode() === 'existing') {
      this.loadCompaniesForCurrentRole();
    }
  }

  setCompanyMode(companyMode: CompanyMode): void {
    if (this.isLoading()) return;
    this.companyMode.set(companyMode);
    this.selectedCompanyId.set(null);
    this.companySelectionError.set(null);
    this.store.clearError();
    this.store.clearCompanyError();
    if (companyMode === 'existing') {
      this.loadCompaniesForCurrentRole();
    }
  }

  selectCompany(companyId: number): void {
    this.selectedCompanyId.set(companyId);
    this.companySelectionError.set(null);
  }

  private loadCompaniesForCurrentRole(): void {
    if (this.isBuyer()) {
      this.store.loadBuyerCompanies();
    } else {
      this.store.loadProviderCompanies();
    }
  }

  getErrorMessage(fieldName: string): string {
    const field = this.credentialsForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required']) return 'This field is required';
    if (field.errors['minlength']) return `Minimum length: ${field.errors['minlength'].requiredLength}`;

    return '';
  }

  getCompanyFieldError(form: FormGroup, fieldName: string): string {
    const field = form.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required'] || field.errors['minlength']) return 'This field is required';
    if (field.errors['pattern']) return 'RUC must be exactly 11 digits';
    if (field.errors['email']) return 'Must be a valid email address';

    return '';
  }

  submit(): void {
    if (this.isLoading() || this.isLoadingCompanies()) return;

    if (this.credentialsForm.invalid) {
      this.credentialsForm.markAllAsTouched();
      return;
    }

    const { username, password } = this.credentialsForm.value;
    const onSuccess = () => this.router.navigateByUrl('/dashboard');

    if (this.mode() === 'login') {
      this.store.signIn(username, password, onSuccess);
      return;
    }

    if (this.isJoiningExisting()) {
      const companyId = this.selectedCompanyId();
      if (companyId == null) {
        this.companySelectionError.set('Please select a company to join');
        return;
      }
      this.signUpWithCompany(username, password, companyId, onSuccess);
      return;
    }

    if (this.isBuyer()) {
      if (this.buyerCompanyForm.invalid) {
        this.buyerCompanyForm.markAllAsTouched();
        return;
      }
      const payload: CreateBuyerCompanyRequest = this.buyerCompanyForm.value;
      this.store.createBuyerCompany(payload, (companyId) =>
        this.signUpWithCompany(username, password, companyId, onSuccess),
      );
    } else {
      if (this.providerCompanyForm.invalid) {
        this.providerCompanyForm.markAllAsTouched();
        return;
      }
      const payload: CreateProviderCompanyRequest = this.providerCompanyForm.value;
      this.store.createProviderCompany(payload, (providerId) =>
        this.signUpWithCompany(username, password, providerId, onSuccess),
      );
    }
  }

  private signUpWithCompany(username: string, password: string, resolvedId: number, onSuccess: () => void): void {
    const role = this.selectedRole();
    const companyId = role === 'ROLE_BUYER' ? resolvedId : null;
    const providerId = role === 'ROLE_PROVIDER' ? resolvedId : null;
    this.store.signUp(username, password, role, companyId, providerId, onSuccess);
  }
}
