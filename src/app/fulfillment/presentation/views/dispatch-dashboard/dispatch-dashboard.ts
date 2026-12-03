import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { OrderingStore } from '../../../../ordering/application/ordering.store';
import { companyForRole, hasPermission } from '../../../../iam/domain/access-policy';
import { fuelUnit } from '../../../../shared/domain/fuel-unit';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { FulfillmentStore } from '../../../application/fulfillment.store';
import { IamStore } from '../../../../iam/application/iam.store';

/**
 * @summary Vista de dashboard de despacho.
 * @remarks Muestra resumen de recursos disponibles y entregas activas.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-dispatch-dashboard',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatFormFieldModule, MatSelectModule, MatInputModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    RouterModule,
    TranslatePipe,
  ],
  templateUrl: './dispatch-dashboard.html',
  styleUrl: './dispatch-dashboard.css',
})
export class DispatchDashboard implements OnInit {
  protected readonly store = inject(FulfillmentStore);
  private readonly iam = inject(IamStore);

  readonly ordering = inject(OrderingStore);
  readonly scheduling = signal(false);
  readonly assignmentError = signal('');
  orderId = '';
  vehicleId = '';
  driverId = '';
  scheduledDate = '';
  readonly pendingOrders = computed(() => this.ordering.orders().filter(o => o.status === 'PENDING' && !this.store.deliveryList().some(d => d.orderId === o.id)));

  assign(): void {
    if (this.scheduling() || !hasPermission(this.iam.session(), 'fulfillment.manage')) return;
    this.assignmentError.set('');
    const providerId = companyForRole(this.iam.session(), 'ROLE_PROVIDER');
    const order = this.pendingOrders().find(o => o.id === this.orderId && o.providerId === providerId);
    const vehicle = this.store.availableVehicles().find(v => v.id === this.vehicleId && v.providerId === providerId);
    const driver = this.store.availableDrivers().find(d => d.id === this.driverId && d.providerId === providerId);
    const request = this.ordering.requests().find(r => r.id === order?.requestId);
    const unit = fuelUnit(request?.unit || order?.unit || '');
    if (!providerId || !order || !vehicle || !driver || !this.scheduledDate || !Number.isFinite(new Date(this.scheduledDate).getTime())) {
      this.assignmentError.set('mvp.assignment-invalid'); return;
    }
    if (!unit || fuelUnit(vehicle.unit) !== unit || vehicle.capacity < order.quantity) {
      this.assignmentError.set('mvp.capacity-unit'); return;
    }
    this.scheduling.set(true);
    this.store.createDelivery({ providerId, orderId: order.id, vehicleId: vehicle.id, driverId: driver.id, scheduledDate: this.scheduledDate }, () => {
      this.scheduling.set(false); this.orderId = ''; this.vehicleId = ''; this.driverId = '';
      this.loadDashboardData();
    }, () => this.scheduling.set(false));
  }

  protected readonly displayedColumns: string[] = [
    'orderId',
    'vehicleId',
    'driverId',
    'status',
    'scheduledDate',
  ];

  ngOnInit(): void {
    this.loadDashboardData();
  }

  protected loadDashboardData(): void {
    this.ordering.refresh();
    const providerId = this.iam.providerId() ?? '';
    this.store.loadVehiclesByProvider(providerId);
    this.store.loadDriversByProvider(providerId);
    this.store.loadDeliveriesByProvider(providerId);
  }

  protected onRefresh(): void {
    this.loadDashboardData();
  }

  protected getStatusClass(status: string): string {
    return status.toLowerCase().replace(/_/g, '-');
  }

  protected getVehiclePlate(vehicleId: string): string {
    const vehicle = this.store.vehicleList().find(v => v.id === vehicleId);
    return vehicle ? vehicle.licensePlate : vehicleId;
  }

  protected getDriverName(driverId: string): string {
    const driver = this.store.driverList().find(d => d.id === driverId);
    return driver ? `${driver.firstName} ${driver.lastName}` : driverId;
  }
}
