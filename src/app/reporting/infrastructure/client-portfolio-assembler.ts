import { ClientPortfolio } from '../domain/model/client-portfolio.entity';
import { BuyerCompanyResource, FuelOrderResource } from './client-portfolio-response';

const INACTIVE_STATUSES = ['DELIVERED', 'CANCELLED'];

/**
 * @summary Assembler para construir el portafolio de clientes.
 * @remarks El backend no tiene un endpoint de "cartera de clientes": se
 * arma agrupando los pedidos reales del proveedor (FuelOrderResource) por
 * companyId y enriqueciendo cada grupo con el nombre y sector real de la
 * empresa (BuyerCompanyResource).
 * @author FuelBridge Platform
 */
export class ClientPortfolioAssembler {
  buildPortfolio(
    orders: FuelOrderResource[],
    companiesById: Map<number, BuyerCompanyResource>,
  ): ClientPortfolio[] {
    const ordersByCompany = new Map<number, FuelOrderResource[]>();
    orders.forEach((order) => {
      const group = ordersByCompany.get(order.companyId) ?? [];
      group.push(order);
      ordersByCompany.set(order.companyId, group);
    });

    return Array.from(ordersByCompany.entries()).map(([companyId, companyOrders]) => {
      const company = companiesById.get(companyId);
      const totalVolume = companyOrders.reduce((sum, o) => sum + o.requestedQuantity, 0);
      const totalCost = companyOrders.reduce((sum, o) => sum + o.totalPrice, 0);
      const activeOrders = companyOrders.filter((o) => !INACTIVE_STATUSES.includes(o.status)).length;
      const lastActiveDate = companyOrders
        .map((o) => o.scheduledDate)
        .sort()
        .at(-1) ?? '';

      return new ClientPortfolio({
        id: String(companyId),
        providerId: String(companyOrders[0].providerId),
        companyName: company?.name ?? `Company ${companyId}`,
        sector: company?.sector ?? '',
        totalVolume,
        totalCost,
        activeOrders,
        lastActiveDate,
        status: activeOrders > 0 ? 'ACTIVE' : 'INACTIVE',
        createdAt: lastActiveDate,
      });
    });
  }
}
