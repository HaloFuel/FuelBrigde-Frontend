import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { InventoryErrorHandling } from './inventory-error-handling';
import { environment } from '../../../environments/environment';
import { InventoryItem } from '../domain/model/inventory-item.entity';
import { ProductResource, UpdateStockBody } from './product-response';
import { InventoryAssembler } from './inventory-assembler';

const productsUrl = `${environment.serverBasePath}${environment.inventoryEndpointPath}`;

/**
 * @summary Endpoint API para la vista de inventario (stock por proveedor).
 * @remarks El "inventario" no es un recurso aparte del backend: se arma a
 * partir de GET /fuel-products/mine (proveedor derivado del JWT, activos e
 * inactivos). Cambiar el stock llama a
 * POST /fuel-products/{id}/update-stock. No hay reserva de stock desde esta
 * pantalla: las reservas las hace Fulfillment al programar una entrega.
 */
export class InventoryApiEndpoint extends InventoryErrorHandling {
  private readonly assembler = new InventoryAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getOwnStock(): Observable<InventoryItem[]> {
    return this.http.get<ProductResource[]>(`${productsUrl}/mine`).pipe(
      map(resources => this.assembler.toItemsFromProductResources(resources)),
      catchError(this.handleError('Failed to fetch own inventory stock')),
    );
  }

  updateStock(productId: string, newStock: number): Observable<InventoryItem> {
    const body: UpdateStockBody = { newStock };
    return this.http.post<ProductResource>(`${productsUrl}/${productId}/update-stock`, body).pipe(
      map(resource => this.assembler.toItemFromProductResource(resource)),
      catchError(this.handleError(`Failed to update stock for inventory item ${productId}`)),
    );
  }
}
