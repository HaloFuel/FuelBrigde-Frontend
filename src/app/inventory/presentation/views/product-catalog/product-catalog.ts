import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { InventoryStore } from '../../../application/inventory.store';

/**
 * @summary Catálogo de productos de solo lectura para compradores.
 * @remarks A diferencia de ProductInventory (gestión del proveedor dueño:
 * crear/editar/eliminar), esta vista solo lista productos activos para que
 * un comprador vea qué puede pedir; no expone ninguna acción de escritura.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-product-catalog',
  standalone: true,
  // Catalog failures and cached results must not change the provider's administrative store.
  providers: [InventoryStore],
  imports: [
    CommonModule, RouterLink,
    MatTableModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
  ],
  templateUrl: './product-catalog.html',
  styleUrl: '../product-inventory/product-inventory.css',
})
export class ProductCatalog implements OnInit {
  protected readonly store = inject(InventoryStore);
  protected isRefreshing = false;

  protected readonly displayedColumns: string[] = ['id', 'name', 'type', 'pricePerLiter', 'unit', 'provider', 'order'];

  ngOnInit(): void {
    this.store.loadAllProducts();
  }

  protected onRefresh(): void {
    this.isRefreshing = true;
    this.store.loadAllProducts();
  }
}
