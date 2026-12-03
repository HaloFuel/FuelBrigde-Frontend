import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { InventoryItem } from '../domain/model/inventory-item.entity';
import { ProductResource, UpdateStockBody } from './product-response';
import { InventoryAssembler } from './inventory-assembler';

const productsUrl = `${environment.serverBasePath}${environment.inventoryEndpointPath}`;

/**
 * @summary Endpoint API para la vista de inventario (stock por proveedor).
 * @remarks El "inventario" no es un recurso aparte del backend: se arma a
 * partir de GET /fuel-products/provider/{id}. Cambiar el stock llama a
 * POST /fuel-products/{id}/update-stock. No hay reserva de stock desde esta
 * pantalla: las reservas las hace Fulfillment al programar una entrega.
 */
export class InventoryApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new InventoryAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getByProvider(providerId: string): Observable<InventoryItem[]> {
    return this.http.get<ProductResource[]>(`${productsUrl}/provider/${providerId}`).pipe(
      map(resources => this.assembler.toItemsFromProductResources(resources)),
      catchError(this.handleError(`Failed to fetch inventory for provider ${providerId}`)),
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
