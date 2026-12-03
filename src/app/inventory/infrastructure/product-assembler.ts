import { FuelProduct, CreateProductPayload, UpdateProductPayload } from '../domain/model/fuel-product.entity';
import { CreateFuelProductBody, ProductResource, UpdateFuelProductBody } from './product-response';

/**
 * @summary Assembler para transformar productos entre capas.
 * @remarks Traduce entre el recurso real del backend (FuelProductResource,
 * con ids numéricos, fuelType y pricePerUnit) y la entidad de dominio
 * FuelProduct de la pantalla (ids string, type y pricePerLiter).
 * description no existe en el backend: queda vacía.
 * @author FuelBridge Platform
 */
export class ProductAssembler {

  toEntityFromResource(resource: ProductResource): FuelProduct {
    return new FuelProduct({
      id: String(resource.id),
      name: resource.name,
      type: resource.fuelType,
      description: '',
      pricePerLiter: resource.pricePerUnit,
      unit: resource.unit,
      isActive: resource.active,
      createdAt: '',
      availableStock: resource.availableStock,
      capacity: resource.capacity,
      providerId: String(resource.providerId),
    });
  }

  toEntitiesFromResources(resources: ProductResource[]): FuelProduct[] {
    return resources.map(resource => this.toEntityFromResource(resource));
  }

  toCreateBodyFromPayload(payload: CreateProductPayload): CreateFuelProductBody {
    return {
      name: payload.name,
      fuelType: payload.type,
      pricePerUnit: payload.pricePerLiter,
      unit: payload.unit,
      availableStock: payload.availableStock,
      capacity: payload.capacity,
      providerId: Number(payload.providerId),
      active: true,
    };
  }

  toUpdateBodyFromPayload(payload: UpdateProductPayload): UpdateFuelProductBody {
    return {
      name: payload.name,
      fuelType: payload.type,
      pricePerUnit: payload.pricePerLiter,
      unit: payload.unit,
      availableStock: payload.availableStock,
      capacity: payload.capacity,
      active: payload.isActive,
    };
  }
}
