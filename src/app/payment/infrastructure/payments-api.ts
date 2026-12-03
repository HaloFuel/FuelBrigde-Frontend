import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';
import { Payment, PaymentMethod } from '../domain/model/payment.entity';

interface PaymentResource extends Omit<Payment, 'id' | 'orderId' | 'companyId'> { id: number; orderId: number; companyId: number; }
const payment = (resource: PaymentResource): Payment => ({ ...resource, id: String(resource.id), orderId: String(resource.orderId), companyId: String(resource.companyId) });

@Injectable({ providedIn: 'root' })
export class PaymentsApi extends ErrorHandlingEnabledBaseType {
  private readonly http = inject(HttpClient);
  private readonly url = environment.serverBasePath + environment.paymentPaymentsEndpointPath;
  getByCompany(id: string) {
    return this.http.get<PaymentResource[]>(this.url + '/company/' + id).pipe(map(rows => rows.map(payment)), catchError(this.handleError('Failed to load payments')));
  }
  create(orderId: string, companyId: string, amount: number, paymentMethod: PaymentMethod) {
    return this.http.post<PaymentResource>(this.url, { orderId: Number(orderId), companyId: Number(companyId), amount, paymentMethod })
      .pipe(map(payment), catchError(this.handleError('Failed to record payment')));
  }
  complete(id: string, transactionReference: string) {
    return this.http.post<PaymentResource>(this.url + '/' + id + '/complete', { transactionReference })
      .pipe(map(payment), catchError(this.handleError('Failed to complete payment')));
  }
}
