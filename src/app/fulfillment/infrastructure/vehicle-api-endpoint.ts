import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { CreateVehiclePayload, UpdateVehiclePayload, Vehicle } from '../domain/model/vehicle.entity';
import { VehicleResource } from './vehicle-response';
import { VehicleAssembler } from './vehicle-assembler';

const vehiclesUrl = `${environment.serverBasePath}${environment.fulfillmentVehiclesEndpointPath}`;

/**
 * @summary Endpoint API para gestión de vehículos (vehicles).
 * @remarks No extiende BaseApiEndpoint: el backend edita con PUT (reemplaza
 * el recurso completo), providerId es un query param obligatorio en el
 * listado y no soporta filtro por status.
 * @author FuelBridge Platform
 */
export class VehicleApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new VehicleAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getVehiclesByProvider(providerId: string): Observable<Vehicle[]> {
    return this.http.get<VehicleResource[]>(`${vehiclesUrl}?providerId=${Number(providerId)}`).pipe(
      map((resources) => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError(`Failed to fetch vehicles for provider ${providerId}`)),
    );
  }

  /**
   * El backend no soporta filtro por status: se obtienen todos los
   * vehículos del proveedor y se filtran en el cliente.
   */
  getAvailableVehicles(providerId: string): Observable<Vehicle[]> {
    return this.getVehiclesByProvider(providerId).pipe(
      map((vehicles) => vehicles.filter((v) => v.status === 'AVAILABLE')),
    );
  }

  getById(vehicleId: string): Observable<Vehicle> {
    return this.http.get<VehicleResource>(`${vehiclesUrl}/${vehicleId}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch vehicle with id ${vehicleId}`)),
    );
  }

  registerVehicle(payload: CreateVehiclePayload): Observable<Vehicle> {
    const body = this.assembler.toCreateBodyFromPayload(payload);
    return this.http.post<VehicleResource>(vehiclesUrl, body).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError('Failed to register vehicle')),
    );
  }

  /**
   * El backend edita con PUT (reemplaza el vehículo completo); no admite PATCH.
   */
  updateVehicle(vehicleId: string, payload: UpdateVehiclePayload): Observable<Vehicle> {
    const body = this.assembler.toUpdateBodyFromPayload(payload);
    return this.http.put<VehicleResource>(`${vehiclesUrl}/${vehicleId}`, body).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to update vehicle ${vehicleId}`)),
    );
  }

  delete(vehicleId: string): Observable<void> {
    return this.http.delete<void>(`${vehiclesUrl}/${vehicleId}`).pipe(
      catchError(this.handleError(`Failed to delete vehicle with id ${vehicleId}`)),
    );
  }
}
