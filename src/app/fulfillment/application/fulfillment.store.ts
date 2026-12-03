import { Injectable, signal, computed } from '@angular/core';
import { retry } from 'rxjs';
import { FulfillmentApi } from '../infrastructure/fulfillment-api';
import { Vehicle, CreateVehiclePayload, UpdateVehiclePayload } from '../domain/model/vehicle.entity';
import { Driver, CreateDriverPayload, UpdateDriverPayload } from '../domain/model/driver.entity';
import { Delivery, CreateDeliveryPayload } from '../domain/model/delivery.entity';

/**
 * @summary Store de estado para el BC Fulfillment.
 * @remarks Gestiona estado de vehículos, conductores y entregas usando signals.
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class FulfillmentStore {
  // ── State ────────────────────────────────────────────────────────────────
  private readonly _vehicleList = signal<Vehicle[]>([]);
  private readonly _selectedVehicle = signal<Vehicle | null>(null);
  private readonly _driverList = signal<Driver[]>([]);
  private readonly _selectedDriver = signal<Driver | null>(null);
  private readonly _deliveryList = signal<Delivery[]>([]);
  private readonly _selectedDelivery = signal<Delivery | null>(null);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _error = signal<string>('');
  private readonly _successMsg = signal<string>('');

  // ── Public Readonly Signals ──────────────────────────────────────────────
  public readonly vehicleList = this._vehicleList.asReadonly();
  public readonly selectedVehicle = this._selectedVehicle.asReadonly();
  public readonly driverList = this._driverList.asReadonly();
  public readonly selectedDriver = this._selectedDriver.asReadonly();
  public readonly deliveryList = this._deliveryList.asReadonly();
  public readonly selectedDelivery = this._selectedDelivery.asReadonly();
  public readonly isLoading = this._isLoading.asReadonly();
  public readonly error = this._error.asReadonly();
  public readonly successMsg = this._successMsg.asReadonly();

  // ── Computed ─────────────────────────────────────────────────────────────
  public readonly availableVehicles = computed(() =>
    this._vehicleList().filter((vehicle) => vehicle.status === 'AVAILABLE'),
  );

  public readonly inRouteVehicles = computed(() =>
    this._vehicleList().filter((vehicle) => vehicle.status === 'IN_ROUTE'),
  );

  public readonly availableDrivers = computed(() =>
    this._driverList().filter((driver) => driver.status === 'AVAILABLE'),
  );

  public readonly assignedDrivers = computed(() =>
    this._driverList().filter((driver) => driver.status === 'ASSIGNED'),
  );

  public readonly activeDeliveries = computed(() =>
    this._deliveryList().filter(
      (delivery) => delivery.status === 'SCHEDULED' || delivery.status === 'DISPATCHED',
    ),
  );

  public readonly completedDeliveries = computed(() =>
    this._deliveryList().filter((delivery) => delivery.status === 'DELIVERED'),
  );

  constructor(private api: FulfillmentApi) {}

  // ── Vehicle Operations ───────────────────────────────────────────────────
  loadVehiclesByProvider(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getVehiclesByProvider(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (vehicles) => {
          setTimeout(() => {
            this._vehicleList.set(vehicles);
            this._isLoading.set(false);
          }, 100);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load vehicles');
          this._isLoading.set(false);
        },
      });
  }

  loadAvailableVehicles(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getAvailableVehicles(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (vehicles) => {
          setTimeout(() => {
            this._vehicleList.set(vehicles);
            this._isLoading.set(false);
          }, 100);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load available vehicles');
          this._isLoading.set(false);
        },
      });
  }

  registerVehicle(payload: CreateVehiclePayload, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .registerVehicle(payload)
      .pipe(retry(2))
      .subscribe({
        next: (vehicle) => {
          this._vehicleList.update((list) => [...list, vehicle]);
          this._successMsg.set('Vehicle registered successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to register vehicle');
          this._isLoading.set(false);
        },
      });
  }

  loadVehicleById(vehicleId: string): void {
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .getVehicleById(vehicleId)
      .pipe(retry(2))
      .subscribe({
        next: (vehicle) => {
          this._selectedVehicle.set(vehicle);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load vehicle');
          this._isLoading.set(false);
        },
      });
  }

  /**
   * El backend edita con PUT (reemplaza el vehículo completo); se envían
   * todos los campos del formulario.
   */
  updateVehicle(vehicleId: string, payload: UpdateVehiclePayload, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .updateVehicle(vehicleId, payload)
      .pipe(retry(2))
      .subscribe({
        next: (vehicle) => {
          this._vehicleList.update((list) => list.map((v) => (v.id === vehicleId ? vehicle : v)));
          this._selectedVehicle.set(vehicle);
          this._successMsg.set('Vehicle updated successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to update vehicle');
          this._isLoading.set(false);
        },
      });
  }

  deleteVehicle(vehicleId: string): void {
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .deleteVehicle(vehicleId)
      .pipe(retry(2))
      .subscribe({
        next: () => {
          this._vehicleList.update((list) => list.filter((v) => v.id !== vehicleId));
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to delete vehicle');
          this._isLoading.set(false);
        },
      });
  }

  // ── Driver Operations ────────────────────────────────────────────────────
  loadDriversByProvider(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getDriversByProvider(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (drivers) => {
          setTimeout(() => {
            this._driverList.set(drivers);
            this._isLoading.set(false);
          }, 100);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load drivers');
          this._isLoading.set(false);
        },
      });
  }

  loadAvailableDrivers(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getAvailableDrivers(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (drivers) => {
          setTimeout(() => {
            this._driverList.set(drivers);
            this._isLoading.set(false);
          }, 100);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load available drivers');
          this._isLoading.set(false);
        },
      });
  }

  registerDriver(payload: CreateDriverPayload, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .registerDriver(payload)
      .pipe(retry(2))
      .subscribe({
        next: (driver) => {
          this._driverList.update((list) => [...list, driver]);
          this._successMsg.set('Driver registered successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to register driver');
          this._isLoading.set(false);
        },
      });
  }

  loadDriverById(driverId: string): void {
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .getDriverById(driverId)
      .pipe(retry(2))
      .subscribe({
        next: (driver) => {
          this._selectedDriver.set(driver);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load driver');
          this._isLoading.set(false);
        },
      });
  }

  /**
   * El backend edita con PUT (reemplaza el conductor completo); se envían
   * todos los campos del formulario.
   */
  updateDriver(driverId: string, payload: UpdateDriverPayload, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .updateDriver(driverId, payload)
      .pipe(retry(2))
      .subscribe({
        next: (driver) => {
          this._driverList.update((list) => list.map((d) => (d.id === driverId ? driver : d)));
          this._selectedDriver.set(driver);
          this._successMsg.set('Driver updated successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to update driver');
          this._isLoading.set(false);
        },
      });
  }

  deleteDriver(driverId: string): void {
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .deleteDriver(driverId)
      .pipe(retry(2))
      .subscribe({
        next: () => {
          this._driverList.update((list) => list.filter((d) => d.id !== driverId));
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to delete driver');
          this._isLoading.set(false);
        },
      });
  }

  // ── Delivery Operations ──────────────────────────────────────────────────
  loadDeliveriesByProvider(providerId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getDeliveriesByProvider(providerId)
      .pipe(retry(2))
      .subscribe({
        next: (deliveries) => {
          this._deliveryList.set(deliveries); // sin setTimeout
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load deliveries');
          this._isLoading.set(false);
        },
      });
  }

  loadDeliveryByOrder(orderId: string): void {
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getDeliveryByOrder(orderId)
      .pipe(retry(2))
      .subscribe({
        next: (delivery) => {
          setTimeout(() => {
            this._selectedDelivery.set(delivery);
            this._isLoading.set(false);
          }, 100);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load delivery');
          this._isLoading.set(false);
        },
      });
  }

  /**
   * POST /deliveries ejecuta la Saga completa del backend (valida conductor
   * y vehículo, reserva stock, despacha el pedido). Si falla, responde 404
   * o 409 con el motivo, que queda disponible en error().
   */
  createDelivery(payload: CreateDeliveryPayload, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .createDelivery(payload)
      .subscribe({
        next: (delivery) => {
          this._deliveryList.update((list) => [...list, delivery]);
          this._successMsg.set('Delivery scheduled successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to schedule delivery');
          this._isLoading.set(false);
        },
      });
  }

  dispatchDelivery(deliveryId: string, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .dispatchDelivery(deliveryId)
      .subscribe({
        next: (delivery) => {
          this._deliveryList.update((list) => list.map((d) => (d.id === deliveryId ? delivery : d)));
          this._successMsg.set('Delivery dispatched successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to dispatch delivery');
          this._isLoading.set(false);
        },
      });
  }

  completeDelivery(deliveryId: string, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .completeDelivery(deliveryId)
      .subscribe({
        next: (delivery) => {
          this._deliveryList.update((list) => list.map((d) => (d.id === deliveryId ? delivery : d)));
          this._successMsg.set('Delivery completed successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to complete delivery');
          this._isLoading.set(false);
        },
      });
  }

  failDelivery(deliveryId: string, reason: string, onSuccess?: () => void): void {
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .failDelivery(deliveryId, reason)
      .subscribe({
        next: (delivery) => {
          this._deliveryList.update((list) => list.map((d) => (d.id === deliveryId ? delivery : d)));
          this._successMsg.set('Delivery marked as failed');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to register delivery failure');
          this._isLoading.set(false);
        },
      });
  }

  // ── Utility ──────────────────────────────────────────────────────────────
  clearMessages(): void {
    this._error.set('');
    this._successMsg.set('');
  }
}
