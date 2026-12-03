import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DashboardApiService {

  private http = inject(HttpClient);

  private serverUrl = environment.serverBasePath;

  getInventory(providerId: string) {
    return this.http.get<any[]>(`${this.serverUrl}${environment.inventoryEndpointPath}/provider/${providerId}`);
  }

  getOrdersByProvider(providerId: string) {
    return this.http.get<any[]>(`${this.serverUrl}${environment.orderingOrdersEndpointPath}/provider/${providerId}`);
  }

  getOrdersByCompany(companyId: string) {
    return this.http.get<any[]>(`${this.serverUrl}${environment.orderingOrdersEndpointPath}/company/${companyId}`);
  }

}
