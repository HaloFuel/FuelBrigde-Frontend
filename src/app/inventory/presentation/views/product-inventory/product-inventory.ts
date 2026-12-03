import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { InventoryStore } from '../../../application/inventory.store';
import { IamStore } from '../../../../iam/application/iam.store';
import { AuthenticatedUser } from '../../../../iam/domain/model/session.entity';
import { providerIdForSession } from '../../../domain/inventory-access';

/**
 * @summary Vista de catálogo de productos de combustible.
 * @remarks Muestra tabla de productos con filtros por tipo y estado activo.
 * Permite navegar a formulario de creación y detalle de productos.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-product-inventory',
  standalone: true,
  providers: [InventoryStore],
  imports: [
    CommonModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    RouterModule,
    TranslatePipe,
  ],
  templateUrl: './product-inventory.html',
  styleUrl: './product-inventory.css',
})
export class ProductInventory {
  protected readonly store = inject(InventoryStore);
  private readonly iam = inject(IamStore);
  private readonly loadedSession = signal<AuthenticatedUser | null>(null);
  protected readonly providerId = computed(() => providerIdForSession(this.iam.session()));
  protected readonly currentSession = computed(() => this.loadedSession() === this.iam.session());
  protected isRefreshing = false;

  protected readonly displayedColumns: string[] = [
    'name',
    'type',
    'pricePerLiter',
    'unit',
    'status',
    'actions',
  ];

  constructor() {
    effect(() => {
      const session = this.iam.session();
      untracked(() => {
        this.loadedSession.set(session);
        this.isRefreshing = false;
        this.loadInventory();
      });
    });
  }

  protected onRefresh(): void {
    this.isRefreshing = true;
    this.loadInventory();
  }

  private loadInventory(): void {
    this.store.reset();
    const providerId = this.providerId();
    if (!providerId) {
      this.store.rejectAccess('inventory-access.invalid-provider');
      return;
    }
    this.store.loadProductsByProvider(providerId);
  }

  protected onDelete(productId: string): void {
    if (!this.currentSession() || !this.providerId() || this.store.isLoading()) return;
    this.store.deleteProduct(productId);
  }
}
