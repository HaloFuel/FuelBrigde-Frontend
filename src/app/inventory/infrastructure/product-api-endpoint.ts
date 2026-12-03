import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { InventoryErrorHandling } from './inventory-error-handling';
import { environment } from '../../../environments/environment';
import { FuelProduct, CreateProductPayload, UpdateProductPayload } from '../domain/model/fuel-product.entity';
import { ProductResource, UpdateStockBody } from './product-response';
import { ProductAssembler } from './product-assembler';

const productsUrl = `${environment.serverBasePath}${environment.inventoryEndpointPath}`;

/**
 * @summary Endpoint API para gestión de productos de combustible (fuel-products).
 * @remarks No extiende BaseApiEndpoint: el backend edita con PUT (reemplaza
 * el recurso completo) y expone update-stock como una acción propia, no
 * como un PATCH genérico.
 * @author FuelBridge Platform
 */
export class ProductApiEndpoint extends InventoryErrorHandling {
  private readonly assembler = new ProductAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getAll(): Observable<FuelProduct[]> {
    return this.http.get<ProductResource[]>(productsUrl).pipe(
      map(resources => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError('Failed to fetch products')),
    );
  }

  /**
   * Inventario administrativo propio: el backend deriva el proveedor del JWT,
   * nunca de un parámetro del cliente. Para el catálogo comercial (todos los
   * proveedores) usar getAll().
   */
  getOwnInventory(): Observable<FuelProduct[]> {
    return this.http.get<ProductResource[]>(`${productsUrl}/mine`).pipe(
      map(resources => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError('Failed to fetch products')),
    );
  }

  getById(productId: string): Observable<FuelProduct> {
    return this.http.get<ProductResource>(`${productsUrl}/${productId}`).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch product with id ${productId}`)),
    );
  }

  getOwnProductById(productId: string): Observable<FuelProduct> {
    return this.http.get<ProductResource>(`${productsUrl}/mine/${productId}`).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch own product with id ${productId}`)),
    );
  }

  createProduct(payload: CreateProductPayload): Observable<FuelProduct> {
    const body = this.assembler.toCreateBodyFromPayload(payload);
    return this.http.post<ProductResource>(productsUrl, body).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError('Failed to create product')),
    );
  }

  /**
   * El backend edita con PUT (reemplaza el producto completo); no admite PATCH.
   */
  updateProduct(productId: string, payload: UpdateProductPayload): Observable<FuelProduct> {
    const body = this.assembler.toUpdateBodyFromPayload(payload);
    return this.http.put<ProductResource>(`${productsUrl}/${productId}`, body).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to update product ${productId}`)),
    );
  }

  delete(productId: string): Observable<void> {
    return this.http.delete<void>(`${productsUrl}/${productId}`).pipe(
      catchError(this.handleError(`Failed to delete product with id ${productId}`)),
    );
  }

  updateStock(productId: string, newStock: number): Observable<FuelProduct> {
    const body: UpdateStockBody = { newStock };
    return this.http.post<ProductResource>(`${productsUrl}/${productId}/update-stock`, body).pipe(
      map(resource => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to update stock for product ${productId}`)),
    );
  }
}
