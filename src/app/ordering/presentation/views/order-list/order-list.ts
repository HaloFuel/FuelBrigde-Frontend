import { AfterViewChecked, Component, computed, inject, OnInit, ViewChild } from '@angular/core';
import { OrderingStore } from '../../../application/ordering.store';
import { Router } from '@angular/router';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatNoDataRow } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import {
  MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatHeaderRow,
  MatHeaderRowDef, MatRow, MatRowDef, MatTable, MatTableDataSource
} from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatError } from '@angular/material/input';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatChip, MatChipSet } from '@angular/material/chips';
import { MatTooltip } from '@angular/material/tooltip';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-order-list',
  imports: [
    MatNoDataRow,
    DecimalPipe,
    TranslatePipe,
    MatProgressSpinner,
    MatError,
    MatTable,
    MatSort,
    MatColumnDef,
    MatHeaderCell,
    MatCell,
    MatHeaderCellDef,
    MatSortHeader,
    MatCellDef,
    MatIconButton,
    MatIcon,
    MatHeaderRow,
    MatHeaderRowDef,
    MatRow,
    MatRowDef,
    MatPaginator,
    MatChip,
    MatChipSet,
    MatTooltip,
  ],
  templateUrl: './order-list.html',
  styleUrl: './order-list.css',
})
export class OrderList implements OnInit, AfterViewChecked {

  readonly store = inject(OrderingStore);
  protected router = inject(Router);

  ngOnInit(): void {
    // Trae el estado actual de las órdenes (las cambian la Saga y Payment).
    this.store.refresh();
  }

  /**
   * Sprint 1 - US-12
   * Gets the dispatched orders count from OrderingStore.
   * Keeps the order counter logic centralized.
   */
  readonly dispatchedCount = this.store.dispatchedOrderCount;

  displayedColumns: string[] = [
    'id',
    'requestId',
    'quantity',
    'totalAmount',
    'status',
    'actions'
  ];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dataSource = computed(() => {
    const source = new MatTableDataSource(this.store.orders());
    source.sort = this.sort;
    source.paginator = this.paginator;
    return source;
  });

  ngAfterViewChecked(): void {
    if (this.dataSource().paginator !== this.paginator) {
      this.dataSource().paginator = this.paginator;
    }

    if (this.dataSource().sort !== this.sort) {
      this.dataSource().sort = this.sort;
    }
  }

  viewOrder(id: string) {
    this.router.navigate(['/ordering/order-detail', id]).then();
  }

  deleteOrder(id: string) {
    // El backend no borra pedidos; esta acción cancela el pedido (POST /fuel-orders/{id}/cancel).
    if (!window.confirm('¿Cancelar esta orden? Esta acción no se puede deshacer.')) {
      return;
    }
    this.store.cancelOrder(id);
  }

  shortId(id: string): string {
    return id.length > 8 ? `${id.substring(0, 8)}…` : id;
  }

  statusClass(status: string): string {
    return status.toLowerCase();
  }

}
