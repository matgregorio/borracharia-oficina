import { Router } from 'express';
import { AiAssistantController } from '../controllers/AiAssistant.controller';
import { AuthController } from '../controllers/Auth.controller';
import { CashRegisterController } from '../controllers/CashRegister.controller';
import { ClientController } from '../controllers/Client.controller';
import { FiscalController } from '../controllers/Fiscal.controller';
import { HealthController } from '../controllers/Health.controller';
import { InventoryController } from '../controllers/Inventory.controller';
import { QuoteController } from '../controllers/Quote.controller';
import { ReceivableController } from '../controllers/Receivable.controller';
import { ReportController } from '../controllers/Report.controller';
import { ScheduleController } from '../controllers/Schedule.controller';
import { UnitController } from '../controllers/Unit.controller';
import { WorkOrderController } from '../controllers/WorkOrder.controller';
import { requireAuth, requireOwner, requireSuperAdmin } from '../middlewares/auth.middleware';

export const apiRouter = Router();

// Saúde da API e conexão Supabase
apiRouter.get('/health', HealthController.check);

// Autenticação
apiRouter.get('/auth/config', AuthController.config);
apiRouter.post('/auth/google', AuthController.googleLogin);
apiRouter.post('/auth/login', AuthController.login);
apiRouter.get('/auth/me', requireAuth, AuthController.me);

// Usuários (Google-only sem senha; OWNER não vê SUPER_ADMIN)
apiRouter.get('/users', requireAuth, requireOwner, AuthController.listUsers);
apiRouter.post('/users', requireAuth, requireOwner, AuthController.createUser);

// Unidades e módulos (edição exclusiva do SUPER_ADMIN)
apiRouter.get('/units', requireAuth, UnitController.list);
apiRouter.get('/units/:unitId/modules', requireAuth, UnitController.listModules);
apiRouter.patch(
  '/units/:unitId/modules/:moduleKey',
  requireAuth,
  requireSuperAdmin,
  UnitController.updateModule
);

// Estoque (produtos, fotos e compatibilidade FIPE multi-motos)
apiRouter.get('/units/:unitId/inventory/products', requireAuth, InventoryController.listProducts);
apiRouter.post(
  '/units/:unitId/inventory/products',
  requireAuth,
  requireOwner,
  InventoryController.createProduct
);
apiRouter.patch(
  '/units/:unitId/inventory/products/:id',
  requireAuth,
  requireOwner,
  InventoryController.updateProduct
);

// Agenda (com suporte a Buscar vs Cliente Leva)
apiRouter.get('/units/:unitId/schedules', requireAuth, ScheduleController.list);
apiRouter.post('/units/:unitId/schedules', requireAuth, ScheduleController.create);

// Clientes e veículos (compartilhados entre unidades)
apiRouter.get('/clients', requireAuth, ClientController.list);
apiRouter.post('/clients', requireAuth, ClientController.create);
apiRouter.get('/vehicles', requireAuth, ClientController.listVehicles);
apiRouter.get('/clients/:clientId/vehicles', requireAuth, ClientController.listVehicles);
apiRouter.post('/clients/:clientId/vehicles', requireAuth, ClientController.createVehicle);

// Ordens de Serviço (avarias, garantia, próxima revisão, recibo)
apiRouter.get('/units/:unitId/work-orders', requireAuth, WorkOrderController.list);
apiRouter.post('/units/:unitId/work-orders', requireAuth, WorkOrderController.create);
apiRouter.patch('/units/:unitId/work-orders/:id', requireAuth, WorkOrderController.update);
apiRouter.get('/units/:unitId/work-orders/:id/receipt', requireAuth, WorkOrderController.receipt);

// Orçamentos
apiRouter.get('/units/:unitId/quotes', requireAuth, QuoteController.list);
apiRouter.post('/units/:unitId/quotes', requireAuth, QuoteController.create);
apiRouter.patch('/units/:unitId/quotes/:id/status', requireAuth, QuoteController.updateStatus);

// Caixa Contínuo (sempre aberto)
apiRouter.get('/units/:unitId/cash/summary', requireAuth, CashRegisterController.summary);
apiRouter.post('/units/:unitId/cash/movements', requireAuth, CashRegisterController.addMovement);

// Fiado Avulso (cliente opcional + baixa/recibo)
apiRouter.get('/units/:unitId/receivables', requireAuth, ReceivableController.list);
apiRouter.post('/units/:unitId/receivables', requireAuth, ReceivableController.create);
apiRouter.post('/units/:unitId/receivables/:id/payments', requireAuth, ReceivableController.pay);

// Relatórios reais (zero dados fictícios)
apiRouter.get('/units/:unitId/reports/summary', requireAuth, ReportController.summary);

// Fiscal
apiRouter.get('/units/:unitId/fiscal/config', requireAuth, FiscalController.getConfig);
apiRouter.put('/units/:unitId/fiscal/config', requireAuth, requireOwner, FiscalController.upsertConfig);
apiRouter.get('/units/:unitId/fiscal/documents', requireAuth, FiscalController.listDocuments);

// IA Gemini (chat contextual + previsão de compras)
apiRouter.post('/units/:unitId/ai/chat', requireAuth, AiAssistantController.chat);
apiRouter.post(
  '/units/:unitId/ai/purchase-forecast',
  requireAuth,
  AiAssistantController.purchaseForecast
);
