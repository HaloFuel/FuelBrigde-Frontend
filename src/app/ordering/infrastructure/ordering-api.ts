import { Injectable } from '@angular/core';
import { BaseApi } from '../../shared/infrastructure/base-api';
import { RequestsApiEndpoint } from './requests-api-endpoint';
import { OrdersApiEndpoint } from './orders-api-endpoint';
import { Request } from '../domain/model/request.entity';
import { Order } from '../domain/model/order.entity';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OrderingApi extends BaseApi {
  private readonly requestsEndpoint: RequestsApiEndpoint;
  private readonly ordersEndpoint: OrdersApiEndpoint;

  constructor(http: HttpClient) {
    super();
    this.requestsEndpoint = new RequestsApiEndpoint(http);
    this.ordersEndpoint = new OrdersApiEndpoint(http);
  }

  getRequestsByBuyerCompany(buyerCompanyId: string): Observable<Request[]> {
    return this.requestsEndpoint.getByBuyerCompany(buyerCompanyId);
  }

  getRequestsByProvider(providerId: string): Observable<Request[]> {
    return this.requestsEndpoint.getByProvider(providerId);
  }

  getOrdersByCompany(companyId: string): Observable<Order[]> {
    return this.ordersEndpoint.getByCompany(companyId);
  }

  getOrdersByProvider(providerId: string): Observable<Order[]> {
    return this.ordersEndpoint.getByProvider(providerId);
  }

  getRequestById(id: string): Observable<Request> {
    return this.requestsEndpoint.getById(id);
  }

  getOrderById(id: string): Observable<Order> {
    return this.ordersEndpoint.getById(id);
  }

  createRequest(request: Request): Observable<Request> {
    return this.requestsEndpoint.create(request);
  }

  acceptRequest(id: string): Observable<Order> {
    return this.requestsEndpoint.accept(id);
  }

  rejectRequest(id: string, reason: string): Observable<Request> {
    return this.requestsEndpoint.reject(id, reason);
  }

  confirmOrder(id: string): Observable<Order> {
    return this.ordersEndpoint.confirm(id);
  }

  cancelOrder(id: string): Observable<Order> {
    return this.ordersEndpoint.cancel(id);
  }
}
