import { Router } from 'express';
import { AuthController } from '../controllers/Auth.controller';
import { ClientController } from '../controllers/Client.controller';
import { HealthController } from '../controllers/Health.controller';
import { InventoryController } from '../controllers/Inventory.controller';
import { ScheduleController } from '../controllers/Schedule.controller';
import { UnitController } from '../controllers/Unit.controller';
import { requireAuth, requireOwner } from '../middlewares/auth.middleware';

export const apiRouter = Router();

// Saúde da API e conexão Supabase
apiRouter.get('/health', HealthController.check);

// Autenticação
apiRouter.post('/auth/google', AuthController.googleLogin);
apiRouter.post('/auth/login', AuthController.login);
apiRouter.get('/auth/me', requireAuth, AuthController.me);

// Usuários (restrito a OWNER / SUPER_ADMIN)
apiRouter.get('/users', requireAuth, requireOwner, AuthController.listUsers);

// Unidades e módulos
apiRouter.get('/units', requireAuth, UnitController.list);
apiRouter.get('/units/:unitId/modules', requireAuth, UnitController.listModules);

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

// Clientes (compartilhados entre unidades)
apiRouter.get('/clients', requireAuth, ClientController.list);
apiRouter.post('/clients', requireAuth, ClientController.create);
