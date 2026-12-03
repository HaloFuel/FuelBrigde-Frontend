import { IamStore } from '../../iam/application/iam.store';
import { SessionState } from '../../iam/application/session-state';
import { companyForRole, hasPermission } from '../../iam/domain/access-policy';
import { Injectable, signal, computed, inject } from '@angular/core';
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
  private readonly iam = inject(IamStore);
  private readonly scope = new SessionState();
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
  public readonly vehicleList = computed(() => this.scope.current() ? this._vehicleList() : []);
  public readonly selectedVehicle = computed(() => this.scope.current() ? this._selectedVehicle() : null);
  public readonly driverList = computed(() => this.scope.current() ? this._driverList() : []);
  public readonly selectedDriver = computed(() => this.scope.current() ? this._selectedDriver() : null);
  public readonly deliveryList = computed(() => this.scope.current() ? this._deliveryList() : []);
  public readonly selectedDelivery = computed(() => this.scope.current() ? this._selectedDelivery() : null);
  public readonly isLoading = this._isLoading.asReadonly();
  public readonly error = this._error.asReadonly();
  public readonly successMsg = this._successMsg.asReadonly();

  // ── Computed ─────────────────────────────────────────────────────────────
  public readonly availableVehicles = computed(() =>
    this.vehicleList().filter((vehicle) => vehicle.status === 'AVAILABLE'),
  );

  public readonly inRouteVehicles = computed(() =>
    this.vehicleList().filter((vehicle) => vehicle.status === 'IN_ROUTE'),
  );

  public readonly availableDrivers = computed(() =>
    this.driverList().filter((driver) => driver.status === 'AVAILABLE'),
  );

  public readonly assignedDrivers = computed(() =>
    this.driverList().filter((driver) => driver.status === 'ASSIGNED'),
  );

  public readonly activeDeliveries = computed(() =>
    this.deliveryList().filter(
      (delivery) => delivery.status === 'SCHEDULED' || delivery.status === 'DISPATCHED',
    ),
  );

  public readonly completedDeliveries = computed(() =>
    this.deliveryList().filter((delivery) => delivery.status === 'DELIVERED'),
  );

  constructor(private api: FulfillmentApi) {
    this.scope.onChange(() => {
      this._vehicleList.set([]); this._driverList.set([]); this._deliveryList.set([]);
      this._selectedVehicle.set(null); this._selectedDriver.set(null); this._selectedDelivery.set(null);
      this._isLoading.set(false); this._error.set(''); this._successMsg.set('');
    });
  }

  // ── Vehicle Operations ───────────────────────────────────────────────────
  loadVehiclesByProvider(providerId: string): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getVehiclesByProvider(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (vehicles) => {
          if (vehicles.some(item => item.providerId !== providerId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._vehicleList.set(vehicles);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load vehicles');
          this._isLoading.set(false);
        },
      });
  }

  loadAvailableVehicles(providerId: string): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getAvailableVehicles(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (vehicles) => {
          if (vehicles.some(item => item.providerId !== providerId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._vehicleList.set(vehicles);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load available vehicles');
          this._isLoading.set(false);
        },
      });
  }

  registerVehicle(payload: CreateVehiclePayload, onSuccess?: () => void): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (payload.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .registerVehicle(payload)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (vehicle) => {
          if (vehicle.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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

  loadVehicleById(vehicleId: string, onSuccess?: () => void): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._selectedVehicle.set(null);
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .getVehicleById(vehicleId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (vehicle) => {
          if (vehicle.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._selectedVehicle.set(vehicle);
          this._isLoading.set(false);
          onSuccess?.();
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .updateVehicle(vehicleId, payload)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (vehicle) => {
          if (vehicle.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .deleteVehicle(vehicleId)
      .pipe(this.scope.request, retry(2))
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getDriversByProvider(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (drivers) => {
          if (drivers.some(item => item.providerId !== providerId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._driverList.set(drivers);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load drivers');
          this._isLoading.set(false);
        },
      });
  }

  loadAvailableDrivers(providerId: string): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getAvailableDrivers(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (drivers) => {
          if (drivers.some(item => item.providerId !== providerId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._driverList.set(drivers);
          this._isLoading.set(false);
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to load available drivers');
          this._isLoading.set(false);
        },
      });
  }

  registerDriver(payload: CreateDriverPayload, onSuccess?: () => void): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (payload.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .registerDriver(payload)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (driver) => {
          if (driver.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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

  loadDriverById(driverId: string, onSuccess?: () => void): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._selectedDriver.set(null);
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .getDriverById(driverId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (driver) => {
          if (driver.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._selectedDriver.set(driver);
          this._isLoading.set(false);
          onSuccess?.();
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .updateDriver(driverId, payload)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (driver) => {
          if (driver.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this.api
      .deleteDriver(driverId)
      .pipe(this.scope.request, retry(2))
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getDeliveriesByProvider(providerId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (deliveries) => {
          if (deliveries.some(item => item.providerId !== providerId)) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');

    this.api
      .getDeliveryByOrder(orderId)
      .pipe(this.scope.request, retry(2))
      .subscribe({
        next: (delivery) => {
          if (delivery.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
          this._selectedDelivery.set(delivery);
          this._isLoading.set(false);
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
  createDelivery(payload: CreateDeliveryPayload, onSuccess?: () => void, onError?: () => void): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    if (payload.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .createDelivery(payload).pipe(this.scope.request)
      .subscribe({
        next: (delivery) => {
          if (delivery.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); onError?.(); return; }
          this._deliveryList.update((list) => [...list, delivery]);
          this._successMsg.set('Delivery scheduled successfully');
          this._isLoading.set(false);
          onSuccess?.();
        },
        error: (err) => {
          this._error.set(err.message || 'Failed to schedule delivery');
          onError?.();
          this._isLoading.set(false);
        },
      });
  }

  dispatchDelivery(deliveryId: string, onSuccess?: () => void): void {
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .dispatchDelivery(deliveryId).pipe(this.scope.request)
      .subscribe({
        next: (delivery) => {
          if (delivery.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .completeDelivery(deliveryId).pipe(this.scope.request)
      .subscribe({
        next: (delivery) => {
          if (delivery.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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
    if (!hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this._isLoading.set(true);
    this._error.set('');
    this._successMsg.set('');

    this.api
      .failDelivery(deliveryId, reason).pipe(this.scope.request)
      .subscribe({
        next: (delivery) => {
          if (delivery.providerId !== companyForRole(this.iam.session(), 'ROLE_PROVIDER')) { this._error.set('access.denied'); this._isLoading.set(false); return; }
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
