import { lazy, Suspense, type ComponentType } from 'react';
import RouteErrorBoundary from '../components/RouteErrorBoundary.tsx';
import { uiText } from '../lib/i18n.ts';
import type { RouteState, TenantMeta } from '../types/erp.ts';

const EntityListPage = lazy(() => import('../features/entities/EntityListPage.tsx'));
const EntityDetailPage = lazy(() => import('../features/entities/EntityDetailPage.tsx'));
const EventsPage = lazy(() => import('../features/events/EventsPage.tsx'));
const HomePage = lazy(() => import('../features/dashboard/HomePage.tsx'));
const NotFoundPage = lazy(() => import('../features/auth/NotFoundPage.tsx'));
const ModuleOverviewPage = lazy(() => import('../features/dashboard/ModuleOverviewPage.tsx'));
const AccountingReportsPage = lazy(() => import('../features/accounting/AccountingReportsPage.tsx'));
const InventoryReplenishmentPage = lazy(() => import('../features/inventory/InventoryReplenishmentPage.tsx'));
const InventoryLocationStockPage = lazy(() => import('../features/inventory/InventoryLocationStockPage.tsx'));
const InventoryQualityHoldsPage = lazy(() => import('../features/inventory/InventoryQualityHoldsPage.tsx'));
const InventoryLotTraceabilityPage = lazy(() => import('../features/inventory/InventoryLotTraceabilityPage.tsx'));
const InventoryLotExpiryPage = lazy(() => import('../features/inventory/InventoryLotExpiryPage.tsx'));
const RestaurantKitchenBoardPage = lazy(() => import('../features/restaurant/RestaurantKitchenBoardPage.tsx'));
const LogisticsDeliveryBoardPage = lazy(() => import('../features/logistics/LogisticsDeliveryBoardPage.tsx'));
const HotelHousekeepingBoardPage = lazy(() => import('../features/hospitality/HotelHousekeepingBoardPage.tsx'));
const AssetDepreciationSchedulePage = lazy(() => import('../features/accounting/AssetDepreciationSchedulePage.tsx'));
const BudgetVariancePage = lazy(() => import('../features/accounting/BudgetVariancePage.tsx'));
const CrmPipelinePage = lazy(() => import('../features/crm/CrmPipelinePage.tsx'));
const MarketingCampaignPerformancePage = lazy(() => import('../features/crm/MarketingCampaignPerformancePage.tsx'));
const HelpdeskSlaPage = lazy(() => import('../features/operations/HelpdeskSlaPage.tsx'));
const BiReportsPage = lazy(() => import('../features/accounting/BiReportsPage.tsx'));
const ModuleSettingsPage = lazy(() => import('../features/settings/ModuleSettingsPage.tsx'));
const UsersSettingsPage = lazy(() => import('../features/settings/UsersSettingsPage.tsx'));
const RolesSettingsPage = lazy(() => import('../features/settings/RolesSettingsPage.tsx'));
const InventorySettingsPage = lazy(() => import('../features/inventory/InventorySettingsPage.tsx'));
const BudgetSettingsPage = lazy(() => import('../features/settings/BudgetSettingsPage.tsx'));
const CurrencySettingsPage = lazy(() => import('../features/settings/CurrencySettingsPage.tsx'));
const BusinessTimeSettingsPage = lazy(() => import('../features/settings/BusinessTimeSettingsPage.tsx'));
const TokensSettingsPage = lazy(() => import('../features/settings/TokensSettingsPage.tsx'));
const AuditSettingsPage = lazy(() => import('../features/settings/AuditSettingsPage.tsx'));
const FailuresSettingsPage = lazy(() => import('../features/settings/FailuresSettingsPage.tsx'));
const OutboxSettingsPage = lazy(() => import('../features/settings/OutboxSettingsPage.tsx'));
const FieldsSettingsPage = lazy(() => import('../features/settings/FieldsSettingsPage.tsx'));
const DataSettingsPage = lazy(() => import('../features/settings/DataSettingsPage.tsx'));
const EInvoiceSettingsPage = lazy(() => import('../features/settings/EInvoiceSettingsPage.tsx'));
const MfaSettingsPage = lazy(() => import('../features/settings/MfaSettingsPage.tsx'));
const PosTerminalPage = lazy(() => import('../features/retail/PosTerminalPage.tsx'));
const ManufacturingWipPage = lazy(() => import('../features/manufacturing/ManufacturingWipPage.tsx'));
const ClinicWorkbenchPage = lazy(() => import('../features/healthcare/ClinicWorkbenchPage.tsx'));
const EcommerceOrderDeskPage = lazy(() => import('../features/ecommerce/EcommerceOrderDeskPage.tsx'));
const AgricultureOperationsPage = lazy(() => import('../features/agriculture/AgricultureOperationsPage.tsx'));
const HotelFrontDeskPage = lazy(() => import('../features/hospitality/HotelFrontDeskPage.tsx'));
const AutoServiceWorkshopPage = lazy(() => import('../features/automotive/AutoServiceWorkshopPage.tsx'));
const RestaurantServicePage = lazy(() => import('../features/restaurant/RestaurantServicePage.tsx'));
const WholesaleSalesDeskPage = lazy(() => import('../features/sales/WholesaleSalesDeskPage.tsx'));
const PharmacyWorkbenchPage = lazy(() => import('../features/pharmacy/PharmacyWorkbenchPage.tsx'));
const EducationWorkbenchPage = lazy(() => import('../features/education/EducationWorkbenchPage.tsx'));
const UtilitiesWorkbenchPage = lazy(() => import('../features/utilities/UtilitiesWorkbenchPage.tsx'));
const FinanceOperationsPage = lazy(() => import('../features/accounting/FinanceOperationsPage.tsx'));
const EventsOperationsPage = lazy(() => import('../features/events/EventsOperationsPage.tsx'));
const FieldServiceWorkbenchPage = lazy(() => import('../features/service/FieldServiceWorkbenchPage.tsx'));
const RealEstateWorkbenchPage = lazy(() => import('../features/real-estate/RealEstateWorkbenchPage.tsx'));
const ConstructionWorkbenchPage = lazy(() => import('../features/construction/ConstructionWorkbenchPage.tsx'));
const ProjectWorkbenchPage = lazy(() => import('../features/projects/ProjectWorkbenchPage.tsx'));
const SubscriptionWorkbenchPage = lazy(() => import('../features/subscriptions/SubscriptionWorkbenchPage.tsx'));
const CharityWorkbenchPage = lazy(() => import('../features/nonprofit/CharityWorkbenchPage.tsx'));
const ProfessionalServicesWorkbenchPage = lazy(() => import('../features/professional-services/ProfessionalServicesWorkbenchPage.tsx'));
const WellnessBookingPage = lazy(() => import('../features/subscriptions/WellnessBookingPage.tsx'));
const PurchasingWorkbenchPage = lazy(() => import('../features/purchasing/PurchasingWorkbenchPage.tsx'));
const PurchasingSourcingWorkbenchPage = lazy(() => import('../features/purchasing/PurchasingSourcingWorkbenchPage.tsx'));
const MaintenanceWorkbenchPage = lazy(() => import('../features/service/MaintenanceWorkbenchPage.tsx'));
const RecruitmentWorkbenchPage = lazy(() => import('../features/people/RecruitmentWorkbenchPage.tsx'));
const PayrollWorkbenchPage = lazy(() => import('../features/people/PayrollWorkbenchPage.tsx'));
const HrmOperationsPage = lazy(() => import('../features/people/HrmOperationsPage.tsx'));
const ExpenseWorkbenchPage = lazy(() => import('../features/accounting/ExpenseWorkbenchPage.tsx'));
const SalesReturnsWorkbenchPage = lazy(() => import('../features/sales/SalesReturnsWorkbenchPage.tsx'));
const BankReconciliationWorkbenchPage = lazy(() => import('../features/accounting/BankReconciliationWorkbenchPage.tsx'));
const AccountingPeriodClosePage = lazy(() => import('../features/accounting/AccountingPeriodClosePage.tsx'));
const AccountingAdjustmentRefundsPage = lazy(() => import('../features/accounting/AccountingAdjustmentRefundsPage.tsx'));
const AccountingSettlementWorkbenchPage = lazy(() => import('../features/accounting/AccountingSettlementWorkbenchPage.tsx'));
const InventoryStockCountWorkbenchPage = lazy(() => import('../features/inventory/InventoryStockCountWorkbenchPage.tsx'));
const EInvoiceWorkbenchPage = lazy(() => import('../features/accounting/EInvoiceWorkbenchPage.tsx'));
const HelpdeskWorkbenchPage = lazy(() => import('../features/operations/HelpdeskWorkbenchPage.tsx'));
const PerformanceWorkbenchPage = lazy(() => import('../features/people/PerformanceWorkbenchPage.tsx'));
const ApprovalWorkbenchPage = lazy(() => import('../features/operations/ApprovalWorkbenchPage.tsx'));
const ContractWorkbenchPage = lazy(() => import('../features/operations/ContractWorkbenchPage.tsx'));
const DocumentWorkbenchPage = lazy(() => import('../features/operations/DocumentWorkbenchPage.tsx'));
const IntegrationHubPage = lazy(() => import('../features/operations/IntegrationHubPage.tsx'));
const LoyaltyWorkbenchPage = lazy(() => import('../features/sales/LoyaltyWorkbenchPage.tsx'));
const LmsWorkbenchPage = lazy(() => import('../features/education/LmsWorkbenchPage.tsx'));
const QualityWorkbenchPage = lazy(() => import('../features/quality/QualityWorkbenchPage.tsx'));
const CommunicationWorkbenchPage = lazy(() => import('../features/operations/CommunicationWorkbenchPage.tsx'));
const PaymentsWorkbenchPage = lazy(() => import('../features/accounting/PaymentsWorkbenchPage.tsx'));
const ConsolidationWorkbenchPage = lazy(() => import('../features/consolidation/ConsolidationWorkbenchPage.tsx'));
const AssetWorkbenchPage = lazy(() => import('../features/accounting/AssetWorkbenchPage.tsx'));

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
  einvoice: EInvoiceSettingsPage,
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
