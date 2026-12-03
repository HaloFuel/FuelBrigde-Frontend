import { InventoryItem } from '../domain/model/inventory-item.entity';
import { ProductResource } from './product-response';

/**
 * @summary Assembler para transformar inventario entre capas.
 * @remarks El backend no tiene un recurso de inventario aparte: el stock
 * vive dentro de FuelProductResource. Cada InventoryItem se construye a
 * partir de un producto real; reservedQuantity siempre es 0 porque las
 * reservas las maneja Fulfillment (ya restadas de availableStock) y
 * lastUpdated no existe en el backend.
 * @author FuelBridge Platform
 */
export class InventoryAssembler {

  toItemFromProductResource(resource: ProductResource): InventoryItem {
    return new InventoryItem({
      id: String(resource.id),
      productId: String(resource.id),
      providerId: String(resource.providerId),
      availableQuantity: resource.availableStock,
      reservedQuantity: 0,
      unit: resource.unit,
      lastUpdated: '',
    });
  }

  toItemsFromProductResources(resources: ProductResource[]): InventoryItem[] {
    return resources.map(resource => this.toItemFromProductResource(resource));
  }
}
