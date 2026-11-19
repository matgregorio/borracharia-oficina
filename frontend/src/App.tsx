import React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Button, Card } from './design-system';
import { AuthProvider, useAuth } from './core/auth/AuthContext';
import { LoginPage } from './core/auth/LoginPage';
import { ClientDetailPage } from './core/clients/ClientDetailPage';
import { ClientFormPage } from './core/clients/ClientFormPage';
import { ClientsAndVehiclesListPage } from './core/clients/ClientsAndVehiclesListPage';
import { AppShell, ForbiddenScreen } from './core/layout/AppShell';
import { HomePage } from './core/layout/HomePage';
import {
  CanonicalModuleCode,
  findModuleByRoute,
  MODULE_CATALOG,
  registerWorkOrderFiscalSection,
} from './core/registry';
import { ModulesSettingsPage } from './core/settings/ModulesSettingsPage';
import { SettingsHomePage } from './core/settings/SettingsHomePage';
import { UserFormPage } from './core/settings/UserFormPage';
import { UsersListPage } from './core/settings/UsersListPage';
import { UnitProvider, useUnit } from './core/units/UnitContext';
import { VehicleFormPage } from './core/vehicles/VehicleFormPage';
import {
  AdjustmentFormPage,
  InventoryListPage,
  ProductDetailPage,
  ProductFormPage,
  PurchaseFormPage,
  StockMovementsPage,
  SuppliersListPage,
} from './modules/inventory';
import {
  WorkOrdersListPage,
  WorkOrderFormPage,
  WorkOrderDetailPage,
} from './modules/work_orders';
import {
  QuotesListPage,
  QuoteFormPage,
  QuoteDetailPage,
} from './modules/quotes';
import {
  CashRegisterPage,
  OpenCashRegisterPage,
  NewMovementPage,
  CloseCashRegisterPage,
} from './modules/cash_register';
import {
  ReceivablesListPage,
  ReceivableDetailPage,
} from './modules/receivables';
import {
  WorkOrderReceiptPage,
  ReceivablePaymentReceiptPage,
} from './modules/receipts';
import {
  ReportsPage,
} from './modules/reports';
import {
  SchedulesPage,
  NewSchedulePage,
} from './modules/scheduling';
import {
  FiscalConfigPage,
  FiscalDocumentsPage,
  WorkOrderFiscalSection,
} from './modules/fiscal';

registerWorkOrderFiscalSection(WorkOrderFiscalSection);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-surface-bg flex items-center justify-center p-4">
        <p className="text-lg font-bold text-ink-primary">Carregando sistema...</p>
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
  children: React.ReactNode;
}> = ({ moduleCode, children }) => {
  const { user } = useAuth();
  const { enabledModuleCodes, isLoadingModules } = useUnit();
  const def = MODULE_CATALOG[moduleCode];

  if (def.ownerOnly && user?.role !== 'OWNER') {
    return <ForbiddenScreen reason="owner_only" />;
  }

  if (isLoadingModules) {
    return (
      <div className="min-h-screen bg-surface-bg flex items-center justify-center p-4">
        <p className="text-lg font-bold text-ink-primary">Carregando módulos...</p>
      </div>
    );
  }

  if (!enabledModuleCodes.has(moduleCode)) {
    return <ForbiddenScreen reason="module_disabled" moduleName={def.name} />;
  }

  return <>{children}</>;
};

const ModuleRoutePlaceholder: React.FC<{ moduleCode: CanonicalModuleCode }> = ({
  moduleCode,
}) => {
  const { user } = useAuth();
  const { enabledModuleCodes, isLoadingModules, activeUnit } = useUnit();
  const navigate = useNavigate();
  const def = MODULE_CATALOG[moduleCode];

  if (def.ownerOnly && user?.role !== 'OWNER') {
    return <ForbiddenScreen reason="owner_only" />;
  }

  if (!isLoadingModules && !enabledModuleCodes.has(moduleCode)) {
    return <ForbiddenScreen reason="module_disabled" moduleName={def.name} />;
  }

  return (
    <AppShell title={def.name} backTo="/" showBottomNav={true}>
      <Card className="space-y-4 text-center p-6">
        <div className="text-3xl" aria-hidden="true">
          {def.icon}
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

  return <Navigate to="/" replace />;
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
          <ProtectedRoute>
            <ClientsAndVehiclesListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes/novo"
        element={
          <ProtectedRoute>
            <ClientFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes/:id"
        element={
          <ProtectedRoute>
            <ClientDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/clientes/:id/editar"
        element={
          <ProtectedRoute>
            <ClientFormPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/veiculos"
        element={
          <ProtectedRoute>
            <ClientsAndVehiclesListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/veiculos/novo"
        element={
          <ProtectedRoute>
            <VehicleFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/veiculos/:id/editar"
        element={
          <ProtectedRoute>
            <VehicleFormPage />
          </ProtectedRoute>
        }
      />

      {/* Configurações (exclusivo OWNER, mas exibe ForbiddenScreen 403 se EMPLOYEE acessar) */}
      <Route
        path="/configuracoes"
        element={
          <ProtectedRoute>
            <SettingsHomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/configuracoes/modulos"
        element={
          <ProtectedRoute>
            <ModulesSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/configuracoes/usuarios"
        element={
          <ProtectedRoute>
            <UsersListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/configuracoes/usuarios/novo"
        element={
          <ProtectedRoute>
            <UserFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/configuracoes/usuarios/:id/editar"
        element={
          <ProtectedRoute>
            <UserFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/configuracoes/fiscal"
        element={
          <ProtectedRoute>
            <FiscalConfigPage />
          </ProtectedRoute>
        }
      />

      {/* Módulo de Estoque (Fase 2) */}
      <Route
        path="/estoque"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <InventoryListPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/produtos/novo"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <ProductFormPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/produtos/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <ProductDetailPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/produtos/:id/editar"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <ProductFormPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/compras/nova"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <PurchaseFormPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/ajustes/novo"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <AdjustmentFormPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/fornecedores"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <SuppliersListPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/estoque/movimentacoes"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="inventory">
              <StockMovementsPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Ordens de Serviço (Fase 3) */}
      <Route
        path="/ordens-servico"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="work_orders">
              <WorkOrdersListPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/os"
        element={<Navigate to="/ordens-servico" replace />}
      />
      <Route
        path="/ordens-servico/nova"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="work_orders">
              <WorkOrderFormPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/ordens-servico/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="work_orders">
              <WorkOrderDetailPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Orçamentos (Fase 3) */}
      <Route
        path="/orcamentos"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="quotes">
              <QuotesListPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/orcamentos/novo"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="quotes">
              <QuoteFormPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/orcamentos/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="quotes">
              <QuoteDetailPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Caixa Diário (Fase 4 - Exclusivo OWNER) */}
      <Route
        path="/caixa"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="cash_register">
              <CashRegisterPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/caixa/abrir"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="cash_register">
              <OpenCashRegisterPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/caixa/movimentacoes/nova"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="cash_register">
              <NewMovementPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/caixa/fechar"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="cash_register">
              <CloseCashRegisterPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Fiado / Contas a Receber (Fase 4) */}
      <Route
        path="/fiado"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="receivables">
              <ReceivablesListPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/fiado/:clientId"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="receivables">
              <ReceivableDetailPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Recibos (Fase 4) */}
      <Route
        path="/recibos/os/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="receipts">
              <WorkOrderReceiptPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/recibos/pagamentos/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="receipts">
              <ReceivablePaymentReceiptPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/recibos/fiado/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="receipts">
              <ReceivablePaymentReceiptPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Relatórios Gerenciais (Fase 4 - Exclusivo OWNER) */}
      <Route
        path="/relatorios"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="reports">
              <ReportsPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Agendamentos (Fase 5) */}
      <Route
        path="/agendamentos"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="scheduling">
              <SchedulesPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/agenda"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="scheduling">
              <SchedulesPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/agendamentos/novo"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="scheduling">
              <NewSchedulePage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/agenda/novo"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="scheduling">
              <NewSchedulePage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Módulo de Nota Fiscal (Fase 6) */}
      <Route
        path="/notas-fiscais"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="fiscal">
              <FiscalDocumentsPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/notas-fiscais/:id"
        element={
          <ProtectedRoute>
            <ModuleRouteGuard moduleCode="fiscal">
              <FiscalDocumentsPage />
            </ModuleRouteGuard>
          </ProtectedRoute>
        }
      />

      {/* Rotas registradas dos outros módulos */}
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
    <AuthProvider>
      <UnitProvider>
        <AppRoutes />
      </UnitProvider>
    </AuthProvider>
  );
};

export default App;
