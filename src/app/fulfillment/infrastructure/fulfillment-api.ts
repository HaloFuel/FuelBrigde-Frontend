import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApi } from '../../shared/infrastructure/base-api';

import { Vehicle, CreateVehiclePayload, UpdateVehiclePayload } from '../domain/model/vehicle.entity';
import { Driver, CreateDriverPayload, UpdateDriverPayload } from '../domain/model/driver.entity';
import { Delivery, CreateDeliveryPayload } from '../domain/model/delivery.entity';

import { VehicleApiEndpoint } from './vehicle-api-endpoint';
import { DriverApiEndpoint } from './driver-api-endpoint';
import { DeliveryApiEndpoint } from './delivery-api-endpoint';


/**
 * @summary API gateway para el bounded context Fulfillment.
 * @remarks Agrega VehicleApiEndpoint, DriverApiEndpoint y DeliveryApiEndpoint,
 * exponiendo operaciones de logística y despacho al application layer.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class FulfillmentApi extends BaseApi {
  private readonly _vehicleEndpoint: VehicleApiEndpoint;
  private readonly _driverEndpoint: DriverApiEndpoint;
  private readonly _deliveryEndpoint: DeliveryApiEndpoint;

  constructor(http: HttpClient) {
    super();
    this._vehicleEndpoint = new VehicleApiEndpoint(http);
    this._driverEndpoint = new DriverApiEndpoint(http);
    this._deliveryEndpoint = new DeliveryApiEndpoint(http);
  }

  // ── Vehicles ─────────────────────────────────────────────────────────────
  getVehiclesByProvider(providerId: string): Observable<Vehicle[]> {
    return this._vehicleEndpoint.getVehiclesByProvider(providerId);
  }

  getAvailableVehicles(providerId: string): Observable<Vehicle[]> {
    return this._vehicleEndpoint.getAvailableVehicles(providerId);
  }

  getVehicleById(vehicleId: string): Observable<Vehicle> {
    return this._vehicleEndpoint.getById(vehicleId);
  }

  registerVehicle(payload: CreateVehiclePayload): Observable<Vehicle> {
    return this._vehicleEndpoint.registerVehicle(payload);
  }

  updateVehicle(vehicleId: string, payload: UpdateVehiclePayload): Observable<Vehicle> {
    return this._vehicleEndpoint.updateVehicle(vehicleId, payload);
  }

  deleteVehicle(vehicleId: string): Observable<void> {
    return this._vehicleEndpoint.delete(vehicleId);
  }

  // ── Drivers ──────────────────────────────────────────────────────────────
  getDriversByProvider(providerId: string): Observable<Driver[]> {
    return this._driverEndpoint.getDriversByProvider(providerId);
  }

  getAvailableDrivers(providerId: string): Observable<Driver[]> {
    return this._driverEndpoint.getAvailableDrivers(providerId);
  }

  getDriverById(driverId: string): Observable<Driver> {
    return this._driverEndpoint.getById(driverId);
  }

  registerDriver(payload: CreateDriverPayload): Observable<Driver> {
    return this._driverEndpoint.registerDriver(payload);
  }

  updateDriver(driverId: string, payload: UpdateDriverPayload): Observable<Driver> {
    return this._driverEndpoint.updateDriver(driverId, payload);
  }

  deleteDriver(driverId: string): Observable<void> {
    return this._driverEndpoint.delete(driverId);
  }

  // ── Deliveries ───────────────────────────────────────────────────────────
  getDeliveriesByProvider(providerId: string): Observable<Delivery[]> {
    return this._deliveryEndpoint.getDeliveriesByProvider(providerId);
  }

  getDeliveryByOrder(orderId: string): Observable<Delivery> {
    return this._deliveryEndpoint.getByOrder(orderId);
  }

  createDelivery(payload: CreateDeliveryPayload): Observable<Delivery> {
    return this._deliveryEndpoint.createDelivery(payload);
  }

  dispatchDelivery(deliveryId: string): Observable<Delivery> {
    return this._deliveryEndpoint.dispatchDelivery(deliveryId);
  }

  completeDelivery(deliveryId: string): Observable<Delivery> {
    return this._deliveryEndpoint.completeDelivery(deliveryId);
  }

  failDelivery(deliveryId: string, reason: string): Observable<Delivery> {
    return this._deliveryEndpoint.failDelivery(deliveryId, reason);
  }
}
