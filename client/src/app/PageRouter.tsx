import { lazy, Suspense, type ComponentType } from 'react';
import RouteErrorBoundary from '../components/RouteErrorBoundary.tsx';
import { uiText } from '../lib/i18n.ts';
import type { RouteState, TenantMeta } from '../types/erp.ts';

const EntityListPage = lazy(() => import('../features/entities/EntityListPage'));
const EntityDetailPage = lazy(() => import('../features/entities/EntityDetailPage'));
const EventsPage = lazy(() => import('../features/events/EventsPage'));
const HomePage = lazy(() => import('../features/dashboard/HomePage'));
const NotFoundPage = lazy(() => import('../features/auth/NotFoundPage'));
const ModuleOverviewPage = lazy(() => import('../features/dashboard/ModuleOverviewPage'));
const AccountingReportsPage = lazy(() => import('../features/accounting/AccountingReportsPage'));
const InventoryReplenishmentPage = lazy(() => import('../features/inventory/InventoryReplenishmentPage'));
const InventoryLocationStockPage = lazy(() => import('../features/inventory/InventoryLocationStockPage'));
const InventoryQualityHoldsPage = lazy(() => import('../features/inventory/InventoryQualityHoldsPage'));
const InventoryLotTraceabilityPage = lazy(() => import('../features/inventory/InventoryLotTraceabilityPage'));
const InventoryLotExpiryPage = lazy(() => import('../features/inventory/InventoryLotExpiryPage'));
const RestaurantKitchenBoardPage = lazy(() => import('../features/restaurant/RestaurantKitchenBoardPage'));
const LogisticsDeliveryBoardPage = lazy(() => import('../features/logistics/LogisticsDeliveryBoardPage'));
const HotelHousekeepingBoardPage = lazy(() => import('../features/hospitality/HotelHousekeepingBoardPage'));
const AssetDepreciationSchedulePage = lazy(() => import('../features/accounting/AssetDepreciationSchedulePage'));
const BudgetVariancePage = lazy(() => import('../features/accounting/BudgetVariancePage'));
const CrmPipelinePage = lazy(() => import('../features/crm/CrmPipelinePage'));
const MarketingCampaignPerformancePage = lazy(() => import('../features/crm/MarketingCampaignPerformancePage'));
const HelpdeskSlaPage = lazy(() => import('../features/operations/HelpdeskSlaPage'));
const BiReportsPage = lazy(() => import('../features/accounting/BiReportsPage'));
const ModuleSettingsPage = lazy(() => import('../features/settings/ModuleSettingsPage'));
const UsersSettingsPage = lazy(() => import('../features/settings/UsersSettingsPage'));
const RolesSettingsPage = lazy(() => import('../features/settings/RolesSettingsPage'));
const InventorySettingsPage = lazy(() => import('../features/inventory/InventorySettingsPage'));
const BudgetSettingsPage = lazy(() => import('../features/settings/BudgetSettingsPage'));
const CurrencySettingsPage = lazy(() => import('../features/settings/CurrencySettingsPage'));
const BusinessTimeSettingsPage = lazy(() => import('../features/settings/BusinessTimeSettingsPage'));
const TokensSettingsPage = lazy(() => import('../features/settings/TokensSettingsPage'));
const AuditSettingsPage = lazy(() => import('../features/settings/AuditSettingsPage'));
const FailuresSettingsPage = lazy(() => import('../features/settings/FailuresSettingsPage'));
const OutboxSettingsPage = lazy(() => import('../features/settings/OutboxSettingsPage'));
const FieldsSettingsPage = lazy(() => import('../features/settings/FieldsSettingsPage'));
const DataSettingsPage = lazy(() => import('../features/settings/DataSettingsPage'));
const MfaSettingsPage = lazy(() => import('../features/settings/MfaSettingsPage'));
const PosTerminalPage = lazy(() => import('../features/retail/PosTerminalPage'));
const ManufacturingWipPage = lazy(() => import('../features/manufacturing/ManufacturingWipPage'));
const ClinicWorkbenchPage = lazy(() => import('../features/healthcare/ClinicWorkbenchPage'));
const EcommerceOrderDeskPage = lazy(() => import('../features/ecommerce/EcommerceOrderDeskPage'));
const AgricultureOperationsPage = lazy(() => import('../features/agriculture/AgricultureOperationsPage'));
const HotelFrontDeskPage = lazy(() => import('../features/hospitality/HotelFrontDeskPage'));
const AutoServiceWorkshopPage = lazy(() => import('../features/automotive/AutoServiceWorkshopPage'));
const RestaurantServicePage = lazy(() => import('../features/restaurant/RestaurantServicePage'));
const WholesaleSalesDeskPage = lazy(() => import('../features/sales/WholesaleSalesDeskPage'));
const PharmacyWorkbenchPage = lazy(() => import('../features/pharmacy/PharmacyWorkbenchPage'));
const EducationWorkbenchPage = lazy(() => import('../features/education/EducationWorkbenchPage'));
const UtilitiesWorkbenchPage = lazy(() => import('../features/utilities/UtilitiesWorkbenchPage'));
const FinanceOperationsPage = lazy(() => import('../features/accounting/FinanceOperationsPage'));
const EventsOperationsPage = lazy(() => import('../features/events/EventsOperationsPage'));
const FieldServiceWorkbenchPage = lazy(() => import('../features/service/FieldServiceWorkbenchPage'));
const RealEstateWorkbenchPage = lazy(() => import('../features/real-estate/RealEstateWorkbenchPage'));
const ConstructionWorkbenchPage = lazy(() => import('../features/construction/ConstructionWorkbenchPage'));
const ProjectWorkbenchPage = lazy(() => import('../features/projects/ProjectWorkbenchPage'));
const SubscriptionWorkbenchPage = lazy(() => import('../features/subscriptions/SubscriptionWorkbenchPage'));
const CharityWorkbenchPage = lazy(() => import('../features/nonprofit/CharityWorkbenchPage'));
const ProfessionalServicesWorkbenchPage = lazy(() => import('../features/professional-services/ProfessionalServicesWorkbenchPage'));
const WellnessBookingPage = lazy(() => import('../features/subscriptions/WellnessBookingPage'));
const PurchasingWorkbenchPage = lazy(() => import('../features/purchasing/PurchasingWorkbenchPage'));
const PurchasingSourcingWorkbenchPage = lazy(() => import('../features/purchasing/PurchasingSourcingWorkbenchPage'));
const MaintenanceWorkbenchPage = lazy(() => import('../features/service/MaintenanceWorkbenchPage'));
const RecruitmentWorkbenchPage = lazy(() => import('../features/people/RecruitmentWorkbenchPage'));
const PayrollWorkbenchPage = lazy(() => import('../features/people/PayrollWorkbenchPage'));
const HrmOperationsPage = lazy(() => import('../features/people/HrmOperationsPage'));
const ExpenseWorkbenchPage = lazy(() => import('../features/accounting/ExpenseWorkbenchPage'));
const SalesReturnsWorkbenchPage = lazy(() => import('../features/sales/SalesReturnsWorkbenchPage'));
const BankReconciliationWorkbenchPage = lazy(() => import('../features/accounting/BankReconciliationWorkbenchPage'));
const AccountingPeriodClosePage = lazy(() => import('../features/accounting/AccountingPeriodClosePage'));
const AccountingAdjustmentRefundsPage = lazy(() => import('../features/accounting/AccountingAdjustmentRefundsPage'));
const AccountingSettlementWorkbenchPage = lazy(() => import('../features/accounting/AccountingSettlementWorkbenchPage'));
const InventoryStockCountWorkbenchPage = lazy(() => import('../features/inventory/InventoryStockCountWorkbenchPage'));
const EInvoiceWorkbenchPage = lazy(() => import('../features/accounting/EInvoiceWorkbenchPage'));
const HelpdeskWorkbenchPage = lazy(() => import('../features/operations/HelpdeskWorkbenchPage'));
const PerformanceWorkbenchPage = lazy(() => import('../features/people/PerformanceWorkbenchPage'));
const ApprovalWorkbenchPage = lazy(() => import('../features/operations/ApprovalWorkbenchPage'));
const ContractWorkbenchPage = lazy(() => import('../features/operations/ContractWorkbenchPage'));
const DocumentWorkbenchPage = lazy(() => import('../features/operations/DocumentWorkbenchPage'));
const IntegrationHubPage = lazy(() => import('../features/operations/IntegrationHubPage'));
const LoyaltyWorkbenchPage = lazy(() => import('../features/sales/LoyaltyWorkbenchPage'));
const LmsWorkbenchPage = lazy(() => import('../features/education/LmsWorkbenchPage'));
const QualityWorkbenchPage = lazy(() => import('../features/quality/QualityWorkbenchPage'));
const CommunicationWorkbenchPage = lazy(() => import('../features/operations/CommunicationWorkbenchPage'));
const PaymentsWorkbenchPage = lazy(() => import('../features/accounting/PaymentsWorkbenchPage'));
const ConsolidationWorkbenchPage = lazy(() => import('../features/consolidation/ConsolidationWorkbenchPage'));
const AssetWorkbenchPage = lazy(() => import('../features/accounting/AssetWorkbenchPage'));

const ROUTES: Readonly<Record<string, ComponentType<any>>> = Object.freeze({
  home: HomePage,
  'not-found': NotFoundPage,
  events: EventsPage,
  module: ModuleOverviewPage,
  'account-security': MfaSettingsPage,
  'accounting-reports': AccountingReportsPage,
  'manufacturing-wip': ManufacturingWipPage,
  'asset-depreciation-schedule': AssetDepreciationSchedulePage,
  'inventory-replenishment': InventoryReplenishmentPage,
  'inventory-location-stock': InventoryLocationStockPage,
  'inventory-quality-holds': InventoryQualityHoldsPage,
  'inventory-stock-count-workbench': InventoryStockCountWorkbenchPage,
  'inventory-lot-traceability': InventoryLotTraceabilityPage,
  'inventory-lot-expiry': InventoryLotExpiryPage,
  'restaurant-kitchen-board': RestaurantKitchenBoardPage,
  'logistics-delivery-board': LogisticsDeliveryBoardPage,
  'hotel-housekeeping-board': HotelHousekeepingBoardPage,
  'pos-terminal': PosTerminalPage,
  'clinic-workbench': ClinicWorkbenchPage,
  'pharmacy-workbench': PharmacyWorkbenchPage,
  'education-workbench': EducationWorkbenchPage,
  'lms-workbench': LmsWorkbenchPage,
  'quality-workbench': QualityWorkbenchPage,
  'communication-workbench': CommunicationWorkbenchPage,
  'payments-workbench': PaymentsWorkbenchPage,
  'consolidation-workbench': ConsolidationWorkbenchPage,
  'asset-workbench': AssetWorkbenchPage,
  'utilities-workbench': UtilitiesWorkbenchPage,
  'finance-operations': FinanceOperationsPage,
  'events-operations': EventsOperationsPage,
  'field-service-workbench': FieldServiceWorkbenchPage,
  'real-estate-workbench': RealEstateWorkbenchPage,
  'construction-workbench': ConstructionWorkbenchPage,
  'project-workbench': ProjectWorkbenchPage,
  'subscription-workbench': SubscriptionWorkbenchPage,
  'charity-workbench': CharityWorkbenchPage,
  'professional-services-workbench': ProfessionalServicesWorkbenchPage,
  'wellness-booking-workbench': WellnessBookingPage,
  'purchasing-workbench': PurchasingWorkbenchPage,
  'purchasing-sourcing-workbench': PurchasingSourcingWorkbenchPage,
  'maintenance-workbench': MaintenanceWorkbenchPage,
  'recruitment-workbench': RecruitmentWorkbenchPage,
  'payroll-workbench': PayrollWorkbenchPage,
  'hrm-operations': HrmOperationsPage,
  'expense-workbench': ExpenseWorkbenchPage,
  'sales-returns-workbench': SalesReturnsWorkbenchPage,
  'bank-reconciliation-workbench': BankReconciliationWorkbenchPage,
  'accounting-period-close': AccountingPeriodClosePage,
  'accounting-adjustment-refunds': AccountingAdjustmentRefundsPage,
  'accounting-settlement-workbench': AccountingSettlementWorkbenchPage,
  'einvoice-workbench': EInvoiceWorkbenchPage,
  'ecommerce-order-desk': EcommerceOrderDeskPage,
  'agriculture-operations': AgricultureOperationsPage,
  'hotel-frontdesk': HotelFrontDeskPage,
  'auto-service-workshop': AutoServiceWorkshopPage,
  'restaurant-service': RestaurantServicePage,
  'wholesale-sales-desk': WholesaleSalesDeskPage,
  'budget-variance': BudgetVariancePage,
  'crm-pipeline': CrmPipelinePage,
  'helpdesk-workbench': HelpdeskWorkbenchPage,
  'performance-workbench': PerformanceWorkbenchPage,
  'approval-workbench': ApprovalWorkbenchPage,
  'contract-workbench': ContractWorkbenchPage,
  'document-workbench': DocumentWorkbenchPage,
  'integration-hub-workbench': IntegrationHubPage,
  'loyalty-workbench': LoyaltyWorkbenchPage,
  'marketing-campaign-performance': MarketingCampaignPerformancePage,
  'helpdesk-sla': HelpdeskSlaPage,
  'bi-reports': BiReportsPage,
});

const SETTINGS_ROUTES: Readonly<Record<string, ComponentType<any>>> = Object.freeze({
  users: UsersSettingsPage,
  modules: ModuleSettingsPage,
  roles: RolesSettingsPage,
  inventory: InventorySettingsPage,
  budget: BudgetSettingsPage,
  currency: CurrencySettingsPage,
  'business-time': BusinessTimeSettingsPage,
  tokens: TokensSettingsPage,
  audit: AuditSettingsPage,
  failures: FailuresSettingsPage,
  outbox: OutboxSettingsPage,
  fields: FieldsSettingsPage,
  data: DataSettingsPage,
});

function RouteLoading() {
  return <div className="card-pad" role="status" aria-busy="true" aria-label={uiText('Đang tải màn hình…')}>
    <div className="skeleton" data-h="row" aria-hidden="true" />
  </div>;
}

export interface PageRouterProps {
  route: RouteState;
  meta: TenantMeta;
  summary: Record<string, unknown>;
}

function ResolvedPage({ route, meta, summary }: PageRouterProps) {
  if (route.name === 'entity' && route.qname) {
    return <Suspense fallback={<RouteLoading />}>
      <EntityListPage key={route.qname} qname={route.qname} />
      {route.id && <EntityDetailPage key={`${route.qname}:${route.id}`} qname={route.qname} id={route.id} />}
    </Suspense>;
  }

  const Page = route.name === 'settings' ? SETTINGS_ROUTES[route.tab || ''] : ROUTES[route.name];
  if (!Page) return <Suspense fallback={<RouteLoading />}><NotFoundPage /></Suspense>;

  const props = route.name === 'home'
    ? { summary }
    : route.name === 'module'
      ? { moduleId: route.module, summary }
      : route.name === 'inventory-lot-traceability'
        ? { lotId: route.lotId }
        : route.name === 'bi-reports'
          ? { route }
          : route.name === 'wellness-booking-workbench'
            ? { healthcare: meta.modules.some((module) => module.id === 'clinic') }
            : {};

  return <Suspense fallback={<RouteLoading />}>
    <Page {...props} />
  </Suspense>;
}

export default function PageRouter(props: PageRouterProps) {
  const { route } = props;
  const routeKey = [route.name, route.tab, route.module, route.qname, route.id, route.view, route.lotId].filter(Boolean).join(':');
  return <RouteErrorBoundary key={routeKey}><ResolvedPage {...props} /></RouteErrorBoundary>;
}
