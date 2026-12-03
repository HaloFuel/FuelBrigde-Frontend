export const environment = {
  production: true,

  // Base API URL: URL pública del API Gateway en Azure Container Apps.
  serverBasePath: 'https://ca-fuelbridge-gateway-dev.redbeach-0077ee2f.eastus2.azurecontainerapps.io/api/v1',
  // IAM (Identity and Access Management)
  iamSignInEndpointPath: '/authentication/sign-in',
  iamSignUpEndpointPath: '/authentication/sign-up',
  iamSignOutEndpointPath: '/authentication/sign-out',
  iamRecoverPasswordEndpointPath: '/authentication/forgot-password',
  iamUsersEndpointPath: '/users',
  iamBuyerCompaniesEndpointPath: '/buyer-companies',
  iamProviderCompaniesEndpointPath: '/provider-companies',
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
  // Payment (Pagos): el servicio de Payment expone /api/v1/payments
  paymentPaymentsEndpointPath: '/payments',
  // Notification (Notificaciones)
  notificationEndpointPath: '/notifications',
  // Reporting (Analytics)
  reportingAnalyticsEndpointPath: '/analytics',
};
