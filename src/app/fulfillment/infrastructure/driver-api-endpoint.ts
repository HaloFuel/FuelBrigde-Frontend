import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { environment } from '../../../environments/environment';
import { CreateDriverPayload, Driver, UpdateDriverPayload } from '../domain/model/driver.entity';
import { DriverResource } from './driver-response';
import { DriverAssembler } from './driver-assembler';

const driversUrl = `${environment.serverBasePath}${environment.fulfillmentDriversEndpointPath}`;

/**
 * @summary Endpoint API para gestión de conductores (drivers).
 * @remarks No extiende BaseApiEndpoint: el backend edita con PUT (reemplaza
 * el recurso completo), providerId es un query param obligatorio en el
 * listado y no soporta filtro por status.
 * @author FuelBridge Platform
 */
export class DriverApiEndpoint extends ErrorHandlingEnabledBaseType {
  private readonly assembler = new DriverAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  getDriversByProvider(providerId: string): Observable<Driver[]> {
    return this.http.get<DriverResource[]>(`${driversUrl}?providerId=${Number(providerId)}`).pipe(
      map((resources) => this.assembler.toEntitiesFromResources(resources)),
      catchError(this.handleError(`Failed to fetch drivers for provider ${providerId}`)),
    );
  }

  /**
   * El backend no soporta filtro por status: se obtienen todos los
   * conductores del proveedor y se filtran en el cliente.
   */
  getAvailableDrivers(providerId: string): Observable<Driver[]> {
    return this.getDriversByProvider(providerId).pipe(
      map((drivers) => drivers.filter((d) => d.status === 'AVAILABLE')),
    );
  }

  getById(driverId: string): Observable<Driver> {
    return this.http.get<DriverResource>(`${driversUrl}/${driverId}`).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to fetch driver with id ${driverId}`)),
    );
  }

  registerDriver(payload: CreateDriverPayload): Observable<Driver> {
    const body = this.assembler.toCreateBodyFromPayload(payload);
    return this.http.post<DriverResource>(driversUrl, body).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError('Failed to register driver')),
    );
  }

  /**
   * El backend edita con PUT (reemplaza el conductor completo); no admite PATCH.
   */
  updateDriver(driverId: string, payload: UpdateDriverPayload): Observable<Driver> {
    const body = this.assembler.toUpdateBodyFromPayload(payload);
    return this.http.put<DriverResource>(`${driversUrl}/${driverId}`, body).pipe(
      map((resource) => this.assembler.toEntityFromResource(resource)),
      catchError(this.handleError(`Failed to update driver ${driverId}`)),
    );
  }

  delete(driverId: string): Observable<void> {
    return this.http.delete<void>(`${driversUrl}/${driverId}`).pipe(
      catchError(this.handleError(`Failed to delete driver with id ${driverId}`)),
    );
  }
}
