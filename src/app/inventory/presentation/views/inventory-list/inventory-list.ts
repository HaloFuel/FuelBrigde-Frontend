import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { InventoryStore } from '../../../application/inventory.store';
import { IamStore } from '../../../../iam/application/iam.store';
import { InventoryItem } from '../../../domain/model/inventory-item.entity';

/**
 * @summary Vista de inventario de productos de combustible.
 * @remarks Muestra stock disponible y reservado por proveedor.
 * Permite filtrar por proveedor y actualizar cantidades.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-inventory-list',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    RouterModule,
    TranslatePipe,
  ],
  templateUrl: './inventory-list.html',
  styleUrl: './inventory-list.css',
})
export class InventoryList implements OnInit {
  protected readonly store = inject(InventoryStore);
  private readonly iam = inject(IamStore);
  protected readonly searchQuery = signal('');
  protected readonly lowStockOnly = signal(false);
  protected readonly filteredInventory = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.store.inventoryList().filter((item) =>
      item.productId.toLowerCase().includes(query) &&
      (!this.lowStockOnly() || item.availableQuantity < 1000),
    );
  });

  protected readonly displayedColumns: string[] = [
    'productId',
    'availableQuantity',
    'reservedQuantity',
    'unit',
    'lastUpdated',
    'actions',
  ];

  private get providerId(): string {
    return this.iam.providerId() ?? '';
  }

  ngOnInit(): void {
    this.store.loadInventoryByProvider(this.providerId);
  }

  protected onRefresh(): void {
    this.store.loadInventoryByProvider(this.providerId);
  }

  protected getTotalStock(item: any): number {
    return item.availableQuantity + item.reservedQuantity;
  }

  protected getStockStatus(available: number): string {
    if (available < 1000) return 'low';
    if (available < 5000) return 'medium';
    return 'high';
  }

  /**
   * Cambia el stock disponible del producto
   * (POST /fuel-products/{id}/update-stock).
   */
  protected onUpdateStock(item: InventoryItem): void {
    const input = window.prompt('Nuevo stock disponible:', String(item.availableQuantity));
    if (input === null) return;
    const newStock = Number(input);
    if (Number.isNaN(newStock) || newStock < 0) return;
    this.store.updateStock(item.productId, newStock);
  }
}
