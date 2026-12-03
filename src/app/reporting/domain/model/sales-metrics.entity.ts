import { BaseEntity } from '../../../shared/domain/model/base-entity';

export interface MonthlyRevenue {
  month: string; // "YYYY-MM"
  monthIndex: number;
  amount: number;
}

/**
 * @summary Entidad de dominio para analítica de ventas de un proveedor.
 * @remarks Refleja ProviderAnalyticsResource del backend (fuelbridge-reporting-service):
 * totalOrders, confirmedOrders (CONFIRMED o DELIVERED), cancelledOrders e
 * ingresos de pagos COMPLETED agrupados por mes en monthlyRevenue.
 * @author FuelBridge Platform
 */
export class SalesMetrics implements BaseEntity {
  id: string;
  providerId: string;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  monthlyRevenue: MonthlyRevenue[];

  constructor(params: {
    id: string;
    providerId: string;
    totalOrders: number;
    confirmedOrders: number;
    cancelledOrders: number;
    totalRevenue: number;
    monthlyRevenue: MonthlyRevenue[];
  }) {
    this.id = params.id;
    this.providerId = params.providerId;
    this.totalOrders = params.totalOrders;
    this.confirmedOrders = params.confirmedOrders;
    this.cancelledOrders = params.cancelledOrders;
    this.totalRevenue = params.totalRevenue;
    this.monthlyRevenue = params.monthlyRevenue;
  }
}
