export const environment = {
  production: false,
  // Base API URL: API Gateway local de docker-compose (puerto 8090), que enruta a cada microservicio
  serverBasePath: 'http://localhost:8090/api/v1',
  // IAM (Identity and Access Management)
  iamSignInEndpointPath: '/authentication/sign-in',
  iamSignUpEndpointPath: '/authentication/sign-up',
  iamSignOutEndpointPath: '/authentication/sign-out',
  iamRecoverPasswordEndpointPath: '/authentication/forgot-password',
  iamUsersEndpointPath: '/users',
  // Inventory (Productos e Inventario)
  inventoryEndpointPath: '/fuel-products',
  inventoryProductsEndpointPath: '/inventory',
  inventoryStockEndpointPath: '/inventory',
  // Ordering (Solicitudes y Órdenes)
  orderingRequestsEndpointPath: '/fuel-requests',
  orderingOrdersEndpointPath: '/fuel-orders',
  // Fulfillment (Logística y Despacho)
  fulfillmentVehiclesEndpointPath: '/vehicles',
  fulfillmentDriversEndpointPath: '/drivers',
  fulfillmentDeliveriesEndpointPath: '/deliveries',
  // Payment (Transacciones y Pagos)
  paymentTransactionsEndpointPath: '/payment/transactions',
  paymentPaymentsEndpointPath: '/payment/payments',
  // Notification (Notificaciones)
  notificationEndpointPath: '/notifications',
  // Reporting (Reportes y Analytics)
  reportingReportsEndpointPath: '/reporting/reports',
  reportingKpisEndpointPath: '/reporting/kpis',
  reportingSalesEndpointPath: '/reporting/sales',
  reportingConsumptionEndpointPath: '/reporting/consumption',
  reportingMonthlyRevenueEndpointPath: '/monthly-revenue',  // ← agregar esto

};
