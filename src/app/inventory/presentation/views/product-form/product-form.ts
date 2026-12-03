import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import { InventoryStore } from '../../../application/inventory.store';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser } from '../../../../iam/domain/model/session.entity';
import { providerIdForSession } from '../../../domain/inventory-access';
import {
  CreateProductPayload,
  UpdateProductPayload
} from '../../../domain/model/fuel-product.entity';

/**
 * @summary Formulario para crear y editar productos de combustible.
 * @remarks Maneja creación y actualización según presencia de productId en ruta.
 * Valida campos obligatorios y formatos numéricos.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-product-form',
  standalone: true,
  providers: [InventoryStore],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css',
})
export class ProductForm {
  protected readonly store = inject(InventoryStore);
  private readonly iam = inject(IamStore);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly routeParams = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly loadedSession = signal<AuthenticatedUser | null>(null);
  private readonly loadedProductId = signal<string | null>(null);
  private readonly formReady = signal(false);
  protected readonly providerId = computed(() => providerIdForSession(this.iam.session()));
  protected readonly productId = computed(() => this.routeParams().get('id'));
  protected readonly isEditMode = computed(() => this.productId() !== null);
  protected readonly currentSession = computed(() => this.loadedSession() === this.iam.session());
  protected readonly canShowForm = computed(() => this.currentSession() && !!this.providerId() &&
    this.loadedProductId() === this.productId() && this.formReady());
  protected productForm: FormGroup = this.initForm();

  protected readonly fuelTypes = [
    { value: 'DIESEL', label: 'fuel-type.diesel' },
    { value: 'GASOLINE_90', label: 'fuel-type.gasoline_90' },
    { value: 'GASOLINE_95', label: 'fuel-type.gasoline_95' },
    { value: 'GASOLINE_97', label: 'fuel-type.gasoline_97' },
  ];

  protected readonly units = [
    { value: 'LITERS', label: 'unit.liters' },
    { value: 'GALLONS', label: 'unit.gallons' },
  ];

  constructor() {
    effect(() => {
      const session = this.iam.session();
      const productId = this.productId();
      untracked(() => {
        this.store.reset();
        this.loadedSession.set(session);
        this.loadedProductId.set(productId);
        this.formReady.set(false);
        this.productForm = this.initForm();
        const providerId = this.providerId();
        if (!providerId) {
          this.store.rejectAccess('inventory-access.invalid-provider');
        } else if (productId) {
          this.loadProduct(productId, providerId);
        } else {
          this.formReady.set(true);
        }
      });
    });
  }

  private initForm(): FormGroup {
    return this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      type: ['', Validators.required],
      description: ['', [Validators.required, Validators.minLength(10)]],
      pricePerLiter: [0, [Validators.required, Validators.min(0.01)]],
      unit: ['LITERS', Validators.required],
      availableStock: [0, [Validators.required, Validators.min(0)]],
      capacity: [0, [Validators.required, Validators.min(0)]],
      isActive: [true],
    });
  }

  private loadProduct(productId: string, providerId: string): void {
    this.store.loadProductById(productId, (product) => {
      this.productForm.patchValue({
        name: product.name,
        type: product.type,
        description: product.description,
        pricePerLiter: product.pricePerLiter,
        unit: product.unit,
        availableStock: product.availableStock,
        capacity: product.capacity,
        isActive: product.isActive,
      });
      this.formReady.set(true);
    }, providerId);
  }

  protected onSubmit(): void {
    if (!this.canShowForm() || this.store.isLoading()) return;
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    if (this.isEditMode() && this.productId()) {
      this.updateProduct();
    } else {
      this.createProduct();
    }
  }

  private createProduct(): void {
    const providerId = this.providerId();
    if (!providerId) return;
    // getRawValue() porque type/unit se deshabilitan en modo edición; en
    // creación no hace falta, pero usarlo siempre evita el mismo problema.
    const raw = this.productForm.getRawValue();
    const payload: CreateProductPayload = {
      name: raw.name,
      type: raw.type,
      description: raw.description,
      pricePerLiter: raw.pricePerLiter,
      unit: raw.unit,
      availableStock: raw.availableStock,
      capacity: raw.capacity,
      providerId,
    };

    this.store.createProduct(payload, () => {
      this.router.navigate(['../product-inventory'], { relativeTo: this.route });
    });
  }

  private updateProduct(): void {
    const productId = this.productId();
    if (!productId) return;

    // El backend edita con PUT (reemplaza el producto completo): hace falta
    // enviar todos los campos, incluidos type/unit aunque estén deshabilitados.
    const raw = this.productForm.getRawValue();
    const payload: UpdateProductPayload = {
      name: raw.name,
      type: raw.type,
      description: raw.description,
      pricePerLiter: raw.pricePerLiter,
      unit: raw.unit,
      availableStock: raw.availableStock,
      capacity: raw.capacity,
      isActive: raw.isActive,
    };

    this.store.updateProduct(productId, payload, () => {
      this.router.navigate(['../../product-inventory'], { relativeTo: this.route });
    });
  }

  protected onCancel(): void {
    const path = this.isEditMode() ? '../../product-inventory' : '../product-inventory';
    this.router.navigate([path], { relativeTo: this.route });
  }

  protected getErrorMessage(fieldName: string): string {
    const field = this.productForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required']) return 'This field is required';
    if (field.errors['minlength']) return `Minimum length: ${field.errors['minlength'].requiredLength}`;
    if (field.errors['min']) return `Minimum value: ${field.errors['min'].min}`;

    return '';
  }
}
