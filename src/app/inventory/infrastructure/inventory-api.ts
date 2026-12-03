import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApi } from '../../shared/infrastructure/base-api';

import {
  FuelProduct,
  CreateProductPayload,
  UpdateProductPayload
} from '../domain/model/fuel-product.entity';

import { InventoryItem } from '../domain/model/inventory-item.entity';

import { ProductApiEndpoint } from './product-api-endpoint';
import { InventoryApiEndpoint } from './inventory-api-endpoint';

/**
 * @summary API gateway para el bounded context Inventory (fuel-products).
 * @remarks Agrega ProductApiEndpoint e InventoryApiEndpoint, exponiendo
 * operaciones de catálogo e inventario al application layer.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class InventoryApi extends BaseApi {

  private readonly _productEndpoint: ProductApiEndpoint;
  private readonly _inventoryEndpoint: InventoryApiEndpoint;

  constructor(http: HttpClient) {
    super();

    this._productEndpoint = new ProductApiEndpoint(http);
    this._inventoryEndpoint = new InventoryApiEndpoint(http);
  }

  // ── Products ─────────────────────────────────────────────────────────────

  getAllProducts(): Observable<FuelProduct[]> {
    return this._productEndpoint.getAll();
  }

  getOwnInventory(): Observable<FuelProduct[]> {
    return this._productEndpoint.getOwnInventory();
  }

  getProductById(productId: string): Observable<FuelProduct> {
    return this._productEndpoint.getById(productId);
  }

  getOwnProductById(productId: string): Observable<FuelProduct> {
    return this._productEndpoint.getOwnProductById(productId);
  }

  createProduct(request: CreateProductPayload): Observable<FuelProduct> {
    return this._productEndpoint.createProduct(request);
  }

  updateProduct(productId: string, request: UpdateProductPayload): Observable<FuelProduct> {
    return this._productEndpoint.updateProduct(productId, request);
  }

  deleteProduct(productId: string): Observable<void> {
    return this._productEndpoint.delete(productId);
  }

  // ── Inventory ────────────────────────────────────────────────────────────

  getOwnStock(): Observable<InventoryItem[]> {
    return this._inventoryEndpoint.getOwnStock();
  }

  updateStock(productId: string, newStock: number): Observable<InventoryItem> {
    return this._inventoryEndpoint.updateStock(productId, newStock);
  }
}
