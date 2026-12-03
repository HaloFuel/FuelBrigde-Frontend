
import { AfterViewChecked, Component, computed, inject, OnInit, ViewChild } from '@angular/core';
import { OrderingStore } from '../../../application/ordering.store';
import { IamStore } from '../../../../iam/application/iam.store';
import { hasPermission } from '../../../../iam/domain/access-policy';
import { Router } from '@angular/router';
import { Request } from '../../../domain/model/request.entity';
import { FormsModule } from '@angular/forms';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatNoDataRow } from '@angular/material/table';
import {
  MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatHeaderRow,
  MatHeaderRowDef, MatRow, MatRowDef, MatTable, MatTableDataSource
} from '@angular/material/table';
import { TranslatePipe } from '@ngx-translate/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatError, MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatChip, MatChipSet } from '@angular/material/chips';
import { MatTooltip } from '@angular/material/tooltip';
import { DatePipe } from '@angular/common';

import { createPaginatorIntl } from '../../../../paginator-intl';

@Component({
  selector: 'app-request-list',
  imports: [
    MatNoDataRow,
    DatePipe,
    FormsModule,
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
    MatButton,
    MatChip,
    MatChipSet,
    MatTooltip,
  ],
  providers: [
    {
      provide: MatPaginatorIntl,
      useFactory: createPaginatorIntl
    }
  ],
  templateUrl: './request-list.html',
  styleUrl: './request-list.css',
})
export class RequestList implements OnInit, AfterViewChecked {

  ngOnInit(): void {
    // Trae lo último de la sesión actual (p. ej. solicitudes nuevas de la contraparte).
    this.store.refresh();
  }

  ngAfterViewChecked(): void {
    if (this.dataSource().paginator !== this.paginator) {
      this.dataSource().paginator = this.paginator;
    }

    if (this.dataSource().sort !== this.sort) {
      this.dataSource().sort = this.sort;
    }
  }

  readonly store = inject(OrderingStore);
  protected router = inject(Router);
  private readonly iam = inject(IamStore);

  /** Aceptar/denegar es del proveedor; crear solicitudes, del comprador. */
  readonly isProvider = computed(() => hasPermission(this.iam.session(), 'ordering.review'));
  readonly isBuyer = computed(() => hasPermission(this.iam.session(), 'ordering.create'));

  displayedColumns: string[] = [
    'id',
    'productId',
    'quantity',
    'desiredDeliveryDate',
    'status',
    'actions'
  ];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dataSource = computed(() => {
    const source = new MatTableDataSource(this.store.pendingRequests());

    source.sort = this.sort;
    source.paginator = this.paginator;

    return source;
  });

  rejectingRequestId: string | null = null;
  rejectionReason = '';

  navigateToNew() {
    if (!this.isBuyer()) return;
    this.router.navigate(['/ordering/request-form']).then();
  }

  acceptRequest(request: Request) {
    if (!this.isProvider()) return;
    this.store.acceptRequest(request);
  }

  denyRequest(request: Request) {
    if (!this.isProvider()) return;
    // El backend exige un motivo para rechazar (POST /fuel-requests/{id}/reject).
    const reason = window.prompt('Motivo del rechazo:');

    if (reason && reason.trim()) {
      this.store.rejectRequest(request.id, reason.trim());
    }
  }

  deleteRequest(id: string) {
    if (!this.isProvider()) return;
    const reason = window.prompt('Motivo del rechazo:');

    if (reason && reason.trim()) {
      this.store.rejectRequest(id, reason.trim());
    }
  }

  shortId(id: string): string {
    return id.length > 8 ? `${id.substring(0, 8)}…` : id;
  }

  statusClass(status: string): string {
    return status.toLowerCase().replace('_', '-');
  }

}
