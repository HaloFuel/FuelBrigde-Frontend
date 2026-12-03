import { InventoryApi } from '../../../../inventory/infrastructure/inventory-api';
import { SessionState } from '../../../../iam/application/session-state';
import { fuelUnit } from '../../../../shared/domain/fuel-unit';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { companyForRole, hasPermission } from '../../../../iam/domain/access-policy';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { OrderingStore } from '../../../application/ordering.store';
import { Request } from '../../../domain/model/request.entity';
import { IamStore } from '../../../../iam/application/iam.store';
import { TranslatePipe } from '@ngx-translate/core';
import { MatError, MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatButton } from '@angular/material/button';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatDatepicker, MatDatepickerInput, MatDatepickerToggle } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';

/**
 * RequestForm - New Fuel Order Placement Form (US-05)
 *
 * Allows a buyer to submit a new fuel purchase request by specifying
 * the provider, product, quantity, delivery date and address.
 * Supports both create and edit modes depending on route params.
 */

@Component({
  selector: 'app-request-form',
  imports: [
    TranslatePipe,
    ReactiveFormsModule,
    MatFormField, MatLabel, MatError, MatInput,
    MatButton,
    MatSelect, MatOption,
    MatDatepicker, MatDatepickerInput, MatDatepickerToggle,
    MatNativeDateModule,
  ],
  templateUrl: './request-form.html',
  styleUrl: './request-form.css',
})
export class RequestForm {
  private fb     = inject(FormBuilder);
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  readonly store = inject(OrderingStore);
  private readonly iam = inject(IamStore);
  private readonly inventory = inject(InventoryApi);
  private readonly scope = new SessionState();
  readonly productLoading = signal(false);
  readonly productError = signal('');
  readonly productName = signal('');
  readonly canCreate = computed(() => hasPermission(this.iam.session(), 'ordering.create'));

  // Reactive form group for fuel request creation and editing
  // Los IDs del backend son numéricos (Long autoincremental): 1, 2, 101...
  // minLength(3) rechazaba todo ID menor a 100.
  private static readonly numericId = Validators.pattern(/^[1-9]\d*$/);

  form = this.fb.group({
    clientId:            new FormControl<string>('',   { nonNullable: true, validators: [Validators.required, RequestForm.numericId] }),
    providerId:          new FormControl<string>('',   { nonNullable: true, validators: [Validators.required, RequestForm.numericId] }),
    productId:           new FormControl<string>('',   { nonNullable: true, validators: [Validators.required, RequestForm.numericId] }),
    quantity:            new FormControl<number | null>(null, { validators: [Validators.required, Validators.min(1)] }),
    unit:                new FormControl<string>('LITERS', { nonNullable: true, validators: [Validators.required] }),
    desiredDeliveryDate: new FormControl<Date | null>(null, { validators: [Validators.required] }),
    deliveryAddress:     new FormControl<string>('',   { nonNullable: true, validators: [Validators.required, Validators.minLength(10)] }),
  });

  // Flag to determine if the form is in edit mode

  isEdit     = false;
  requestId: string | null = null;

  // Minimum allowed delivery date is today
  readonly minDate = new Date();


  // Supported quantity units for fuel requests
  readonly units = [
    { value: 'LITERS',  label: 'unit.liters'  },
    { value: 'GALLONS', label: 'unit.gallons' },
  ];

  constructor() {
    // El comprador solo puede pedir para su propia empresa: se toma de la sesión.
    effect(() => {
      const companyId = companyForRole(this.iam.session(), 'ROLE_BUYER');
      untracked(() => {
        this.form.reset({ clientId: companyId ?? '', unit: 'LITERS' });
        this.form.controls.clientId.disable();
        const request = this.requestId ? this.store.getRequestById(this.requestId)() : undefined;
        if (request && request.clientId === companyId) {
          this.form.patchValue({ providerId: request.providerId, productId: request.productId,
            quantity: request.quantity, unit: request.unit, deliveryAddress: request.deliveryAddress,
            desiredDeliveryDate: request.desiredDeliveryDate ? new Date(request.desiredDeliveryDate) : null });
        }
      });
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('productId');
      if (!id || !/^[1-9]\d*$/.test(id) || !this.canCreate()) return;
      this.productLoading.set(true);
      this.inventory.getProductById(id).pipe(this.scope.request).subscribe({
        next: product => {
          this.productLoading.set(false);
          if (product.id !== id || !product.isActive || !fuelUnit(product.unit)) { this.productError.set('mvp.product-invalid'); return; }
          this.productName.set(product.name);
          this.form.patchValue({ providerId: product.providerId, productId: product.id, unit: fuelUnit(product.unit) });
          this.form.controls.providerId.disable(); this.form.controls.productId.disable(); this.form.controls.unit.disable();
        }, error: () => { this.productLoading.set(false); this.productError.set('mvp.product-invalid'); },
      });
    });

    this.route.params.pipe(takeUntilDestroyed()).subscribe(params => {
      this.requestId = params['id'] ?? null;
      this.isEdit    = !!this.requestId;
      if (this.isEdit && this.requestId) {
        const request = this.store.getRequestById(this.requestId)();
        if (request) {
          this.form.patchValue({
            clientId:            request.clientId,
            providerId:          request.providerId,
            productId:           request.productId,
            quantity:            request.quantity,
            unit:                request.unit,
            desiredDeliveryDate: request.desiredDeliveryDate ? new Date(request.desiredDeliveryDate) : null,
            deliveryAddress:     request.deliveryAddress,
          });
        }
      }
    });
  }

  /**
   * Submits the form to create or update a fuel request.
   * Navigates back to the request list on success.
   */

  submit() {
    if (!this.canCreate()) return;
    if (this.form.invalid || this.productLoading() || this.store.loading()) return;

    // getRawValue incluye clientId aunque esté deshabilitado (tomado de la sesión).
    const value   = this.form.getRawValue();
    const now     = new Date().toISOString();
    const dateVal = value.desiredDeliveryDate;
    const date    = dateVal instanceof Date ? dateVal : new Date(dateVal!);
    // Fecha local YYYY-MM-DD: toISOString() pasa a UTC y puede correr el día.
    const desired = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    const request = new Request({
      id:                  this.requestId ?? '',
      clientId:            value.clientId,
      providerId:          value.providerId,
      productId:           value.productId,
      quantity:            value.quantity!,
      unit:                value.unit,
      desiredDeliveryDate: desired,
      deliveryAddress:     value.deliveryAddress,
      status:              'PENDING',
      rejectionReason:     null,
      createdAt:           now,
      updatedAt:           now,
    });

    // El backend no admite editar una solicitud existente (no hay PUT
    // /fuel-requests/{id}); toda solicitud enviada se crea de nuevo.
    // Se navega solo cuando el backend confirma: así un error queda visible en
    // el formulario y la lista no se recarga antes de que exista la solicitud.
    this.productLoading.set(true); this.productError.set('');
    this.inventory.getProductById(value.productId).pipe(this.scope.request).subscribe({
      next: product => {
        this.productLoading.set(false);
        if (product.id !== value.productId || !product.isActive || product.providerId !== value.providerId || !fuelUnit(product.unit) || fuelUnit(product.unit) !== fuelUnit(value.unit)) {
          this.productError.set('mvp.product-invalid'); return;
        }
        // Use the product's actual contract unit, without converting quantity or price.
        request.unit = product.unit;
        this.store.addRequest(request, () => this.router.navigate(['/ordering/request-list']).then());
      }, error: () => { this.productLoading.set(false); this.productError.set('mvp.product-invalid'); },
    });
  }


  /**
   * Cancels the form and navigates back to the request list.
   */
  cancel() {
    this.router.navigate(['/ordering/request-list']).then();
  }
}
