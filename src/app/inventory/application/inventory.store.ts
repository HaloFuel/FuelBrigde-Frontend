import { DestroyRef, Injectable, signal, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, filter, Observable, of, retry, Subject, takeUntil, throwError } from 'rxjs';
import { IamStore } from '../../iam/application/iam.store';
import { InventoryApi } from '../infrastructure/inventory-api';
import { InventoryHttpError } from '../infrastructure/inventory-error-handling';
import {
  FuelProduct,
  CreateProductPayload,
  UpdateProductPayload
} from '../domain/model/fuel-product.entity';

import { InventoryItem } from '../domain/model/inventory-item.entity';
import { providerIdForSession } from '../domain/inventory-access';

/**
 * @summary Store para gestión de estado del BC Inventory.
 * @remarks Maneja productos de combustible e inventario usando signals.
 * Expone selectores computados y comandos para el presentation layer.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class InventoryStore {
  private readonly api = inject(InventoryApi);
  private readonly iam = inject(IamStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly invalidated = new Subject<void>();

  // ── State ────────────────────────────────────────────────────────────────
  private readonly _productList = signal<FuelProduct[]>([]);
  private readonly _selectedProduct = signal<FuelProduct | null>(null);
  private readonly _inventoryList = signal<InventoryItem[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);
  private readonly _productLoadErrorStatus = signal<number | null>(null);
  private readonly _successMsg = signal<string | null>(null);

  // ── Selectors (readonly) ─────────────────────────────────────────────────
  readonly productList = this._productList.asReadonly();
  readonly selectedProduct = this._selectedProduct.asReadonly();
  readonly inventoryList = this._inventoryList.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly productLoadErrorStatus = this._productLoadErrorStatus.asReadonly();
  readonly successMsg = this._successMsg.asReadonly();

  // Selectores Computados
  readonly activeProducts = computed(() =>
    this._productList().filter((p) => p.isActive),
  );
  readonly dieselProducts = computed(() =>
    this._productList().filter((p) => p.type === 'DIESEL'),
  );
  readonly gasolineProducts = computed(() =>
    this._productList().filter((p) => p.type.startsWith('GASOLINE')),
  );
  readonly lowStockItems = computed(() =>
    this._inventoryList().filter((i) => i.availableQuantity < 1000),
  );

  // ── Products CRUD ────────────────────────────────────────────────────────

  loadAllProducts(): void {
    this._isLoading.set(true);
    this._error.set(null);
    this._productLoadErrorStatus.set(null);
    this.api
      .getAllProducts()
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (products: FuelProduct[]) => {
          this._productList.set(products);
          this._isLoading.set(false);
        },
        error: (err: any) => {
          this._productLoadErrorStatus.set(err instanceof InventoryHttpError ? err.status : null);
          this._error.set(this.formatError(err, 'Failed to load products'));
          this._isLoading.set(false);
        },
      });
  }

  loadProductsByProvider(providerId: string): void {
    this._productList.set([]);
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .getOwnInventory()
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (products: FuelProduct[]) => {
          if (products.some((product) => product.providerId !== providerId)) {
            this._error.set('inventory-access.foreign-products');
            this._isLoading.set(false);
            return;
          }
          this._productList.set(products);
          this._isLoading.set(false);
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, 'Failed to load products'));
          this._isLoading.set(false);
        },
      });
  }

  loadProductById(
    productId: string,
    onSuccess?: (product: FuelProduct) => void,
    expectedProviderId?: string,
  ): void {
    this._selectedProduct.set(null);
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .getOwnProductById(productId)
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (product: FuelProduct) => {
          if (product.id !== productId ||
              (expectedProviderId !== undefined && product.providerId !== expectedProviderId)) {
            this._error.set('inventory-access.product-unavailable');
            this._isLoading.set(false);
            return;
          }
          this._selectedProduct.set(product);
          this._isLoading.set(false);
          onSuccess?.(product);
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, `Failed to load product ${productId}`));
          this._isLoading.set(false);
        },
      });
  }

  createProduct(
    payload: CreateProductPayload,
    onSuccess?: () => void
  ): void {
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .createProduct(payload)
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (product: FuelProduct) => {
          this._productList.update((list) => [...list, product]);
          this._successMsg.set('Product created successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, 'Failed to create product'));
          this._isLoading.set(false);
        },
      });
  }

  updateProduct(
    productId: string,
    payload: UpdateProductPayload,
    onSuccess?: () => void
  ): void {
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .updateProduct(productId, payload)
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (product: FuelProduct) => {
          this._productList.update((list) =>
            list.map((p) => (p.id === productId ? product : p)),
          );
          this._successMsg.set('Product updated successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, 'Failed to update product'));
          this._isLoading.set(false);
        },
      });
  }

  deleteProduct(productId: string): void {
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .deleteProduct(productId)
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this._productList.update((list) => list.filter((p) => p.id !== productId));
          this._successMsg.set('Product deleted successfully');
          this._isLoading.set(false);
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, 'Failed to delete product'));
          this._isLoading.set(false);
        },
      });
  }

  // ── Inventory ────────────────────────────────────────────────────────────

  loadInventoryByProvider(providerId: string): void {
    this._inventoryList.set([]);
    if (!providerId || providerId !== providerIdForSession(this.iam.session())) {
      this.rejectAccess('inventory-access.invalid-provider');
      return;
    }
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .getOwnStock()
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (inventory: InventoryItem[]) => {
          if (inventory.some(item => item.providerId !== providerId)) {
            this._error.set('inventory-access.foreign-products');
            this._isLoading.set(false);
            return;
          }
          this._inventoryList.set(inventory);
          this._isLoading.set(false);
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, 'Failed to load inventory'));
          this._isLoading.set(false);
        },
      });
  }

  /**
   * Cambia el stock disponible de un producto
   * (POST /fuel-products/{id}/update-stock).
   */
  updateStock(productId: string, newStock: number): void {
    this._isLoading.set(true);
    this._error.set(null);
    this.api
      .updateStock(productId, newStock)
      .pipe(this.inCurrentSession, retry(this.retryConfig), takeUntil(this.invalidated), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (item: InventoryItem) => {
          this._inventoryList.update((list) =>
            list.map((i) => (i.id === productId ? item : i)),
          );
          this._successMsg.set('Stock updated successfully');
          this._isLoading.set(false);
        },
        error: (err: any) => {
          this._error.set(this.formatError(err, 'Failed to update stock'));
          this._isLoading.set(false);
        },
      });
  }

  clearMessages(): void {
    this._error.set(null);
    this._successMsg.set(null);
  }

  /** Cancels in-flight work before invalidating lists and selected products. */
  reset(): void {
    this.invalidated.next();
    this._productList.set([]);
    this._selectedProduct.set(null);
    this._inventoryList.set([]);
    this._isLoading.set(false);
    this._error.set(null);
    this._productLoadErrorStatus.set(null);
    this._successMsg.set(null);
  }

  rejectAccess(message: string): void {
    this.reset();
    this._error.set(message);
  }

  // Also discard responses in the interval before a component's session effect runs.
  private readonly inCurrentSession = <T>(source: Observable<T>): Observable<T> => {
    const session = this.iam.session();
    return source.pipe(
      filter(() => this.iam.session() === session),
      catchError((error) => this.iam.session() === session ? throwError(() => error) : EMPTY),
    );
  };

  private readonly retryConfig = {
    count: 2,
    delay: (error: unknown) => error instanceof InventoryHttpError && error.status === 403
      ? throwError(() => error)
      : of(null),
  };

  private formatError(error: any, fallback: string): string {
    if (error instanceof Error) {
      return error.message.includes('Resource not found')
        ? `${fallback}: Not Found`
        : error.message;
    }
    return fallback;
  }
}
