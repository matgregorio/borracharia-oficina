import React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Button, Card, RouteLoadingFallback, SkeletonCard, SystemIcon } from './design-system';
import { AuthProvider, useAuth } from './core/auth/AuthContext';
import { LoginPage } from './core/auth/LoginPage';
import { AiFormFillProvider } from './core/ai/AiFormFillContext';
import { AppShell, ForbiddenScreen } from './core/layout/AppShell';
import { HomePage } from './core/layout/HomePage';
import { NotFoundPage } from './core/layout/NotFoundPage';
import { PwaInstallProvider } from './core/pwa/PwaInstallContext';
import { ThemeProvider } from './core/theme/ThemeContext';
import { MgMotosHourlySplash } from './core/branding/MgMotosHourlySplash';
import { isAdminOrOwner, isSuperAdmin } from './utils/format';
import {
  CanonicalModuleCode,
  findModuleByRoute,
  MODULE_CATALOG,
  registerWorkOrderFiscalSection,
  type WorkOrderFiscalSlotProps,
} from './core/registry';
import { UnitProvider, useUnit } from './core/units/UnitContext';

function lazyNamed<
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(
  loader: () => Promise<TModule>,
  exportName: TKey
): React.LazyExoticComponent<
  TModule[TKey] extends React.ComponentType<infer P> ? React.ComponentType<P> : never
> {
  return React.lazy(async () => {
    const mod = await loader();
    return {
      default: mod[exportName] as TModule[TKey] extends React.ComponentType<infer P>
        ? React.ComponentType<P>
        : never,
    };
  });
}

// Core secondary pages (lazy)
const ClientsAndVehiclesListPage = lazyNamed(
  () => import('./core/clients/ClientsAndVehiclesListPage'),
  'ClientsAndVehiclesListPage'
);
const ClientDetailPage = lazyNamed(
  () => import('./core/clients/ClientDetailPage'),
  'ClientDetailPage'
);
const ClientFormPage = lazyNamed(
  () => import('./core/clients/ClientFormPage'),
  'ClientFormPage'
);
const VehicleFormPage = lazyNamed(
  () => import('./core/vehicles/VehicleFormPage'),
  'VehicleFormPage'
);
const SettingsHomePage = lazyNamed(
  () => import('./core/settings/SettingsHomePage'),
  'SettingsHomePage'
);
const ModulesSettingsPage = lazyNamed(
  () => import('./core/settings/ModulesSettingsPage'),
  'ModulesSettingsPage'
);
const UsersListPage = lazyNamed(
  () => import('./core/settings/UsersListPage'),
  'UsersListPage'
);
const UserFormPage = lazyNamed(
  () => import('./core/settings/UserFormPage'),
  'UserFormPage'
);

// Inventory module pages (direct file imports for optimal code-splitting)
const InventoryListPage = lazyNamed(
  () => import('./modules/inventory/pages/InventoryListPage'),
  'InventoryListPage'
);
const ProductDetailPage = lazyNamed(
  () => import('./modules/inventory/pages/ProductDetailPage'),
  'ProductDetailPage'
);
const ProductFormPage = lazyNamed(
  () => import('./modules/inventory/pages/ProductFormPage'),
  'ProductFormPage'
);
const PurchaseFormPage = lazyNamed(
  () => import('./modules/inventory/pages/PurchaseFormPage'),
  'PurchaseFormPage'
);
const AdjustmentFormPage = lazyNamed(
  () => import('./modules/inventory/pages/AdjustmentFormPage'),
  'AdjustmentFormPage'
);
const SuppliersListPage = lazyNamed(
  () => import('./modules/inventory/pages/SuppliersListPage'),
  'SuppliersListPage'
);
const StockMovementsPage = lazyNamed(
  () => import('./modules/inventory/pages/StockMovementsPage'),
  'StockMovementsPage'
);

// Work Orders module pages
const WorkOrdersListPage = lazyNamed(
  () => import('./modules/work_orders/pages/WorkOrdersListPage'),
  'WorkOrdersListPage'
);
const WorkOrderFormPage = lazyNamed(
  () => import('./modules/work_orders/pages/WorkOrderFormPage'),
  'WorkOrderFormPage'
);
const WorkOrderDetailPage = lazyNamed(
  () => import('./modules/work_orders/pages/WorkOrderDetailPage'),
  'WorkOrderDetailPage'
);

// Quotes module pages
const QuotesListPage = lazyNamed(
  () => import('./modules/quotes/pages/QuotesListPage'),
  'QuotesListPage'
);
const QuoteFormPage = lazyNamed(
  () => import('./modules/quotes/pages/QuoteFormPage'),
  'QuoteFormPage'
);
const QuoteDetailPage = lazyNamed(
  () => import('./modules/quotes/pages/QuoteDetailPage'),
  'QuoteDetailPage'
);

// Cash Register module pages
const CashRegisterPage = lazyNamed(
  () => import('./modules/cash_register/pages/CashRegisterPage'),
  'CashRegisterPage'
);
const OpenCashRegisterPage = lazyNamed(
  () => import('./modules/cash_register/pages/OpenCashRegisterPage'),
  'OpenCashRegisterPage'
);
const NewMovementPage = lazyNamed(
  () => import('./modules/cash_register/pages/NewMovementPage'),
  'NewMovementPage'
);
const CloseCashRegisterPage = lazyNamed(
  () => import('./modules/cash_register/pages/CloseCashRegisterPage'),
  'CloseCashRegisterPage'
);

// Receivables module pages
const ReceivablesListPage = lazyNamed(
  () => import('./modules/receivables/pages/ReceivablesListPage'),
  'ReceivablesListPage'
);
const ReceivableDetailPage = lazyNamed(
  () => import('./modules/receivables/pages/ReceivableDetailPage'),
  'ReceivableDetailPage'
);

// Receipts module pages
const WorkOrderReceiptPage = lazyNamed(
  () => import('./modules/receipts/pages/WorkOrderReceiptPage'),
  'WorkOrderReceiptPage'
);
const ReceivablePaymentReceiptPage = lazyNamed(
  () => import('./modules/receipts/pages/ReceivablePaymentReceiptPage'),
  'ReceivablePaymentReceiptPage'
);

// Reports module pages
const ReportsPage = lazyNamed(
  () => import('./modules/reports/pages/ReportsPage'),
  'ReportsPage'
);

// Scheduling module pages
const SchedulesPage = lazyNamed(
  () => import('./modules/scheduling/pages/SchedulesPage'),
  'SchedulesPage'
);
const NewSchedulePage = lazyNamed(
  () => import('./modules/scheduling/pages/NewSchedulePage'),
  'NewSchedulePage'
);

// Fiscal module pages & slot (decoupled from main bundle)
const FiscalConfigPage = lazyNamed(
  () => import('./modules/fiscal/pages/FiscalConfigPage'),
  'FiscalConfigPage'
);
const FiscalDocumentsPage = lazyNamed(
  () => import('./modules/fiscal/pages/FiscalDocumentsPage'),
  'FiscalDocumentsPage'
);
const LazyWorkOrderFiscalSection = lazyNamed(
  () => import('./modules/fiscal/components/WorkOrderFiscalSection'),
  'WorkOrderFiscalSection'
);

const SuspendedWorkOrderFiscalSection: React.FC<WorkOrderFiscalSlotProps> = (props) => (
  <React.Suspense fallback={<SkeletonCard />}>
    <LazyWorkOrderFiscalSection {...props} />
  </React.Suspense>
);

registerWorkOrderFiscalSection(SuspendedWorkOrderFiscalSection);

const RouteSuspenseFallback: React.FC<{ showBottomNav: boolean }> = ({ showBottomNav }) => (
  <AppShell showBottomNav={showBottomNav}>
    <RouteLoadingFallback />
  </AppShell>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-surface-bg px-4 py-6">
        <div
          className="mx-auto w-full max-w-xl md:max-w-3xl lg:max-w-5xl"
          aria-busy="true"
          aria-label="Carregando sistema"
        >
          <RouteLoadingFallback />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const ModuleRouteGuard: React.FC<{
  moduleCode: CanonicalModuleCode;
  showBottomNav?: boolean;
  children: React.ReactNode;
}> = ({ moduleCode, showBottomNav = true, children }) => {
  const { user } = useAuth();
  const { enabledModuleCodes, isLoadingModules } = useUnit();
  const def = MODULE_CATALOG[moduleCode];

  if (def.ownerOnly && !isAdminOrOwner(user?.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  if (isLoadingModules) {
    return <RouteSuspenseFallback showBottomNav={showBottomNav} />;
  }

  if (!enabledModuleCodes.has(moduleCode)) {
    return <ForbiddenScreen reason="module_disabled" moduleName={def.name} />;
  }

  return <>{children}</>;
};

const SuperAdminRouteGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!isSuperAdmin(user?.role)) {
    return <ForbiddenScreen reason="super_admin_only" />;
  }
  return <>{children}</>;
};

const ProtectedLazyRoute: React.FC<{
  showBottomNav: boolean;
  moduleCode?: CanonicalModuleCode;
  children: React.ReactNode;
}> = ({ showBottomNav, moduleCode, children }) => {
  const content = (
    <React.Suspense fallback={<RouteSuspenseFallback showBottomNav={showBottomNav} />}>
      {children}
    </React.Suspense>
  );

  return (
    <ProtectedRoute>
      {moduleCode ? (
        <ModuleRouteGuard moduleCode={moduleCode} showBottomNav={showBottomNav}>
          {content}
        </ModuleRouteGuard>
      ) : (
        content
      )}
    </ProtectedRoute>
  );
};

const ClientsListRoute: React.FC = () => {
  const location = useLocation();
  const state = location.state as { globalSearchNonce?: number } | null;
  const searchKey = state?.globalSearchNonce ?? 'default';

  return <ClientsAndVehiclesListPage key={searchKey} />;
};

const ModuleRoutePlaceholder: React.FC<{ moduleCode: CanonicalModuleCode }> = ({
  moduleCode,
}) => {
  const { user } = useAuth();
  const { enabledModuleCodes, isLoadingModules, activeUnit } = useUnit();
  const navigate = useNavigate();
  const def = MODULE_CATALOG[moduleCode];

  if (def.ownerOnly && !isAdminOrOwner(user?.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  if (!isLoadingModules && !enabledModuleCodes.has(moduleCode)) {
    return <ForbiddenScreen reason="module_disabled" moduleName={def.name} />;
  }

  return (
    <AppShell title={def.name} backTo="/" showBottomNav={true}>
      <Card className="space-y-4 text-center p-6">
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-muted text-ink-primary"
          aria-hidden="true"
        >
          <SystemIcon name={def.icon} className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-ink-primary">
          {def.name} — {activeUnit?.name || 'Unidade Ativa'}
        </h2>
        <p className="text-base text-ink-secondary">{def.description}</p>
        <p className="text-xs-safe font-semibold text-ink-secondary">
          Módulo registrado e ativo nesta unidade (Fase {def.phase}).
        </p>
        <Button variant="primary" fullWidth onClick={() => navigate('/')}>
          Voltar para o Início
        </Button>
      </Card>
    </AppShell>
  );
};

const CatchAllRoute: React.FC = () => {
  const location = useLocation();
  const matchedModule = findModuleByRoute(location.pathname);

  if (matchedModule) {
    return <ModuleRoutePlaceholder moduleCode={matchedModule.code} />;
  }

  return <NotFoundPage />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />

      {/* Clientes e Veículos compartilhados */}
      <Route
        path="/clientes"
        element={
          <ProtectedLazyRoute showBottomNav={true}>
            <ClientsListRoute />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/clientes/novo"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <ClientFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/clientes/:id"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <ClientDetailPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/clientes/:id/editar"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <ClientFormPage />
          </ProtectedLazyRoute>
        }
      />

      <Route
        path="/veiculos"
        element={
          <ProtectedLazyRoute showBottomNav={true}>
            <ClientsListRoute />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/veiculos/novo"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <VehicleFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/veiculos/:id/editar"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <VehicleFormPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Configurações (exclusivo OWNER, mas exibe ForbiddenScreen 403 se EMPLOYEE acessar) */}
      <Route
        path="/configuracoes"
        element={
          <ProtectedLazyRoute showBottomNav={true}>
            <SettingsHomePage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/configuracoes/modulos"
        element={
          <ProtectedLazyRoute showBottomNav={true}>
            <SuperAdminRouteGuard>
              <ModulesSettingsPage />
            </SuperAdminRouteGuard>
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/configuracoes/usuarios"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <UsersListPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/configuracoes/usuarios/novo"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <UserFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/configuracoes/usuarios/:id/editar"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <UserFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/configuracoes/fiscal"
        element={
          <ProtectedLazyRoute showBottomNav={false}>
            <FiscalConfigPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Estoque (Fase 2) */}
      <Route
        path="/estoque"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={true}>
            <InventoryListPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/produtos/novo"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <ProductFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/produtos/:id"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <ProductDetailPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/produtos/:id/editar"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <ProductFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/compras/nova"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <PurchaseFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/ajustes/novo"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <AdjustmentFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/fornecedores"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <SuppliersListPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/estoque/movimentacoes"
        element={
          <ProtectedLazyRoute moduleCode="inventory" showBottomNav={false}>
            <StockMovementsPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Ordens de Serviço (Fase 3) */}
      <Route
        path="/ordens-servico"
        element={
          <ProtectedLazyRoute moduleCode="work_orders" showBottomNav={true}>
            <WorkOrdersListPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/os"
        element={<Navigate to="/ordens-servico" replace />}
      />
      <Route
        path="/ordens-servico/nova"
        element={
          <ProtectedLazyRoute moduleCode="work_orders" showBottomNav={false}>
            <WorkOrderFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/ordens-servico/:id"
        element={
          <ProtectedLazyRoute moduleCode="work_orders" showBottomNav={false}>
            <WorkOrderDetailPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Orçamentos (Fase 3) */}
      <Route
        path="/orcamentos"
        element={
          <ProtectedLazyRoute moduleCode="quotes" showBottomNav={true}>
            <QuotesListPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/orcamentos/novo"
        element={
          <ProtectedLazyRoute moduleCode="quotes" showBottomNav={false}>
            <QuoteFormPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/orcamentos/:id"
        element={
          <ProtectedLazyRoute moduleCode="quotes" showBottomNav={false}>
            <QuoteDetailPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Caixa Diário (Fase 4 - Exclusivo OWNER) */}
      <Route
        path="/caixa"
        element={
          <ProtectedLazyRoute moduleCode="cash_register" showBottomNav={true}>
            <CashRegisterPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/caixa/abrir"
        element={
          <ProtectedLazyRoute moduleCode="cash_register" showBottomNav={false}>
            <OpenCashRegisterPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/caixa/movimentacoes/nova"
        element={
          <ProtectedLazyRoute moduleCode="cash_register" showBottomNav={false}>
            <NewMovementPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/caixa/fechar"
        element={
          <ProtectedLazyRoute moduleCode="cash_register" showBottomNav={false}>
            <CloseCashRegisterPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Fiado / Contas a Receber (Fase 4) */}
      <Route
        path="/fiado"
        element={
          <ProtectedLazyRoute moduleCode="receivables" showBottomNav={true}>
            <ReceivablesListPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/fiado/:clientId"
        element={
          <ProtectedLazyRoute moduleCode="receivables" showBottomNav={false}>
            <ReceivableDetailPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Recibos (Fase 4) */}
      <Route
        path="/recibos/os/:id"
        element={
          <ProtectedLazyRoute moduleCode="receipts" showBottomNav={false}>
            <WorkOrderReceiptPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/recibos/pagamentos/:id"
        element={
          <ProtectedLazyRoute moduleCode="receipts" showBottomNav={false}>
            <ReceivablePaymentReceiptPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/recibos/fiado/:id"
        element={
          <ProtectedLazyRoute moduleCode="receipts" showBottomNav={false}>
            <ReceivablePaymentReceiptPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Relatórios Gerenciais (Fase 4 - Exclusivo OWNER) */}
      <Route
        path="/relatorios"
        element={
          <ProtectedLazyRoute moduleCode="reports" showBottomNav={true}>
            <ReportsPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Agendamentos (Fase 5) */}
      <Route
        path="/agendamentos"
        element={
          <ProtectedLazyRoute moduleCode="scheduling" showBottomNav={true}>
            <SchedulesPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/agenda"
        element={
          <ProtectedLazyRoute moduleCode="scheduling" showBottomNav={true}>
            <SchedulesPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/agendamentos/novo"
        element={
          <ProtectedLazyRoute moduleCode="scheduling" showBottomNav={false}>
            <NewSchedulePage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/agenda/novo"
        element={
          <ProtectedLazyRoute moduleCode="scheduling" showBottomNav={false}>
            <NewSchedulePage />
          </ProtectedLazyRoute>
        }
      />

      {/* Módulo de Nota Fiscal (Fase 6) */}
      <Route
        path="/notas-fiscais"
        element={
          <ProtectedLazyRoute moduleCode="fiscal" showBottomNav={true}>
            <FiscalDocumentsPage />
          </ProtectedLazyRoute>
        }
      />
      <Route
        path="/notas-fiscais/:id"
        element={
          <ProtectedLazyRoute moduleCode="fiscal" showBottomNav={true}>
            <FiscalDocumentsPage />
          </ProtectedLazyRoute>
        }
      />

      {/* Rotas registradas dos outros módulos ou página 404 */}
      <Route
        path="*"
        element={
          <ProtectedRoute>
            <CatchAllRoute />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <PwaInstallProvider>
        <AuthProvider>
          <UnitProvider>
            <AiFormFillProvider>
              <MgMotosHourlySplash />
              <AppRoutes />
            </AiFormFillProvider>
          </UnitProvider>
        </AuthProvider>
      </PwaInstallProvider>
    </ThemeProvider>
  );
};

export default App;
