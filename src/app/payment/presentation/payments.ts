import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import { PaymentsStore } from '../application/payments.store';
import { PaymentMethod } from '../domain/model/payment.entity';

@Component({
  selector: 'app-payments', providers: [PaymentsStore],
  imports: [CommonModule, FormsModule, MatButtonModule, MatFormFieldModule, MatSelectModule, MatInputModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="page">
      <h1>{{ 'payments.title' | translate }}</h1>
      <p>{{ 'payments.instructions' | translate }}</p>
      <button mat-stroked-button (click)="store.refresh()" [disabled]="store.busy()">{{ 'mvp.refresh' | translate }}</button>
      @if (store.error()) { <p role="alert">{{ store.error() | translate }}</p> }
      @if (store.busy()) { <mat-spinner diameter="32" /> }
      <form (ngSubmit)="store.register(orderId, method)">
        <mat-form-field><mat-label>{{ 'mvp.order' | translate }}</mat-label>
          <mat-select name="order" [(ngModel)]="orderId" required>
            @for (order of store.registerableOrders(); track order.id) {
                <mat-option [value]="order.id">#{{ order.id }} — S/ {{ order.totalAmount | number:'1.2-2' }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field><mat-label>{{ 'payments.method' | translate }}</mat-label>
          <mat-select name="method" [(ngModel)]="method">
            @for (value of methods; track value) { <mat-option [value]="value">{{ 'payments.methods.' + value | translate }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <button mat-raised-button type="submit" [disabled]="!orderId || store.busy()">{{ 'payments.register' | translate }}</button>
      </form>
      @for (payment of store.payments(); track payment.id) {
        <section>
          <h3>#{{ payment.orderId }} — S/ {{ payment.amount | number:'1.2-2' }}</h3>
          <p>{{ 'payments.status.' + payment.status | translate }}</p>
          @if (store.canComplete(payment)) {
            <mat-form-field><mat-label>{{ 'payments.reference' | translate }}</mat-label>
              <input matInput [(ngModel)]="references[payment.id]" [name]="'reference-' + payment.id" />
            </mat-form-field>
            <button mat-raised-button (click)="store.complete(payment.id, references[payment.id] || '')" [disabled]="store.busy() || !references[payment.id]?.trim()">{{ 'payments.complete' | translate }}</button>
          } @else if (payment.status === 'PENDING') { <p>{{ 'payments.after-receipt' | translate }}</p> }
          @if (payment.transactionReference) { <p>{{ payment.transactionReference }}</p> }
        </section>
      } @empty { @if (!store.busy()) { <p>{{ 'payments.empty' | translate }}</p> } }
    </div>`,
  styles: [`.page { padding:24px; } form { display:flex; gap:16px; flex-wrap:wrap; align-items:center; } section { padding:16px; margin-top:16px; background:white; border-radius:8px; }`],
})
export class Payments {
  readonly store = inject(PaymentsStore);
  orderId = '';
  method: PaymentMethod = 'BANK_TRANSFER';
  readonly methods: PaymentMethod[] = ['BANK_TRANSFER', 'CREDIT_CARD', 'DEBIT_CARD', 'CASH'];
  references: Record<string, string> = {};
}
