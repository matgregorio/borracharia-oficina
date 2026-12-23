/**
 * Motor completo e stateful de Mock API (100% compatível com docs/api/openapi.yaml).
 * Roda em dois modos:
 *  1) Middleware HTTP real no Vite dev/preview (MOCK_API=true) — compatível com Playwright e aba Network.
 *  2) Interceptor in-browser para deploy estático gratuito (VITE_MOCK_API=true), com persistência em localStorage.
 */

export interface MockRequest {
  method: string;
  path: string; // Ex: /auth/login ou /api/v1/auth/login
  query?: Record<string, string | undefined>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
}

export interface MockResponse {
  status: number;
  body: unknown;
  contentType?: string;
  headers?: Record<string, string>;
}

interface StoredUser {
  id: string;
  username: string;
  email: string | null;
  avatar_url: string | null;
  full_name: string;
  password: string | null;
  role: 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';
  unit_id: string | null;
  is_active: boolean;
  created_at: string;
}

interface MockState {
  seq: number;
  units: any[];
  users: StoredUser[];
  unitModules: Record<string, any[]>;
  paymentMethods: any[];
  clients: any[];
  vehicles: any[];
  suppliers: any[];
  products: any[];
  stockMovements: any[];
  workOrders: any[];
  quotes: any[];
  cashRegisters: any[];
  receivables: any[];
  schedules: any[];
  fiscalConfigs: Record<string, any>;
  fiscalDocuments: any[];
}

const STORAGE_KEY = 'oficina_mock_db_v1';
const VALID_PASSWORDS = new Set(['Borracharia@2026', 'TestSeed@123']);

const UNIT_BORRACHARIA_ID = '11111111-1111-4111-8111-111111111101';
const UNIT_MOTOS_ID = '11111111-1111-4111-8111-111111111102';

const USER_MATEUS_ID = '22222222-2222-4222-8222-222222222200';
const USER_DONO1_ID = '22222222-2222-4222-8222-222222222201';
const USER_DONO2_ID = '22222222-2222-4222-8222-222222222202';
const USER_FUNC_BORR_ID = '22222222-2222-4222-8222-222222222203';
const USER_FUNC_MOTOS_ID = '22222222-2222-4222-8222-222222222204';

const CLIENT_1_ID = '33333333-3333-4333-8333-333333333301';
const CLIENT_2_ID = '33333333-3333-4333-8333-333333333302';
const CLIENT_3_ID = '33333333-3333-4333-8333-333333333303';

const VEH_1_ID = '44444444-4444-4444-8444-444444444401';
const VEH_2_ID = '44444444-4444-4444-8444-444444444402';
const VEH_3_ID = '44444444-4444-4444-8444-444444444403';
const VEH_4_ID = '44444444-4444-4444-8444-444444444404';

const SUPP_BORR_ID = '55555555-5555-4555-8555-555555555501';
const SUPP_MOTOS_ID = '55555555-5555-4555-8555-555555555502';

const MODULE_DEFINITIONS = [
  { module_code: 'inventory', name: 'Estoque', description: 'Controle de peças, pneus, preços e alertas de estoque mínimo.', phase: 2, default_enabled: true, depends_on: [], owner_only: false },
  { module_code: 'work_orders', name: 'Ordens de Serviço', description: 'Abertura, andamento e conclusão de serviços por placa e cliente.', phase: 3, default_enabled: true, depends_on: ['inventory'], owner_only: false },
  { module_code: 'quotes', name: 'Orçamentos', description: 'Orçamentos rápidos que viram ordem de serviço com 1 toque.', phase: 3, default_enabled: true, depends_on: ['inventory', 'work_orders'], owner_only: false },
  { module_code: 'whatsapp', name: 'Avisar no WhatsApp', description: 'Mensagens prontas para clientes via WhatsApp.', phase: 3, default_enabled: true, depends_on: ['work_orders'], owner_only: false },
  { module_code: 'cash_register', name: 'Caixa Diário', description: 'Entradas, saídas, despesas e fechamento do dia.', phase: 4, default_enabled: true, depends_on: [], owner_only: true },
  { module_code: 'receivables', name: 'Fiado (A Receber)', description: 'Controle de clientes devendo, vencimentos e pagamentos parciais.', phase: 4, default_enabled: true, depends_on: ['work_orders', 'cash_register'], owner_only: false },
  { module_code: 'receipts', name: 'Recibos em PDF', description: 'Geração de comprovante em PDF para OS e pagamentos.', phase: 4, default_enabled: true, depends_on: ['work_orders'], owner_only: false },
  { module_code: 'reports', name: 'Relatórios e Lucro', description: 'Faturamento, custos, lucro e itens mais vendidos.', phase: 4, default_enabled: true, depends_on: ['inventory', 'work_orders', 'cash_register', 'receivables'], owner_only: true },
  { module_code: 'scheduling', name: 'Agenda de Serviços', description: 'Marcação de horários de atendimento por cliente e veículo.', phase: 5, default_enabled: true, depends_on: [], owner_only: false },
  { module_code: 'fiscal', name: 'Nota Fiscal', description: 'Emissão manual de nota fiscal (NFS-e, NFC-e, NF-e).', phase: 6, default_enabled: false, depends_on: ['inventory', 'work_orders'], owner_only: false },
];

function todayOffsetISO(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowISO(): string {
  return new Date().toISOString();
}

function toDec(n: number | string | null | undefined): string {
  const val = Number(n ?? 0);
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function createInitialState(): MockState {
  const createdAt = nowISO();
  const today = todayOffsetISO(0);
  const tomorrow = todayOffsetISO(1);
  const in7Days = todayOffsetISO(7);
  const in15Days = todayOffsetISO(15);
  const ago5Days = todayOffsetISO(-5);

  const makeModules = () =>
    MODULE_DEFINITIONS.map((m) => ({
      module_code: m.module_code,
      name: m.name,
      description: m.description,
      phase: m.phase,
      is_enabled: m.default_enabled,
      depends_on: [...m.depends_on],
      active_dependents: [],
      owner_only: m.owner_only,
    }));

  const pB1 = '66666666-6666-4666-8666-666666666601';
  const pB2 = '66666666-6666-4666-8666-666666666602';
  const pB3 = '66666666-6666-4666-8666-666666666603';
  const pB4 = '66666666-6666-4666-8666-666666666604';
  const pB5 = '66666666-6666-4666-8666-666666666605';
  const pM1 = '66666666-6666-4666-8666-666666666611';
  const pM2 = '66666666-6666-4666-8666-666666666612';
  const pM3 = '66666666-6666-4666-8666-666666666613';
  const pM4 = '66666666-6666-4666-8666-666666666614';
  const pM5 = '66666666-6666-4666-8666-666666666615';

  const woB1 = '77777777-7777-4777-8777-777777777701';
  const woB2 = '77777777-7777-4777-8777-777777777702';
  const woB3 = '77777777-7777-4777-8777-777777777703';
  const woM1 = '77777777-7777-4777-8777-777777777711';

  const qB1 = '88888888-8888-4888-8888-888888888801';
  const qB2 = '88888888-8888-4888-8888-888888888802';

  const regBorr = '99999999-9999-4999-8999-999999999901';
  const regMotos = '99999999-9999-4999-8999-999999999902';

  const recB1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01';
  const recB2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02';

  const state: MockState = {
    seq: 500,
    units: [
      {
        id: UNIT_BORRACHARIA_ID,
        slug: 'borracharia',
        name: 'Borracharia',
        phone: '(11) 99999-0001',
        address: 'Av. Principal, 100 - Box 1',
        is_active: true,
      },
      {
        id: UNIT_MOTOS_ID,
        slug: 'mecanica_motos',
        name: 'Mecânica de Motos',
        phone: '(11) 99999-0002',
        address: 'Av. Principal, 100 - Box 2',
        is_active: true,
      },
    ],
    users: [
      {
        id: USER_MATEUS_ID,
        username: 'mateusgregorio178',
        email: 'mateusgregorio178@gmail.com',
        avatar_url: null,
        full_name: 'Mateus Gregório',
        password: null,
        role: 'SUPER_ADMIN',
        unit_id: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: USER_DONO1_ID,
        username: 'dono1',
        email: 'dono1@oficina.local',
        avatar_url: null,
        full_name: 'Carlos Dono',
        password: 'Borracharia@2026',
        role: 'OWNER',
        unit_id: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: USER_DONO2_ID,
        username: 'dono2',
        email: 'dono2@oficina.local',
        avatar_url: null,
        full_name: 'Roberto Dono',
        password: 'Borracharia@2026',
        role: 'OWNER',
        unit_id: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: USER_FUNC_BORR_ID,
        username: 'func_borracharia',
        email: 'borracharia@oficina.local',
        avatar_url: null,
        full_name: 'João Borracheiro',
        password: 'Borracharia@2026',
        role: 'EMPLOYEE',
        unit_id: UNIT_BORRACHARIA_ID,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: USER_FUNC_MOTOS_ID,
        username: 'func_motos',
        email: 'motos@oficina.local',
        avatar_url: null,
        full_name: 'Pedro Mecânico',
        password: 'Borracharia@2026',
        role: 'EMPLOYEE',
        unit_id: UNIT_MOTOS_ID,
        is_active: true,
        created_at: createdAt,
      },
    ],
    unitModules: {
      [UNIT_BORRACHARIA_ID]: makeModules(),
      [UNIT_MOTOS_ID]: makeModules(),
    },
    paymentMethods: [
      { id: 'pm-cash', code: 'CASH', name: 'Dinheiro', is_active: true },
      { id: 'pm-pix', code: 'PIX', name: 'Pix', is_active: true },
      { id: 'pm-debit', code: 'DEBIT_CARD', name: 'Cartão de Débito', is_active: true },
      { id: 'pm-credit', code: 'CREDIT_CARD', name: 'Cartão de Crédito', is_active: true },
      { id: 'pm-fiado', code: 'FIADO', name: 'Fiado', is_active: true },
    ],
    clients: [
      {
        id: CLIENT_1_ID,
        full_name: 'José Almeida',
        nickname: 'Zé do Caminhão',
        phone: '(11) 98888-1001',
        cpf_cnpj: '11122233344',
        notes: 'Cliente frequente de borracharia pesada.',
        credit_limit: '800.00',
        is_active: true,
        vehicles_count: 1,
        created_at: createdAt,
      },
      {
        id: CLIENT_2_ID,
        full_name: 'Ana Paula Ferreira',
        nickname: 'Ana Motoboy',
        phone: '(11) 98888-1002',
        cpf_cnpj: '22233344455',
        notes: 'Atendida nas duas unidades.',
        credit_limit: '300.00',
        is_active: true,
        vehicles_count: 2,
        created_at: createdAt,
      },
      {
        id: CLIENT_3_ID,
        full_name: 'Fazenda Boa Vista Agro',
        nickname: 'Boa Vista',
        phone: '(11) 98888-1003',
        cpf_cnpj: '12345678000199',
        notes: 'Manutenção de pneus agrícolas.',
        credit_limit: '2500.00',
        is_active: true,
        vehicles_count: 1,
        created_at: createdAt,
      },
    ],
    vehicles: [
      {
        id: VEH_1_ID,
        client_id: CLIENT_1_ID,
        client_name: 'José Almeida',
        license_plate: 'ABC1D23',
        vehicle_type: 'TRUCK_BUS',
        brand: 'Volvo',
        model: 'FH 540',
        year: 2021,
        color: 'Branco',
        notes: 'Pneu 295/80 R22.5',
        is_active: true,
        created_at: createdAt,
      },
      {
        id: VEH_2_ID,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        license_plate: 'MOT2E45',
        vehicle_type: 'MOTORCYCLE',
        brand: 'Honda',
        model: 'CG 160 Titan',
        year: 2023,
        color: 'Vermelha',
        notes: 'Revisão a cada 3.000 km',
        is_active: true,
        created_at: createdAt,
      },
      {
        id: VEH_3_ID,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        license_plate: 'CAR3F67',
        vehicle_type: 'CAR',
        brand: 'Fiat',
        model: 'Uno',
        year: 2019,
        color: 'Prata',
        notes: 'Pneu 175/70 R14',
        is_active: true,
        created_at: createdAt,
      },
      {
        id: VEH_4_ID,
        client_id: CLIENT_3_ID,
        client_name: 'Fazenda Boa Vista Agro',
        license_plate: 'TRT4G89',
        vehicle_type: 'TRACTOR_AGRI',
        brand: 'Massey Ferguson',
        model: 'MF 4275',
        year: 2020,
        color: 'Vermelho',
        notes: 'Pneu traseiro 18.4-30',
        is_active: true,
        created_at: createdAt,
      },
    ],
    suppliers: [
      {
        id: SUPP_BORR_ID,
        unit_id: UNIT_BORRACHARIA_ID,
        name: 'Distribuidora Paulista de Pneus Ltda',
        phone: '(11) 98765-4321',
        cpf_cnpj: '11222333000188',
        notes: 'Entrega às terças e quintas',
        is_active: true,
        created_at: createdAt,
      },
      {
        id: SUPP_MOTOS_ID,
        unit_id: UNIT_MOTOS_ID,
        name: 'Moto Peças Brasil Atacadista',
        phone: '(11) 97654-3210',
        cpf_cnpj: '99888777000166',
        notes: 'Faturamento 28 dias',
        is_active: true,
        created_at: createdAt,
      },
    ],
    products: [
      {
        id: pB1,
        unit_id: UNIT_BORRACHARIA_ID,
        sku: 'PNEU-1757014-P1',
        name: 'Pneu Pirelli 175/70 R14 Cinturato P1',
        category: 'TIRE',
        is_tire: true,
        tire_measure: '175/70 R14',
        tire_brand: 'Pirelli',
        tire_model: 'Cinturato P1',
        tire_condition: 'NEW',
        cost_price: '220.00',
        sale_price: '330.00',
        stock_quantity: 8,
        min_stock_quantity: 4,
        supplier_id: SUPP_BORR_ID,
        supplier_name: 'Distribuidora Paulista de Pneus Ltda',
        location: 'Pátio A1',
        unit_measure: 'UN',
        ncm: '40111000',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pB2,
        unit_id: UNIT_BORRACHARIA_ID,
        sku: 'PNEU-1757014-USD',
        name: 'Pneu Usado Passeio 175/70 R14 Meia Vida',
        category: 'TIRE',
        is_tire: true,
        tire_measure: '175/70 R14',
        tire_brand: 'Pirelli',
        tire_model: null,
        tire_condition: 'USED',
        cost_price: '60.00',
        sale_price: '130.00',
        stock_quantity: 3,
        min_stock_quantity: 2,
        supplier_id: SUPP_BORR_ID,
        supplier_name: 'Distribuidora Paulista de Pneus Ltda',
        location: 'Pátio Usados',
        unit_measure: 'UN',
        ncm: '40122000',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pB3,
        unit_id: UNIT_BORRACHARIA_ID,
        sku: 'PNEU-2958022-MCH',
        name: 'Pneu de Caminhão 295/80 R22.5 Michelin X Multi',
        category: 'TIRE',
        is_tire: true,
        tire_measure: '295/80 R22.5',
        tire_brand: 'Michelin',
        tire_model: 'X Multi',
        tire_condition: 'NEW',
        cost_price: '1850.00',
        sale_price: '2450.00',
        stock_quantity: 4,
        min_stock_quantity: 2,
        supplier_id: SUPP_BORR_ID,
        supplier_name: 'Distribuidora Paulista de Pneus Ltda',
        location: 'Pátio Pesado',
        unit_measure: 'UN',
        ncm: '40112090',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pB4,
        unit_id: UNIT_BORRACHARIA_ID,
        sku: 'BICO-TR414',
        name: 'Bico de Válvula TR-414 sem câmara',
        category: 'ACCESSORY',
        is_tire: false,
        tire_measure: null,
        tire_brand: null,
        tire_model: null,
        tire_condition: null,
        cost_price: '1.50',
        sale_price: '7.00',
        stock_quantity: 2,
        min_stock_quantity: 10,
        supplier_id: SUPP_BORR_ID,
        supplier_name: 'Distribuidora Paulista de Pneus Ltda',
        location: 'Gaveta Bicos',
        unit_measure: 'UN',
        ncm: '84818099',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pB5,
        unit_id: UNIT_BORRACHARIA_ID,
        sku: 'REM-R02-VIP',
        name: 'Remendo a Frio R-02 Vipal',
        category: 'PART',
        is_tire: false,
        tire_measure: null,
        tire_brand: null,
        tire_model: null,
        tire_condition: null,
        cost_price: '3.00',
        sale_price: '12.00',
        stock_quantity: 50,
        min_stock_quantity: 15,
        supplier_id: SUPP_BORR_ID,
        supplier_name: 'Distribuidora Paulista de Pneus Ltda',
        location: 'Bancada Vulc',
        unit_measure: 'UN',
        ncm: '40082100',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pM1,
        unit_id: UNIT_MOTOS_ID,
        sku: 'PNEU-MOTO-909018-LEV',
        name: 'Pneu Traseiro Moto 90/90-18 Levorin Matrix',
        category: 'TIRE',
        is_tire: true,
        tire_measure: '90/90-18',
        tire_brand: 'Levorin',
        tire_model: 'Matrix',
        tire_condition: 'NEW',
        cost_price: '120.00',
        sale_price: '195.00',
        stock_quantity: 6,
        min_stock_quantity: 3,
        supplier_id: SUPP_MOTOS_ID,
        supplier_name: 'Moto Peças Brasil Atacadista',
        location: 'Prateleira Pneus Moto',
        unit_measure: 'UN',
        ncm: '40114000',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pM2,
        unit_id: UNIT_MOTOS_ID,
        sku: 'PNEU-MOTO-8010018-USD',
        name: 'Pneu Usado Dianteiro Moto 80/100-18',
        category: 'TIRE',
        is_tire: true,
        tire_measure: '80/100-18',
        tire_brand: 'Levorin',
        tire_model: null,
        tire_condition: 'USED',
        cost_price: '35.00',
        sale_price: '75.00',
        stock_quantity: 1,
        min_stock_quantity: 2,
        supplier_id: SUPP_MOTOS_ID,
        supplier_name: 'Moto Peças Brasil Atacadista',
        location: 'Prateleira Usados Moto',
        unit_measure: 'UN',
        ncm: '40122000',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pM3,
        unit_id: UNIT_MOTOS_ID,
        sku: 'OLEO-MOBIL-20W50',
        name: 'Óleo Motor Mobil Super Moto 20W50 1L',
        category: 'FLUID',
        is_tire: false,
        tire_measure: null,
        tire_brand: null,
        tire_model: null,
        tire_condition: null,
        cost_price: '22.00',
        sale_price: '38.00',
        stock_quantity: 24,
        min_stock_quantity: 6,
        supplier_id: SUPP_MOTOS_ID,
        supplier_name: 'Moto Peças Brasil Atacadista',
        location: 'Prateleira Óleos',
        unit_measure: 'LT',
        ncm: '27101932',
        cfop: '5405',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pM4,
        unit_id: UNIT_MOTOS_ID,
        sku: 'REL-CG160-VAZ',
        name: 'Kit Relação Transmissão CG 160 Vaz',
        category: 'PART',
        is_tire: false,
        tire_measure: null,
        tire_brand: null,
        tire_model: null,
        tire_condition: null,
        cost_price: '85.00',
        sale_price: '150.00',
        stock_quantity: 5,
        min_stock_quantity: 2,
        supplier_id: SUPP_MOTOS_ID,
        supplier_name: 'Moto Peças Brasil Atacadista',
        location: 'Caixa Relações',
        unit_measure: 'JG',
        ncm: '87141000',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
      {
        id: pM5,
        unit_id: UNIT_MOTOS_ID,
        sku: 'PAST-CG160-COB',
        name: 'Pastilha de Freio Dianteira Cobreq CG 160',
        category: 'PART',
        is_tire: false,
        tire_measure: null,
        tire_brand: null,
        tire_model: null,
        tire_condition: null,
        cost_price: '18.00',
        sale_price: '40.00',
        stock_quantity: 0,
        min_stock_quantity: 4,
        supplier_id: SUPP_MOTOS_ID,
        supplier_name: 'Moto Peças Brasil Atacadista',
        location: 'Caixa Freios',
        unit_measure: 'PAR',
        ncm: '87141000',
        cfop: '5102',
        cest: null,
        is_active: true,
        created_at: createdAt,
      },
    ],
    stockMovements: [
      {
        id: 'mov-seed-1',
        unit_id: UNIT_BORRACHARIA_ID,
        product_id: pB1,
        product_name: 'Pneu Pirelli 175/70 R14 Cinturato P1',
        movement_type: 'PURCHASE_ENTRY',
        quantity_delta: 8,
        previous_quantity: 0,
        new_quantity: 8,
        unit_cost: '220.00',
        supplier_id: SUPP_BORR_ID,
        supplier_name: 'Distribuidora Paulista de Pneus Ltda',
        invoice_number: 'NF-10421',
        reason: 'Saldo inicial de cadastro',
        reference_type: 'INITIAL_STOCK',
        reference_id: null,
        created_by_name: 'Carlos Dono',
        created_at: createdAt,
      },
      {
        id: 'mov-seed-2',
        unit_id: UNIT_MOTOS_ID,
        product_id: pM3,
        product_name: 'Óleo Motor Mobil Super Moto 20W50 1L',
        movement_type: 'PURCHASE_ENTRY',
        quantity_delta: 24,
        previous_quantity: 0,
        new_quantity: 24,
        unit_cost: '22.00',
        supplier_id: SUPP_MOTOS_ID,
        supplier_name: 'Moto Peças Brasil Atacadista',
        invoice_number: 'NF-20890',
        reason: 'Saldo inicial de cadastro',
        reference_type: 'INITIAL_STOCK',
        reference_id: null,
        created_by_name: 'Carlos Dono',
        created_at: createdAt,
      },
    ],
    workOrders: [
      {
        id: woB1,
        unit_id: UNIT_BORRACHARIA_ID,
        number: 1,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        client_phone: '(11) 98888-1002',
        vehicle_id: VEH_3_ID,
        vehicle_plate: 'CAR3F67',
        vehicle_model: 'Fiat Uno',
        status: 'COMPLETED',
        description: 'Troca de 2 pneus dianteiros e alinhamento',
        internal_notes: 'Serviço executado com sucesso e veículo liberado.',
        subtotal_services: '80.00',
        subtotal_products: '660.00',
        discount: '0.00',
        total_amount: '740.00',
        total_cost: '440.00',
        total_profit: '300.00',
        margin_percent: '40.54',
        opened_at: createdAt,
        completed_at: createdAt,
        created_by: USER_DONO1_ID,
        assigned_to: USER_FUNC_BORR_ID,
        created_at: createdAt,
        items: [
          {
            id: 'woi-1',
            work_order_id: woB1,
            item_type: 'SERVICE',
            product_id: null,
            service_code: '14.01',
            name: 'Alinhamento e Balanceamento',
            quantity: 1,
            unit_price: '80.00',
            cost_price: null,
            total_price: '80.00',
            created_at: createdAt,
          },
          {
            id: 'woi-2',
            work_order_id: woB1,
            item_type: 'PRODUCT',
            product_id: pB1,
            service_code: null,
            name: 'Pneu Pirelli 175/70 R14 Cinturato P1',
            quantity: 2,
            unit_price: '330.00',
            cost_price: '220.00',
            total_price: '660.00',
            created_at: createdAt,
          },
        ],
        checklist: {
          id: 'chk-1',
          work_order_id: woB1,
          fuel_level: 'HALF',
          odometer: 85400,
          notes: 'Pequeno arranhão parachoque dianteiro esquerdo.',
          created_at: createdAt,
        },
      },
      {
        id: woB2,
        unit_id: UNIT_BORRACHARIA_ID,
        number: 2,
        client_id: CLIENT_1_ID,
        client_name: 'José Almeida',
        client_phone: '(11) 98888-1001',
        vehicle_id: VEH_1_ID,
        vehicle_plate: 'ABC1D23',
        vehicle_model: 'Volvo FH 540',
        status: 'IN_PROGRESS',
        description: 'Conserto de furo pneu traseiro direito e calibragem geral',
        internal_notes: 'Aguardando liberação do borracheiro.',
        subtotal_services: '65.00',
        subtotal_products: '12.00',
        discount: '0.00',
        total_amount: '77.00',
        total_cost: '3.00',
        total_profit: '74.00',
        margin_percent: '96.10',
        opened_at: createdAt,
        completed_at: null,
        created_by: USER_DONO1_ID,
        assigned_to: USER_FUNC_BORR_ID,
        created_at: createdAt,
        items: [
          {
            id: 'woi-3',
            work_order_id: woB2,
            item_type: 'SERVICE',
            product_id: null,
            service_code: '14.01',
            name: 'Remendo a Quente Pneu Pesado',
            quantity: 1,
            unit_price: '65.00',
            cost_price: null,
            total_price: '65.00',
            created_at: createdAt,
          },
          {
            id: 'woi-4',
            work_order_id: woB2,
            item_type: 'PRODUCT',
            product_id: pB5,
            service_code: null,
            name: 'Remendo a Frio R-02 Vipal',
            quantity: 1,
            unit_price: '12.00',
            cost_price: '3.00',
            total_price: '12.00',
            created_at: createdAt,
          },
        ],
        checklist: {
          id: 'chk-2',
          work_order_id: woB2,
          fuel_level: 'FULL',
          odometer: 215000,
          notes: null,
          created_at: createdAt,
        },
      },
      {
        id: woB3,
        unit_id: UNIT_BORRACHARIA_ID,
        number: 3,
        client_id: CLIENT_3_ID,
        client_name: 'Fazenda Boa Vista Agro',
        client_phone: '(11) 98888-1003',
        vehicle_id: VEH_4_ID,
        vehicle_plate: 'TRT4G89',
        vehicle_model: 'Massey Ferguson MF 4275',
        status: 'OPEN',
        description: 'Avaliação de corte lateral em pneu agrícola traseiro',
        internal_notes: null,
        subtotal_services: '180.00',
        subtotal_products: '0.00',
        discount: '0.00',
        total_amount: '180.00',
        total_cost: '0.00',
        total_profit: '180.00',
        margin_percent: '100.00',
        opened_at: createdAt,
        completed_at: null,
        created_by: USER_DONO1_ID,
        assigned_to: null,
        created_at: createdAt,
        items: [
          {
            id: 'woi-5',
            work_order_id: woB3,
            item_type: 'SERVICE',
            product_id: null,
            service_code: '14.01',
            name: 'Vulcanização Lateral Pneu Agrícola',
            quantity: 1,
            unit_price: '180.00',
            cost_price: null,
            total_price: '180.00',
            created_at: createdAt,
          },
        ],
        checklist: {
          id: 'chk-3',
          work_order_id: woB3,
          fuel_level: 'ONE_QUARTER',
          odometer: 4200,
          notes: 'Pneu com barro na lateral.',
          created_at: createdAt,
        },
      },
      {
        id: woM1,
        unit_id: UNIT_MOTOS_ID,
        number: 1,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        client_phone: '(11) 98888-1002',
        vehicle_id: VEH_2_ID,
        vehicle_plate: 'MOT2E45',
        vehicle_model: 'Honda CG 160 Titan',
        status: 'OPEN',
        description: 'Revisão dos 18.000 km, troca de óleo e kit relação',
        internal_notes: 'Cliente aguarda orçamento de pastilhas.',
        subtotal_services: '60.00',
        subtotal_products: '188.00',
        discount: '0.00',
        total_amount: '248.00',
        total_cost: '107.00',
        total_profit: '141.00',
        margin_percent: '56.85',
        opened_at: createdAt,
        completed_at: null,
        created_by: USER_DONO1_ID,
        assigned_to: USER_FUNC_MOTOS_ID,
        created_at: createdAt,
        items: [
          {
            id: 'woi-6',
            work_order_id: woM1,
            item_type: 'PRODUCT',
            product_id: pM3,
            service_code: null,
            name: 'Óleo Motor Mobil Super Moto 20W50 1L',
            quantity: 1,
            unit_price: '38.00',
            cost_price: '22.00',
            total_price: '38.00',
            created_at: createdAt,
          },
          {
            id: 'woi-7',
            work_order_id: woM1,
            item_type: 'PRODUCT',
            product_id: pM4,
            service_code: null,
            name: 'Kit Relação Transmissão CG 160 Vaz',
            quantity: 1,
            unit_price: '150.00',
            cost_price: '85.00',
            total_price: '150.00',
            created_at: createdAt,
          },
          {
            id: 'woi-8',
            work_order_id: woM1,
            item_type: 'SERVICE',
            product_id: null,
            service_code: '14.01',
            name: 'Mão de Obra Troca de Relação e Óleo',
            quantity: 1,
            unit_price: '60.00',
            cost_price: null,
            total_price: '60.00',
            created_at: createdAt,
          },
        ],
        checklist: {
          id: 'chk-4',
          work_order_id: woM1,
          fuel_level: 'HALF',
          odometer: 18250,
          notes: 'Baú traseiro instalado.',
          created_at: createdAt,
        },
      },
    ],
    quotes: [
      {
        id: qB1,
        unit_id: UNIT_BORRACHARIA_ID,
        number: 1,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        client_phone: '(11) 98888-1002',
        vehicle_id: VEH_3_ID,
        vehicle_plate: 'CAR3F67',
        vehicle_model: 'Fiat Uno',
        status: 'OPEN',
        description: 'Troca preventiva dos 2 pneus traseiros 175/70 R14',
        subtotal_services: '50.00',
        subtotal_products: '660.00',
        discount: '0.00',
        total_amount: '710.00',
        valid_until: in7Days,
        converted_work_order_id: null,
        created_at: createdAt,
        items: [
          {
            id: 'qi-1',
            quote_id: qB1,
            item_type: 'PRODUCT',
            product_id: pB1,
            name: 'Pneu Pirelli 175/70 R14 Cinturato P1',
            quantity: 2,
            unit_price: '330.00',
            total_price: '660.00',
          },
          {
            id: 'qi-2',
            quote_id: qB1,
            item_type: 'SERVICE',
            product_id: null,
            name: 'Montagem e Balanceamento',
            quantity: 2,
            unit_price: '25.00',
            total_price: '50.00',
          },
        ],
      },
      {
        id: qB2,
        unit_id: UNIT_BORRACHARIA_ID,
        number: 2,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        client_phone: '(11) 98888-1002',
        vehicle_id: VEH_3_ID,
        vehicle_plate: 'CAR3F67',
        vehicle_model: 'Fiat Uno',
        status: 'CONVERTED',
        description: 'Orçamento inicial convertido na OS #0001',
        subtotal_services: '80.00',
        subtotal_products: '660.00',
        discount: '0.00',
        total_amount: '740.00',
        valid_until: null,
        converted_work_order_id: woB1,
        created_at: createdAt,
        items: [
          {
            id: 'qi-3',
            quote_id: qB2,
            item_type: 'SERVICE',
            product_id: null,
            name: 'Alinhamento e Balanceamento',
            quantity: 1,
            unit_price: '80.00',
            total_price: '80.00',
          },
          {
            id: 'qi-4',
            quote_id: qB2,
            item_type: 'PRODUCT',
            product_id: pB1,
            name: 'Pneu Pirelli 175/70 R14 Cinturato P1',
            quantity: 2,
            unit_price: '330.00',
            total_price: '660.00',
          },
        ],
      },
    ],
    cashRegisters: [
      {
        id: regBorr,
        unit_id: UNIT_BORRACHARIA_ID,
        user_id: USER_DONO1_ID,
        opened_at: createdAt,
        closed_at: null,
        initial_balance: 150,
        current_balance: 935,
        total_inflows: 810,
        total_outflows: 25,
        status: 'OPEN',
        notes: 'Caixa diário aberto da Borracharia',
        movements: [
          {
            id: 'cm-1',
            cash_register_id: regBorr,
            type: 'INFLOW',
            amount: 740,
            payment_method: 'PIX',
            category: 'SERVICE_PAYMENT',
            description: 'Recebimento OS #0001 — Ana Paula Ferreira',
            reference_type: 'WORK_ORDER',
            reference_id: woB1,
            user_id: USER_DONO1_ID,
            created_at: createdAt,
          },
          {
            id: 'cm-2',
            cash_register_id: regBorr,
            type: 'INFLOW',
            amount: 70,
            payment_method: 'CASH',
            category: 'SERVICE_PAYMENT',
            description: 'Conserto de pneu de caminhão à vista',
            reference_type: null,
            reference_id: null,
            user_id: USER_DONO1_ID,
            created_at: createdAt,
          },
          {
            id: 'cm-3',
            cash_register_id: regBorr,
            type: 'OUTFLOW',
            amount: 25,
            payment_method: 'CASH',
            category: 'EXPENSE',
            description: 'Lanche e café para a oficina',
            reference_type: null,
            reference_id: null,
            user_id: USER_DONO1_ID,
            created_at: createdAt,
          },
        ],
      },
      {
        id: regMotos,
        unit_id: UNIT_MOTOS_ID,
        user_id: USER_DONO1_ID,
        opened_at: createdAt,
        closed_at: null,
        initial_balance: 200,
        current_balance: 448,
        total_inflows: 248,
        total_outflows: 0,
        status: 'OPEN',
        notes: 'Caixa diário aberto da Mecânica de Motos',
        movements: [
          {
            id: 'cm-4',
            cash_register_id: regMotos,
            type: 'INFLOW',
            amount: 248,
            payment_method: 'PIX',
            category: 'SERVICE_PAYMENT',
            description: 'Sinal revisão CG 160 Titan',
            reference_type: 'WORK_ORDER',
            reference_id: woM1,
            user_id: USER_DONO1_ID,
            created_at: createdAt,
          },
        ],
      },
    ],
    receivables: [
      {
        id: recB1,
        unit_id: UNIT_BORRACHARIA_ID,
        client_id: CLIENT_1_ID,
        client_name: 'José Almeida',
        original_amount: 350,
        current_balance: 200,
        status: 'PARTIALLY_PAID',
        due_date: in15Days,
        description: 'Vulcanização e pneu aro 16 a prazo',
        work_order_id: null,
        created_at: createdAt,
        payments: [
          {
            id: 'rp-1',
            receivable_id: recB1,
            amount: 150,
            payment_method: 'PIX',
            notes: 'Amortização inicial via Pix',
            user_id: USER_DONO1_ID,
            created_at: createdAt,
          },
        ],
      },
      {
        id: recB2,
        unit_id: UNIT_BORRACHARIA_ID,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        original_amount: 120,
        current_balance: 120,
        status: 'PENDING',
        due_date: ago5Days,
        description: 'Troca de câmara de ar e remendo a prazo',
        work_order_id: null,
        created_at: createdAt,
        payments: [],
      },
    ],
    schedules: [
      {
        id: 'sch-1',
        unit_id: UNIT_BORRACHARIA_ID,
        client_id: CLIENT_1_ID,
        client_name: 'José Almeida',
        client_phone: '(11) 98888-1001',
        vehicle_id: VEH_1_ID,
        vehicle_plate: 'ABC1D23',
        vehicle_model: 'Volvo FH 540',
        scheduled_date: today,
        scheduled_time: '09:00',
        estimated_duration_minutes: 60,
        service_description: 'Troca de 2 pneus dianteiros + balanceamento',
        notes: 'Cliente confirmou presença via WhatsApp',
        status: 'CONFIRMED',
        work_order_id: null,
        work_order_number: null,
        created_by: USER_DONO1_ID,
        created_at: createdAt,
      },
      {
        id: 'sch-2',
        unit_id: UNIT_BORRACHARIA_ID,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        client_phone: '(11) 98888-1002',
        vehicle_id: VEH_3_ID,
        vehicle_plate: 'CAR3F67',
        vehicle_model: 'Fiat Uno',
        scheduled_date: tomorrow,
        scheduled_time: '14:00',
        estimated_duration_minutes: 30,
        service_description: 'Vulcanização a quente em pneu reserva',
        notes: 'Trazer estepe para revisão',
        status: 'SCHEDULED',
        work_order_id: null,
        work_order_number: null,
        created_by: USER_DONO1_ID,
        created_at: createdAt,
      },
      {
        id: 'sch-3',
        unit_id: UNIT_MOTOS_ID,
        client_id: CLIENT_2_ID,
        client_name: 'Ana Paula Ferreira',
        client_phone: '(11) 98888-1002',
        vehicle_id: VEH_2_ID,
        vehicle_plate: 'MOT2E45',
        vehicle_model: 'Honda CG 160 Titan',
        scheduled_date: today,
        scheduled_time: '10:30',
        estimated_duration_minutes: 45,
        service_description: 'Troca de relação e pastilha de freio',
        notes: 'Moto CG 160 Titan',
        status: 'SCHEDULED',
        work_order_id: null,
        work_order_number: null,
        created_by: USER_DONO1_ID,
        created_at: createdAt,
      },
    ],
    fiscalConfigs: {
      [UNIT_BORRACHARIA_ID]: createDefaultFiscalConfig(UNIT_BORRACHARIA_ID, 'Borracharia'),
      [UNIT_MOTOS_ID]: createDefaultFiscalConfig(UNIT_MOTOS_ID, 'Mecânica de Motos'),
    },
    fiscalDocuments: [],
  };

  recomputeModuleDependents(state, UNIT_BORRACHARIA_ID);
  recomputeModuleDependents(state, UNIT_MOTOS_ID);
  return state;
}

function createDefaultFiscalConfig(unitId: string, tradeName: string) {
  return {
    id: `fcfg-${unitId}`,
    unit_id: unitId,
    cnpj: '12345678000190',
    legal_name: `Oficina ${tradeName} Ltda`,
    trade_name: tradeName,
    state_registration: '110042490114',
    municipal_registration: '123456',
    cnae_main: '4520006',
    tax_regime: 'SIMPLES_NACIONAL',
    cep: '01310100',
    street: 'Av. Principal',
    address_number: '100',
    complement: null,
    neighborhood: 'Centro',
    city: 'São Paulo',
    city_ibge_code: '3550308',
    state: 'SP',
    phone: '(11) 99999-0001',
    email: 'fiscal@oficina.local',
    environment: 'HOMOLOGATION',
    production_confirmed_at: null,
    production_confirmed_by: null,
    provider_name: 'fake',
    provider_account_id: 'demo-account',
    has_provider_credentials: true,
    csc_id: '000001',
    has_csc: true,
    has_certificate: true,
    has_certificate_password: true,
    certificate_filename: 'certificado-demo-a1.pfx',
    certificate_subject: `CN=OFICINA ${tradeName.toUpperCase()}`,
    certificate_expires_at: todayOffsetISO(365),
    certificate_uploaded_at: nowISO(),
    nfse_enabled: true,
    nfse_series: '1',
    nfse_next_number: 1,
    nfce_enabled: true,
    nfce_series: '1',
    nfce_next_number: 1,
    nfe_enabled: true,
    nfe_series: '1',
    nfe_next_number: 1,
    default_service_code: '14.01',
    default_iss_rate: '2.00',
    default_ncm: '40111000',
    default_cfop_product: '5102',
    default_csosn: '102',
    is_complete: true,
    missing_fields: [],
    updated_at: nowISO(),
  };
}

function recomputeModuleDependents(state: MockState, unitId: string) {
  const mods = state.unitModules[unitId] || [];
  const enabledSet = new Set(mods.filter((m) => m.is_enabled).map((m) => m.module_code));
  for (const mod of mods) {
    mod.active_dependents = mods
      .filter((other) => other.is_enabled && other.depends_on.includes(mod.module_code))
      .map((other) => other.module_code);
  }
  return enabledSet;
}

function decorateProduct(p: any, isOwner: boolean) {
  const is_low_stock = p.stock_quantity <= p.min_stock_quantity;
  const base = {
    id: p.id,
    unit_id: p.unit_id,
    sku: p.sku,
    name: p.name,
    category: p.category,
    is_tire: p.is_tire,
    tire_measure: p.tire_measure,
    tire_brand: p.tire_brand,
    tire_model: p.tire_model,
    tire_condition: p.tire_condition,
    sale_price: toDec(p.sale_price),
    stock_quantity: p.stock_quantity,
    min_stock_quantity: p.min_stock_quantity,
    is_low_stock,
    supplier_id: p.supplier_id,
    supplier_name: p.supplier_name,
    location: p.location,
    unit_measure: p.unit_measure,
    ncm: p.ncm,
    cfop: p.cfop,
    cest: p.cest,
    photo_url: p.photo_url ?? null,
    compatible_motorcycles: Array.isArray(p.compatible_motorcycles) ? p.compatible_motorcycles : [],
    is_active: p.is_active,
    created_at: p.created_at,
  };
  if (!isOwner) return base;
  const sale = Number(p.sale_price) || 0;
  const cost = Number(p.cost_price) || 0;
  const marginAmount = sale - cost;
  const marginPercent = sale > 0 ? (marginAmount / sale) * 100 : 0;
  return {
    ...base,
    cost_price: toDec(cost),
    margin_amount: toDec(marginAmount),
    margin_percent: marginPercent.toFixed(2),
  };
}

function decorateWorkOrder(wo: any, isOwner: boolean) {
  if (isOwner) return wo;
  const { total_cost: _tc, total_profit: _tp, margin_percent: _mp, items, ...rest } = wo;
  return {
    ...rest,
    items: (items || []).map(({ cost_price: _cp, ...itemRest }: any) => itemRest),
  };
}

function recalculateWorkOrderTotals(wo: any) {
  let subServices = 0;
  let subProducts = 0;
  let totalCost = 0;
  for (const item of wo.items || []) {
    const lineTotal = Number(item.unit_price) * Number(item.quantity);
    item.total_price = toDec(lineTotal);
    if (item.item_type === 'SERVICE') {
      subServices += lineTotal;
    } else {
      subProducts += lineTotal;
      totalCost += (Number(item.cost_price) || 0) * Number(item.quantity);
    }
  }
  const discount = Number(wo.discount) || 0;
  const totalAmount = Math.max(0, subServices + subProducts - discount);
  const totalProfit = totalAmount - totalCost;
  const marginPercent = totalAmount > 0 ? (totalProfit / totalAmount) * 100 : 0;
  wo.subtotal_services = toDec(subServices);
  wo.subtotal_products = toDec(subProducts);
  wo.total_amount = toDec(totalAmount);
  wo.total_cost = toDec(totalCost);
  wo.total_profit = toDec(totalProfit);
  wo.margin_percent = marginPercent.toFixed(2);
}

export class MockApiEngine {
  private state: MockState;
  private persistToBrowserStorage: boolean;

  constructor(persistToBrowserStorage = false) {
    this.persistToBrowserStorage = persistToBrowserStorage;
    this.state = this.loadState();
  }

  private loadState(): MockState {
    if (this.persistToBrowserStorage && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as MockState;
          if (parsed && Array.isArray(parsed.units) && Array.isArray(parsed.users)) {
            const defaultEmailByUsername: Record<string, string> = {
              mateusgregorio178: 'mateusgregorio178@gmail.com',
              dono1: 'dono1@oficina.local',
              dono2: 'dono2@oficina.local',
              func_borracharia: 'borracharia@oficina.local',
              func_motos: 'motos@oficina.local',
            };
            for (const u of parsed.users) {
              if (u.email === undefined) {
                u.email = defaultEmailByUsername[u.username] ?? null;
              }
              if (u.avatar_url === undefined) {
                u.avatar_url = null;
              }
            }
            const mateusUser = parsed.users.find(
              (u) => (u.email || '').toLowerCase() === 'mateusgregorio178@gmail.com'
            );
            if (mateusUser) {
              mateusUser.role = 'SUPER_ADMIN';
              mateusUser.unit_id = null;
            } else {
              parsed.users.unshift({
                id: USER_MATEUS_ID,
                username: 'mateusgregorio178',
                email: 'mateusgregorio178@gmail.com',
                avatar_url: null,
                full_name: 'Mateus Gregório',
                password: null,
                role: 'SUPER_ADMIN',
                unit_id: null,
                is_active: true,
                created_at: nowISO(),
              });
            }
            return parsed;
          }
        }
      } catch {
        // fallback to fresh seed
      }
    }
    return createInitialState();
  }

  private saveState(): void {
    if (this.persistToBrowserStorage && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        // ignore quota errors
      }
    }
  }

  public reset(): void {
    this.state = createInitialState();
    this.saveState();
  }

  private nextId(prefix: string): string {
    this.state.seq += 1;
    const hex = this.state.seq.toString(16).padStart(12, '0');
    return `${prefix.slice(0, 8).padEnd(8, '0')}-0000-4000-8000-${hex}`;
  }

  private getCurrentUser(headers?: Record<string, string | undefined>): StoredUser | null {
    const auth = headers?.authorization || headers?.Authorization || '';
    const match = /^Bearer\s+mock-access-(.+)$/i.exec(auth.trim());
    if (!match) return null;
    const userId = match[1];
    return this.state.users.find((u) => u.id === userId && u.is_active) || null;
  }

  private toUserProfile(u: StoredUser) {
    return {
      id: u.id,
      username: u.username,
      email: u.email ?? null,
      avatar_url: u.avatar_url ?? null,
      full_name: u.full_name,
      role: u.role,
      unit_id: u.unit_id,
      is_active: u.is_active,
    };
  }

  private extractGoogleEmailFromCredential(credential: string): string | null {
    const trimmed = credential.trim();
    if (!trimmed) return null;
    if (trimmed.toLowerCase().startsWith('mock-google:')) {
      const email = trimmed.slice('mock-google:'.length).trim().toLowerCase();
      return email.includes('@') ? email : null;
    }
    const parts = trimmed.split('.');
    if (parts.length === 3) {
      try {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        const decoded =
          typeof atob === 'function'
            ? atob(padded)
            : typeof Buffer !== 'undefined'
              ? Buffer.from(padded, 'base64').toString('utf-8')
              : '';
        const payload = JSON.parse(decoded) as { email?: unknown };
        if (typeof payload.email === 'string' && payload.email.includes('@')) {
          return payload.email.trim().toLowerCase();
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  private generateUniqueUsernameFromEmail(email: string): string {
    const local = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]+/g, '').replace(/^[.-]+|[.-]+$/g, '');
    const base = (local.length >= 3 ? local : `user_${local || 'google'}`).slice(0, 50);
    let candidate = base;
    let suffix = 1;
    while (this.state.users.some((u) => u.username.toLowerCase() === candidate)) {
      suffix += 1;
      candidate = `${base.slice(0, 45)}${suffix}`;
    }
    return candidate;
  }

  private makeTokens(u: StoredUser) {
    return {
      access_token: `mock-access-${u.id}`,
      refresh_token: `mock-refresh-${u.id}`,
      token_type: 'bearer',
      expires_in: 1800,
      user: this.toUserProfile(u),
    };
  }

  private err(status: number, code: string, message: string): MockResponse {
    return { status, body: { code, message } };
  }

  public handle(req: MockRequest): MockResponse {
    const method = (req.method || 'GET').toUpperCase();
    let path = req.path.split('?')[0];
    if (path.startsWith('/api/v1')) {
      path = path.slice('/api/v1'.length) || '/';
    }
    if (!path.startsWith('/')) path = `/${path}`;
    const q = req.query || {};
    const body = (req.body || {}) as Record<string, any>;

    // Health
    if (method === 'GET' && path === '/health') {
      return { status: 200, body: { status: 'ok', database: 'mock' } };
    }

    // Auth
    if (method === 'GET' && path === '/auth/config') {
      const env = (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env) || {};
      return {
        status: 200,
        body: {
          google_client_id: env.VITE_GOOGLE_CLIENT_ID || null,
          google_only: env.VITE_GOOGLE_ONLY === 'true',
        },
      };
    }

    if (method === 'POST' && path === '/auth/google') {
      const credential = String(body.credential || '');
      const email = this.extractGoogleEmailFromCredential(credential);
      if (!email) {
        return this.err(
          401,
          'INVALID_GOOGLE_TOKEN',
          'Token do Google inválido ou expirado. Tente entrar novamente.'
        );
      }
      const matchedUser = this.state.users.find(
        (u) => (u.email || '').toLowerCase() === email
      );
      if (!matchedUser) {
        return this.err(
          403,
          'EMAIL_NOT_AUTHORIZED',
          'Esta conta Google não está pré-cadastrada. Peça ao dono para autorizar seu e-mail em Ajustes > Equipe e Acessos.'
        );
      }
      if (!matchedUser.is_active) {
        return this.err(403, 'INACTIVE_USER', 'Usuário inativo. Procure um administrador.');
      }
      return { status: 200, body: this.makeTokens(matchedUser) };
    }

    if (method === 'POST' && path === '/auth/login') {
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = this.state.users.find(
        (u) => u.username.toLowerCase() === username && u.is_active
      );
      if (!user) {
        return this.err(401, 'INVALID_CREDENTIALS', 'Usuário ou senha inválidos.');
      }
      if (user.password === null) {
        return this.err(
          401,
          'GOOGLE_AUTH_REQUIRED',
          'Esta conta utiliza acesso exclusivo via Google. Clique em Entrar com Google.'
        );
      }
      if (!VALID_PASSWORDS.has(password) && user.password !== password) {
        return this.err(401, 'INVALID_CREDENTIALS', 'Usuário ou senha inválidos.');
      }
      return { status: 200, body: this.makeTokens(user) };
    }

    if (method === 'POST' && path === '/auth/refresh') {
      const rt = String(body.refresh_token || '');
      const m = /^mock-refresh-(.+)$/.exec(rt);
      const user = m ? this.state.users.find((u) => u.id === m[1] && u.is_active) : null;
      if (!user) return this.err(401, 'INVALID_TOKEN', 'Sessão expirada.');
      return { status: 200, body: this.makeTokens(user) };
    }

    if (method === 'POST' && path === '/auth/logout') {
      return { status: 204, body: null };
    }

    const user = this.getCurrentUser(req.headers);
    if (!user) {
      return this.err(401, 'UNAUTHORIZED', 'Autenticação obrigatória.');
    }
    const isSuperAdmin = user.role === 'SUPER_ADMIN';
    const isOwner = user.role === 'OWNER' || isSuperAdmin;

    if (method === 'GET' && path === '/auth/me') {
      return { status: 200, body: this.toUserProfile(user) };
    }

    // Units
    if (method === 'GET' && path === '/units') {
      const list = isOwner
        ? this.state.units
        : this.state.units.filter((u) => u.id === user.unit_id);
      return { status: 200, body: list };
    }

    const unitMatch = /^\/units\/([^/]+)$/.exec(path);
    if (method === 'GET' && unitMatch) {
      const unit = this.state.units.find((u) => u.id === unitMatch[1]);
      if (!unit) return this.err(404, 'UNIT_NOT_FOUND', 'Unidade não encontrada.');
      return { status: 200, body: unit };
    }

    // Unit Modules
    const unitModsMatch = /^\/units\/([^/]+)\/modules$/.exec(path);
    if (method === 'GET' && unitModsMatch) {
      const unitId = unitModsMatch[1];
      recomputeModuleDependents(this.state, unitId);
      return { status: 200, body: this.state.unitModules[unitId] || [] };
    }

    const unitModToggleMatch = /^\/units\/([^/]+)\/modules\/([^/]+)$/.exec(path);
    if (method === 'PATCH' && unitModToggleMatch) {
      if (!isSuperAdmin) {
        return this.err(
          403,
          'SUPER_ADMIN_REQUIRED',
          'Apenas o SuperAdmin pode ligar ou desligar módulos da unidade.'
        );
      }
      const [, unitId, code] = unitModToggleMatch;
      const mods = this.state.unitModules[unitId] || [];
      const target = mods.find((m) => m.module_code === code);
      if (!target) return this.err(404, 'MODULE_NOT_FOUND', 'Módulo não encontrado.');
      const nextEnabled = Boolean(body.is_enabled);
      recomputeModuleDependents(this.state, unitId);
      if (nextEnabled) {
        const missingDep = target.depends_on.find(
          (dep: string) => !mods.find((m) => m.module_code === dep)?.is_enabled
        );
        if (missingDep) {
          return this.err(
            409,
            'MODULE_DEPENDENCY_MISSING',
            `Ative primeiro o módulo obrigatório: ${missingDep}.`
          );
        }
      } else if (target.active_dependents.length > 0) {
        return this.err(
          409,
          'MODULE_HAS_DEPENDENTS',
          `Desative primeiro os módulos dependentes: ${target.active_dependents.join(', ')}.`
        );
      }
      target.is_enabled = nextEnabled;
      recomputeModuleDependents(this.state, unitId);
      this.saveState();
      return { status: 200, body: target };
    }

    // Users
    if (path === '/users') {
      if (!isOwner) return this.err(403, 'FORBIDDEN', 'Apenas donos podem gerenciar usuários.');
      if (method === 'GET') {
        const visibleUsers = isSuperAdmin
          ? this.state.users
          : this.state.users.filter((u) => u.role !== 'SUPER_ADMIN');
        return {
          status: 200,
          body: visibleUsers.map(({ password: _p, ...u }) => u),
        };
      }
      if (method === 'POST') {
        if (body.role === 'SUPER_ADMIN' && !isSuperAdmin) {
          return this.err(
            403,
            'SUPER_ADMIN_REQUIRED',
            'Apenas o SuperAdmin pode cadastrar usuários com perfil SuperAdmin.'
          );
        }
        const rawEmail = body.email !== undefined && body.email !== null ? String(body.email).trim().toLowerCase() : '';
        const email = rawEmail || null;
        if (email && !email.includes('@')) {
          return this.err(422, 'INVALID_EMAIL', 'Informe um e-mail Google válido.');
        }
        if (email && this.state.users.some((u) => (u.email || '').toLowerCase() === email)) {
          return this.err(
            409,
            'EMAIL_ALREADY_EXISTS',
            'Este e-mail Google já está cadastrado para outro usuário.'
          );
        }

        const rawUsername = String(body.username || '').trim().toLowerCase();
        const username = rawUsername || (email ? this.generateUniqueUsernameFromEmail(email) : '');
        if (!username) {
          return this.err(422, 'INVALID_USERNAME', 'Informe o e-mail Google ou nome de usuário.');
        }
        if (this.state.users.some((u) => u.username.toLowerCase() === username)) {
          return this.err(409, 'USERNAME_ALREADY_EXISTS', 'Nome de usuário já está em uso.');
        }

        const nextRole: StoredUser['role'] =
          body.role === 'SUPER_ADMIN'
            ? 'SUPER_ADMIN'
            : body.role === 'OWNER'
            ? 'OWNER'
            : 'EMPLOYEE';

        const created: StoredUser = {
          id: this.nextId('22222222'),
          username,
          email,
          avatar_url: null,
          full_name: String(body.full_name || username),
          password: body.password ? String(body.password) : null,
          role: nextRole,
          unit_id: nextRole === 'EMPLOYEE' ? (body.unit_id || UNIT_BORRACHARIA_ID) : null,
          is_active: body.is_active !== false,
          created_at: nowISO(),
        };
        this.state.users.push(created);
        this.saveState();
        const { password: _p, ...safe } = created;
        return { status: 201, body: safe };
      }
    }

    const userIdMatch = /^\/users\/([^/]+)$/.exec(path);
    if (userIdMatch) {
      if (!isOwner) return this.err(403, 'FORBIDDEN', 'Apenas donos.');
      const target = this.state.users.find((u) => u.id === userIdMatch[1]);
      if (!target || (target.role === 'SUPER_ADMIN' && !isSuperAdmin)) {
        return this.err(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
      }
      if (method === 'GET') {
        const { password: _p, ...safe } = target;
        return { status: 200, body: safe };
      }
      if (method === 'PATCH') {
        if (body.role === 'SUPER_ADMIN' && !isSuperAdmin) {
          return this.err(
            403,
            'SUPER_ADMIN_REQUIRED',
            'Apenas o SuperAdmin pode atribuir o perfil SuperAdmin.'
          );
        }
        if (body.email !== undefined) {
          const normalizedEmail = body.email ? String(body.email).trim().toLowerCase() : null;
          if (
            normalizedEmail &&
            this.state.users.some(
              (u) => u.id !== target.id && (u.email || '').toLowerCase() === normalizedEmail
            )
          ) {
            return this.err(
              409,
              'EMAIL_ALREADY_EXISTS',
              'Este e-mail Google já está cadastrado para outro usuário.'
            );
          }
          target.email = normalizedEmail;
        }
        if (body.full_name !== undefined) target.full_name = String(body.full_name);
        if (body.password) target.password = String(body.password);
        if (body.role !== undefined) {
          target.role = body.role;
          if (body.role === 'OWNER' || body.role === 'SUPER_ADMIN') {
            target.unit_id = null;
          }
        }
        if (body.unit_id !== undefined) target.unit_id = body.unit_id;
        if (body.is_active !== undefined) target.is_active = Boolean(body.is_active);
        this.saveState();
        const { password: _p, ...safe } = target;
        return { status: 200, body: safe };
      }
    }

    // Payment methods
    if (path === '/payment-methods') {
      if (method === 'GET') {
        const activeOnly = q.active_only !== 'false';
        return {
          status: 200,
          body: activeOnly
            ? this.state.paymentMethods.filter((p) => p.is_active)
            : this.state.paymentMethods,
        };
      }
      if (method === 'POST') {
        const created = {
          id: this.nextId('pm000000'),
          code: String(body.code || '').toUpperCase(),
          name: String(body.name || ''),
          is_active: true,
        };
        this.state.paymentMethods.push(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    // Clients
    if (path === '/clients') {
      if (method === 'GET') {
        const search = (q.q || '').trim().toLowerCase();
        let items = this.state.clients.map((c) => {
          const vehiclesCount = this.state.vehicles.filter((v) => v.client_id === c.id).length;
          const base = { ...c, vehicles_count: vehiclesCount };
          if (!isOwner) delete base.credit_limit;
          return base;
        });
        if (search) {
          items = items.filter((c) => {
            const clientVehicles = this.state.vehicles.filter((v) => v.client_id === c.id);
            return (
              c.full_name.toLowerCase().includes(search) ||
              (c.nickname || '').toLowerCase().includes(search) ||
              (c.phone || '').toLowerCase().includes(search) ||
              (c.cpf_cnpj || '').toLowerCase().includes(search) ||
              clientVehicles.some((v) => v.license_plate.toLowerCase().includes(search))
            );
          });
        }
        return { status: 200, body: { items, total: items.length, page: 1, page_size: 50 } };
      }
      if (method === 'POST') {
        const created = {
          id: this.nextId('33333333'),
          full_name: String(body.full_name || '').trim(),
          nickname: body.nickname || null,
          phone: String(body.phone || '').trim(),
          cpf_cnpj: body.cpf_cnpj || null,
          notes: body.notes || null,
          credit_limit: body.credit_limit !== undefined ? toDec(body.credit_limit) : '0.00',
          is_active: true,
          vehicles_count: 0,
          created_at: nowISO(),
        };
        this.state.clients.unshift(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    const clientIdMatch = /^\/clients\/([^/]+)$/.exec(path);
    if (clientIdMatch) {
      const client = this.state.clients.find((c) => c.id === clientIdMatch[1]);
      if (!client) return this.err(404, 'CLIENT_NOT_FOUND', 'Cliente não encontrado.');
      if (method === 'GET') {
        const vehicles = this.state.vehicles.filter((v) => v.client_id === client.id);
        const result: any = { ...client, vehicles_count: vehicles.length, vehicles };
        if (!isOwner) delete result.credit_limit;
        return { status: 200, body: result };
      }
      if (method === 'PATCH') {
        Object.assign(client, {
          ...(body.full_name !== undefined ? { full_name: body.full_name } : {}),
          ...(body.nickname !== undefined ? { nickname: body.nickname } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
          ...(body.cpf_cnpj !== undefined ? { cpf_cnpj: body.cpf_cnpj } : {}),
          ...(body.notes !== undefined ? { notes: body.notes } : {}),
          ...(body.credit_limit !== undefined ? { credit_limit: toDec(body.credit_limit) } : {}),
          ...(body.is_active !== undefined ? { is_active: Boolean(body.is_active) } : {}),
        });
        this.saveState();
        return { status: 200, body: client };
      }
    }

    // Vehicles
    if (path === '/vehicles') {
      if (method === 'GET') {
        const search = (q.q || '').trim().toLowerCase();
        let items = [...this.state.vehicles];
        if (q.client_id) items = items.filter((v) => v.client_id === q.client_id);
        if (q.vehicle_type) items = items.filter((v) => v.vehicle_type === q.vehicle_type);
        if (search) {
          items = items.filter(
            (v) =>
              v.license_plate.toLowerCase().includes(search) ||
              v.brand.toLowerCase().includes(search) ||
              v.model.toLowerCase().includes(search) ||
              v.client_name.toLowerCase().includes(search)
          );
        }
        return { status: 200, body: { items, total: items.length, page: 1, page_size: 50 } };
      }
      if (method === 'POST') {
        const client = this.state.clients.find((c) => c.id === body.client_id);
        const plate = String(body.license_plate || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (this.state.vehicles.some((v) => v.license_plate === plate)) {
          return this.err(409, 'PLATE_EXISTS', 'Já existe um veículo cadastrado com esta placa.');
        }
        const created = {
          id: this.nextId('44444444'),
          client_id: body.client_id,
          client_name: client?.full_name || 'Cliente',
          license_plate: plate,
          vehicle_type: body.vehicle_type || 'CAR',
          brand: String(body.brand || ''),
          model: String(body.model || ''),
          year: body.year ? Number(body.year) : null,
          color: body.color || null,
          notes: body.notes || null,
          is_active: true,
          created_at: nowISO(),
        };
        this.state.vehicles.unshift(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    const vehicleIdMatch = /^\/vehicles\/([^/]+)$/.exec(path);
    if (vehicleIdMatch) {
      const vehicle = this.state.vehicles.find((v) => v.id === vehicleIdMatch[1]);
      if (!vehicle) return this.err(404, 'VEHICLE_NOT_FOUND', 'Veículo não encontrado.');
      if (method === 'GET') return { status: 200, body: vehicle };
      if (method === 'PATCH') {
        Object.assign(vehicle, body);
        if (body.license_plate) {
          vehicle.license_plate = String(body.license_plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
        }
        this.saveState();
        return { status: 200, body: vehicle };
      }
    }

    // Unit-scoped routes
    const unitScope = /^\/units\/([^/]+)(\/.*)$/.exec(path);
    if (unitScope) {
      const unitId = unitScope[1];
      const sub = unitScope[2];
      return this.handleUnitScoped(method, unitId, sub, q, body, user, isOwner);
    }

    return this.err(404, 'NOT_FOUND', `Rota mock não encontrada: ${method} ${path}`);
  }

  private handleUnitScoped(
    method: string,
    unitId: string,
    sub: string,
    q: Record<string, string | undefined>,
    body: Record<string, any>,
    user: StoredUser,
    isOwner: boolean
  ): MockResponse {
    const unit = this.state.units.find((u) => u.id === unitId);
    const unitName = unit?.name || 'Oficina';

    // ---------------- INVENTORY ----------------
    if (sub === '/inventory/products') {
      if (method === 'GET') {
        const search = (q.q || '').trim().toLowerCase();
        let list = this.state.products.filter((p) => p.unit_id === unitId);
        if (q.include_inactive !== 'true') list = list.filter((p) => p.is_active);
        if (q.category) list = list.filter((p) => p.category === q.category);
        if (q.is_tire === 'true') list = list.filter((p) => p.is_tire);
        if (q.tire_condition) list = list.filter((p) => p.tire_condition === q.tire_condition);
        if (q.low_stock_only === 'true') list = list.filter((p) => p.stock_quantity <= p.min_stock_quantity);
        if (search) {
          list = list.filter((p) => {
            const compatText = Array.isArray((p as any).compatible_motorcycles)
              ? ((p as any).compatible_motorcycles as Array<{
                  brand?: string;
                  model?: string;
                  year_start?: number | null;
                  year_end?: number | null;
                }>)
                  .map(
                    (m) =>
                      `${m.brand || ''} ${m.model || ''} ${m.year_start || ''} ${m.year_end || ''}`
                  )
                  .join(' ')
                  .toLowerCase()
              : '';
            return (
              p.name.toLowerCase().includes(search) ||
              (p.sku || '').toLowerCase().includes(search) ||
              (p.tire_measure || '').toLowerCase().includes(search) ||
              (p.tire_brand || '').toLowerCase().includes(search) ||
              compatText.includes(search)
            );
          });
        }
        const items = list.map((p) => decorateProduct(p, isOwner));
        return { status: 200, body: { items, total: items.length, page: 1, page_size: 50 } };
      }
      if (method === 'POST') {
        const supp = this.state.suppliers.find((s) => s.id === body.supplier_id);
        const created = {
          id: this.nextId('66666666'),
          unit_id: unitId,
          sku: body.sku || null,
          name: String(body.name || 'Produto'),
          category: body.category || 'OTHER',
          is_tire: Boolean(body.is_tire || body.category === 'TIRE'),
          tire_measure: body.tire_measure || null,
          tire_brand: body.tire_brand || null,
          tire_model: body.tire_model || null,
          tire_condition: body.tire_condition || null,
          cost_price: toDec(body.cost_price ?? 0),
          sale_price: toDec(body.sale_price ?? 0),
          stock_quantity: Number(body.initial_stock ?? 0),
          min_stock_quantity: Number(body.min_stock_quantity ?? 2),
          supplier_id: body.supplier_id || null,
          supplier_name: supp?.name || null,
          location: body.location || null,
          unit_measure: body.unit_measure || 'UN',
          ncm: body.ncm || null,
          cfop: body.cfop || null,
          cest: body.cest || null,
          photo_url: body.photo_url || null,
          compatible_motorcycles: Array.isArray(body.compatible_motorcycles)
            ? body.compatible_motorcycles
            : [],
          is_active: true,
          created_at: nowISO(),
        };
        this.state.products.unshift(created);
        this.saveState();
        return { status: 201, body: decorateProduct(created, isOwner) };
      }
    }

    const prodHistoryMatch = /^\/inventory\/products\/([^/]+)\/price-history$/.exec(sub);
    if (method === 'GET' && prodHistoryMatch) {
      const prod = this.state.products.find(
        (p) => p.unit_id === unitId && p.id === prodHistoryMatch[1]
      );
      if (!prod) return this.err(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
      const historyList = (this.state as any).productPriceHistory
        ? ((this.state as any).productPriceHistory as any[]).filter(
            (h) => h.unit_id === unitId && h.product_id === prod.id
          )
        : [];
      if (historyList.length === 0) {
        return {
          status: 200,
          body: [
            {
              id: `ph-init-${prod.id}`,
              unit_id: unitId,
              product_id: prod.id,
              previous_cost_price: null,
              new_cost_price: toDec(prod.cost_price),
              previous_sale_price: null,
              new_sale_price: toDec(prod.sale_price),
              reason: 'Cadastro inicial',
              created_by: user.id,
              created_at: prod.created_at || nowISO(),
            },
          ],
        };
      }
      return { status: 200, body: historyList };
    }

    const prodMatch = /^\/inventory\/products\/([^/]+)$/.exec(sub);
    if (prodMatch) {
      const prod = this.state.products.find((p) => p.unit_id === unitId && p.id === prodMatch[1]);
      if (!prod) return this.err(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
      if (method === 'GET') return { status: 200, body: decorateProduct(prod, isOwner) };
      if (method === 'PATCH') {
        Object.assign(prod, body);
        if (body.cost_price !== undefined) prod.cost_price = toDec(body.cost_price);
        if (body.sale_price !== undefined) prod.sale_price = toDec(body.sale_price);
        this.saveState();
        return { status: 200, body: decorateProduct(prod, isOwner) };
      }
    }

    if (method === 'POST' && sub === '/inventory/purchases') {
      const prod = this.state.products.find((p) => p.unit_id === unitId && p.id === body.product_id);
      if (!prod) return this.err(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
      const qty = Math.max(1, Number(body.quantity || 1));
      const prev = prod.stock_quantity;
      prod.stock_quantity = prev + qty;
      if (body.update_product_cost && body.unit_cost) prod.cost_price = toDec(body.unit_cost);
      const supp = this.state.suppliers.find((s) => s.id === body.supplier_id);
      const mov = {
        id: this.nextId('mov00000'),
        unit_id: unitId,
        product_id: prod.id,
        product_name: prod.name,
        movement_type: 'PURCHASE_ENTRY',
        quantity_delta: qty,
        previous_quantity: prev,
        new_quantity: prod.stock_quantity,
        unit_cost: toDec(body.unit_cost ?? prod.cost_price),
        supplier_id: body.supplier_id || null,
        supplier_name: supp?.name || null,
        invoice_number: body.invoice_number || null,
        reason: body.notes || 'Entrada por compra',
        reference_type: 'PURCHASE',
        reference_id: null,
        created_by_name: user.full_name,
        created_at: nowISO(),
      };
      this.state.stockMovements.unshift(mov);
      this.saveState();
      return { status: 201, body: mov };
    }

    if (method === 'POST' && sub === '/inventory/adjustments') {
      const prod = this.state.products.find((p) => p.unit_id === unitId && p.id === body.product_id);
      if (!prod) return this.err(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
      const prev = prod.stock_quantity;
      const nextQty =
        body.new_quantity !== undefined && body.new_quantity !== null
          ? Number(body.new_quantity)
          : prev + Number(body.quantity_delta || 0);
      if (nextQty < 0) return this.err(400, 'NEGATIVE_STOCK', 'O saldo não pode ficar negativo.');
      const delta = nextQty - prev;
      prod.stock_quantity = nextQty;
      const mov = {
        id: this.nextId('mov00000'),
        unit_id: unitId,
        product_id: prod.id,
        product_name: prod.name,
        movement_type: 'MANUAL_ADJUSTMENT',
        quantity_delta: delta,
        previous_quantity: prev,
        new_quantity: nextQty,
        unit_cost: null,
        supplier_id: null,
        supplier_name: null,
        invoice_number: null,
        reason: String(body.reason || 'Ajuste manual'),
        reference_type: 'ADJUSTMENT',
        reference_id: null,
        created_by_name: user.full_name,
        created_at: nowISO(),
      };
      this.state.stockMovements.unshift(mov);
      this.saveState();
      return { status: 201, body: mov };
    }

    if (method === 'GET' && sub === '/inventory/movements') {
      let items = this.state.stockMovements.filter((m) => m.unit_id === unitId);
      if (q.product_id) items = items.filter((m) => m.product_id === q.product_id);
      if (q.movement_type) items = items.filter((m) => m.movement_type === q.movement_type);
      return { status: 200, body: { items, total: items.length, page: 1, page_size: 50 } };
    }

    if (sub === '/inventory/suppliers') {
      if (method === 'GET') {
        const search = (q.q || '').trim().toLowerCase();
        let items = this.state.suppliers.filter((s) => s.unit_id === unitId);
        if (search) items = items.filter((s) => s.name.toLowerCase().includes(search));
        return { status: 200, body: items };
      }
      if (method === 'POST') {
        const created = {
          id: this.nextId('55555555'),
          unit_id: unitId,
          name: String(body.name || 'Fornecedor'),
          phone: body.phone || null,
          cpf_cnpj: body.cpf_cnpj || null,
          notes: body.notes || null,
          is_active: true,
          created_at: nowISO(),
        };
        this.state.suppliers.unshift(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    const suppMatch = /^\/inventory\/suppliers\/([^/]+)$/.exec(sub);
    if (method === 'PATCH' && suppMatch) {
      const supp = this.state.suppliers.find((s) => s.unit_id === unitId && s.id === suppMatch[1]);
      if (!supp) return this.err(404, 'SUPPLIER_NOT_FOUND', 'Fornecedor não encontrado.');
      Object.assign(supp, body);
      this.saveState();
      return { status: 200, body: supp };
    }

    if (method === 'GET' && sub === '/inventory/alerts') {
      const active = this.state.products.filter((p) => p.unit_id === unitId && p.is_active);
      const out = active.filter((p) => p.stock_quantity === 0);
      const low = active.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= p.min_stock_quantity);
      const items = [...out, ...low].map((p) => decorateProduct(p, isOwner));
      return {
        status: 200,
        body: { low_stock_count: low.length, out_of_stock_count: out.length, items },
      };
    }

    // ---------------- WORK ORDERS ----------------
    if (sub === '/work-orders') {
      if (method === 'GET') {
        const search = (q.search || '').trim().toLowerCase();
        let items = this.state.workOrders.filter((w) => w.unit_id === unitId);
        if (q.status) items = items.filter((w) => w.status === q.status);
        if (q.client_id) items = items.filter((w) => w.client_id === q.client_id);
        if (q.vehicle_id) items = items.filter((w) => w.vehicle_id === q.vehicle_id);
        if (search) {
          items = items.filter(
            (w) =>
              String(w.number).includes(search) ||
              w.client_name.toLowerCase().includes(search) ||
              w.vehicle_plate.toLowerCase().includes(search) ||
              w.description.toLowerCase().includes(search)
          );
        }
        const decorated = items.map((w) => decorateWorkOrder(w, isOwner));
        return { status: 200, body: { items: decorated, total: decorated.length, page: 1, page_size: 50 } };
      }
      if (method === 'POST') {
        const client = this.state.clients.find((c) => c.id === body.client_id);
        const vehicle = this.state.vehicles.find((v) => v.id === body.vehicle_id);
        const unitOrders = this.state.workOrders.filter((w) => w.unit_id === unitId);
        const nextNum = unitOrders.reduce((max, o) => Math.max(max, o.number), 0) + 1;
        const created = {
          id: this.nextId('77777777'),
          unit_id: unitId,
          number: nextNum,
          client_id: body.client_id,
          client_name: client?.full_name || 'Cliente',
          client_phone: client?.phone || null,
          vehicle_id: body.vehicle_id,
          vehicle_plate: vehicle?.license_plate || 'SEMPLACA',
          vehicle_model: vehicle ? `${vehicle.brand} ${vehicle.model}` : null,
          status: 'OPEN',
          description: String(body.description || 'Serviço geral'),
          internal_notes: body.internal_notes || null,
          subtotal_services: '0.00',
          subtotal_products: '0.00',
          discount: '0.00',
          total_amount: '0.00',
          total_cost: '0.00',
          total_profit: '0.00',
          margin_percent: '0.00',
          opened_at: nowISO(),
          completed_at: null,
          created_by: user.id,
          assigned_to: body.assigned_to || null,
          created_at: nowISO(),
          items: [],
          checklist: null,
        };
        this.state.workOrders.unshift(created);
        this.saveState();
        return { status: 201, body: decorateWorkOrder(created, isOwner) };
      }
    }

    const woMatch = /^\/work-orders\/([^/]+)$/.exec(sub);
    if (woMatch) {
      const wo = this.state.workOrders.find((w) => w.unit_id === unitId && w.id === woMatch[1]);
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'Ordem de serviço não encontrada.');
      if (method === 'GET') return { status: 200, body: decorateWorkOrder(wo, isOwner) };
      if (method === 'PATCH') {
        if (body.description !== undefined) wo.description = body.description;
        if (body.internal_notes !== undefined) wo.internal_notes = body.internal_notes;
        if (body.assigned_to !== undefined) wo.assigned_to = body.assigned_to;
        if (body.discount !== undefined) wo.discount = toDec(body.discount);
        recalculateWorkOrderTotals(wo);
        this.saveState();
        return { status: 200, body: decorateWorkOrder(wo, isOwner) };
      }
    }

    const woStatusMatch = /^\/work-orders\/([^/]+)\/status$/.exec(sub);
    if ((method === 'PATCH' || method === 'POST') && woStatusMatch) {
      const wo = this.state.workOrders.find((w) => w.unit_id === unitId && w.id === woStatusMatch[1]);
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'Ordem de serviço não encontrada.');
      wo.status = body.status || wo.status;
      if (wo.status === 'COMPLETED') {
        if (!wo.completed_at) wo.completed_at = nowISO();
        const addDaysISO = (days: number) => {
          const d = new Date();
          d.setDate(d.getDate() + days);
          return d.toISOString().slice(0, 10);
        };
        if (body.warranty_days !== undefined) {
          const wd = Number(body.warranty_days) || 0;
          (wo as any).warranty_days = wd > 0 ? wd : null;
          (wo as any).warranty_expires_at = wd > 0 ? addDaysISO(wd) : null;
        }
        if (body.next_revision_days !== undefined) {
          const rd = Number(body.next_revision_days) || 0;
          (wo as any).next_revision_days = rd > 0 ? rd : null;
          (wo as any).next_revision_date = rd > 0 ? addDaysISO(rd) : null;
        }
        if (body.next_revision_note !== undefined) {
          (wo as any).next_revision_note = body.next_revision_note || null;
        }
      }
      this.saveState();
      return { status: 200, body: decorateWorkOrder(wo, isOwner) };
    }

    const woItemsMatch = /^\/work-orders\/([^/]+)\/items$/.exec(sub);
    if (method === 'POST' && woItemsMatch) {
      const wo = this.state.workOrders.find((w) => w.unit_id === unitId && w.id === woItemsMatch[1]);
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'Ordem de serviço não encontrada.');
      const prod = body.product_id
        ? this.state.products.find((p) => p.id === body.product_id)
        : null;
      const qty = Math.max(1, Number(body.quantity || 1));
      const unitPrice = toDec(body.unit_price ?? prod?.sale_price ?? 0);
      const item = {
        id: this.nextId('woi00000'),
        work_order_id: wo.id,
        item_type: body.item_type || 'SERVICE',
        product_id: body.product_id || null,
        service_code: body.service_code || null,
        name: String(body.name || prod?.name || 'Item'),
        quantity: qty,
        unit_price: unitPrice,
        cost_price: prod ? toDec(prod.cost_price) : null,
        total_price: toDec(Number(unitPrice) * qty),
        created_at: nowISO(),
      };
      if (prod && item.item_type === 'PRODUCT') {
        prod.stock_quantity = Math.max(0, prod.stock_quantity - qty);
      }
      wo.items.push(item);
      recalculateWorkOrderTotals(wo);
      this.saveState();
      return { status: 201, body: decorateWorkOrder(wo, isOwner) };
    }

    const woItemDelMatch = /^\/work-orders\/([^/]+)\/items\/([^/]+)$/.exec(sub);
    if (method === 'DELETE' && woItemDelMatch) {
      const wo = this.state.workOrders.find((w) => w.unit_id === unitId && w.id === woItemDelMatch[1]);
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'OS não encontrada.');
      wo.items = wo.items.filter((i: any) => i.id !== woItemDelMatch[2]);
      recalculateWorkOrderTotals(wo);
      this.saveState();
      return { status: 200, body: decorateWorkOrder(wo, isOwner) };
    }

    const woCheckMatch = /^\/work-orders\/([^/]+)\/checklist$/.exec(sub);
    if (method === 'POST' && woCheckMatch) {
      const wo = this.state.workOrders.find((w) => w.unit_id === unitId && w.id === woCheckMatch[1]);
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'OS não encontrada.');
      wo.checklist = {
        id: wo.checklist?.id || this.nextId('chk00000'),
        work_order_id: wo.id,
        fuel_level: body.fuel_level || null,
        odometer: body.odometer !== undefined ? Number(body.odometer) : null,
        notes: body.notes || null,
        damage_photos: Array.isArray(body.damage_photos)
          ? body.damage_photos
          : wo.checklist?.damage_photos || [],
        created_at: nowISO(),
      };
      this.saveState();
      return { status: 200, body: wo.checklist };
    }

    // ---------------- QUOTES ----------------
    if (sub === '/quotes') {
      if (method === 'GET') {
        const search = (q.search || '').trim().toLowerCase();
        let items = this.state.quotes.filter((qt) => qt.unit_id === unitId);
        if (q.status) items = items.filter((qt) => qt.status === q.status);
        if (search) {
          items = items.filter(
            (qt) =>
              qt.client_name.toLowerCase().includes(search) ||
              qt.vehicle_plate.toLowerCase().includes(search) ||
              qt.description.toLowerCase().includes(search)
          );
        }
        return { status: 200, body: { items, total: items.length, page: 1, page_size: 50 } };
      }
      if (method === 'POST') {
        const client = this.state.clients.find((c) => c.id === body.client_id);
        const vehicle = this.state.vehicles.find((v) => v.id === body.vehicle_id);
        const unitQuotes = this.state.quotes.filter((qt) => qt.unit_id === unitId);
        const nextNum = unitQuotes.reduce((max, o) => Math.max(max, o.number), 0) + 1;
        const rawItems = Array.isArray(body.items) ? body.items : [];
        let subS = 0;
        let subP = 0;
        const quoteId = this.nextId('88888888');
        const items = rawItems.map((it: any) => {
          const tot = Number(it.unit_price) * Number(it.quantity || 1);
          if (it.item_type === 'SERVICE') subS += tot;
          else subP += tot;
          return {
            id: this.nextId('qi000000'),
            quote_id: quoteId,
            item_type: it.item_type || 'SERVICE',
            product_id: it.product_id || null,
            name: it.name,
            quantity: Number(it.quantity || 1),
            unit_price: toDec(it.unit_price),
            total_price: toDec(tot),
          };
        });
        const discount = Number(body.discount || 0);
        const created = {
          id: quoteId,
          unit_id: unitId,
          number: nextNum,
          client_id: body.client_id,
          client_name: client?.full_name || 'Cliente',
          client_phone: client?.phone || null,
          vehicle_id: body.vehicle_id,
          vehicle_plate: vehicle?.license_plate || 'SEMPLACA',
          vehicle_model: vehicle ? `${vehicle.brand} ${vehicle.model}` : null,
          status: 'OPEN',
          description: String(body.description || 'Orçamento'),
          subtotal_services: toDec(subS),
          subtotal_products: toDec(subP),
          discount: toDec(discount),
          total_amount: toDec(Math.max(0, subS + subP - discount)),
          valid_until: body.valid_until || todayOffsetISO(7),
          converted_work_order_id: null,
          created_at: nowISO(),
          items,
        };
        this.state.quotes.unshift(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    const quoteMatch = /^\/quotes\/([^/]+)$/.exec(sub);
    if (quoteMatch) {
      const qt = this.state.quotes.find((item) => item.unit_id === unitId && item.id === quoteMatch[1]);
      if (!qt) return this.err(404, 'QUOTE_NOT_FOUND', 'Orçamento não encontrado.');
      if (method === 'GET') return { status: 200, body: qt };
      if (method === 'PATCH') {
        Object.assign(qt, body);
        this.saveState();
        return { status: 200, body: qt };
      }
    }

    const quoteConvertMatch = /^\/quotes\/([^/]+)\/convert-to-work-order$/.exec(sub);
    if (method === 'POST' && quoteConvertMatch) {
      const qt = this.state.quotes.find(
        (item) => item.unit_id === unitId && item.id === quoteConvertMatch[1]
      );
      if (!qt) return this.err(404, 'QUOTE_NOT_FOUND', 'Orçamento não encontrado.');
      const unitOrders = this.state.workOrders.filter((w) => w.unit_id === unitId);
      const nextNum = unitOrders.reduce((max, o) => Math.max(max, o.number), 0) + 1;
      const woId = this.nextId('77777777');
      const wo: any = {
        id: woId,
        unit_id: unitId,
        number: nextNum,
        client_id: qt.client_id,
        client_name: qt.client_name,
        client_phone: qt.client_phone,
        vehicle_id: qt.vehicle_id,
        vehicle_plate: qt.vehicle_plate,
        vehicle_model: qt.vehicle_model,
        status: 'OPEN',
        description: qt.description,
        internal_notes: `Gerada a partir do Orçamento #${String(qt.number).padStart(4, '0')}`,
        subtotal_services: qt.subtotal_services,
        subtotal_products: qt.subtotal_products,
        discount: qt.discount,
        total_amount: qt.total_amount,
        total_cost: '0.00',
        total_profit: qt.total_amount,
        margin_percent: '100.00',
        opened_at: nowISO(),
        completed_at: null,
        created_by: user.id,
        assigned_to: null,
        created_at: nowISO(),
        items: qt.items.map((it: any) => ({
          ...it,
          id: this.nextId('woi00000'),
          work_order_id: woId,
          created_at: nowISO(),
        })),
        checklist: null,
      };
      recalculateWorkOrderTotals(wo);
      qt.status = 'CONVERTED';
      qt.converted_work_order_id = woId;
      this.state.workOrders.unshift(wo);
      this.saveState();
      return { status: 201, body: decorateWorkOrder(wo, isOwner) };
    }

    // ---------------- WHATSAPP ----------------
    if (method === 'POST' && sub === '/whatsapp/messages') {
      const ref =
        body.reference_type === 'QUOTE'
          ? this.state.quotes.find((qt) => qt.id === body.reference_id)
          : this.state.workOrders.find((w) => w.id === body.reference_id);
      const phone = (ref?.client_phone || '11999990000').replace(/\D/g, '');
      const fullPhone = phone.startsWith('55') ? phone : `55${phone}`;
      const content = `Olá, ${ref?.client_name || 'Cliente'}! Aqui é da ${unitName}.\nVeículo ${ref?.vehicle_plate || ''} — Total: R$ ${ref?.total_amount || '0.00'}.\nFicamos à disposição!`;
      return {
        status: 201,
        body: {
          id: this.nextId('wa000000'),
          unit_id: unitId,
          client_id: ref?.client_id || CLIENT_1_ID,
          phone: fullPhone,
          message_type: body.message_type || 'WORK_ORDER_READY',
          reference_type: body.reference_type || 'WORK_ORDER',
          reference_id: body.reference_id,
          content,
          whatsapp_url: `https://wa.me/${fullPhone}?text=${encodeURIComponent(content)}`,
          created_at: nowISO(),
        },
      };
    }

    // ---------------- CASH REGISTER ----------------
    if (sub === '/cash-registers/current' && method === 'GET') {
      let openReg = this.state.cashRegisters.find(
        (r) => r.unit_id === unitId && r.status === 'OPEN'
      );
      if (!openReg) {
        openReg = {
          id: this.nextId('99999999'),
          unit_id: unitId,
          status: 'OPEN',
          opened_at: nowISO(),
          closed_at: null,
          opening_balance: 0,
          initial_balance: 0,
          current_balance: 0,
          total_inflows: 0,
          total_outflows: 0,
          opened_by: user.id,
          closed_by: null,
          notes: 'Caixa contínuo (sempre aberto)',
          movements: [],
        };
        this.state.cashRegisters.unshift(openReg);
        this.saveState();
      }
      return { status: 200, body: openReg };
    }

    if (sub === '/cash-registers/open' && method === 'POST') {
      const existing = this.state.cashRegisters.find(
        (r) => r.unit_id === unitId && r.status === 'OPEN'
      );
      if (existing) return this.err(409, 'REGISTER_ALREADY_OPEN', 'Já existe um caixa aberto.');
      const initial = Number(body.initial_balance || 0);
      const created = {
        id: this.nextId('99999999'),
        unit_id: unitId,
        user_id: user.id,
        opened_at: nowISO(),
        closed_at: null,
        initial_balance: initial,
        current_balance: initial,
        total_inflows: 0,
        total_outflows: 0,
        status: 'OPEN',
        notes: body.notes || null,
        movements: [],
      };
      this.state.cashRegisters.unshift(created);
      this.saveState();
      return { status: 201, body: created };
    }

    if (sub === '/cash-registers/movements' && method === 'POST') {
      const openReg = this.state.cashRegisters.find(
        (r) => r.unit_id === unitId && r.status === 'OPEN'
      );
      if (!openReg) return this.err(400, 'NO_OPEN_REGISTER', 'Abra o caixa antes de lançar movimentações.');
      const amount = Number(body.amount || 0);
      const mov = {
        id: this.nextId('cm000000'),
        cash_register_id: openReg.id,
        type: body.type === 'OUTFLOW' ? 'OUTFLOW' : 'INFLOW',
        amount,
        payment_method: body.payment_method || 'CASH',
        category: body.category || 'OTHER',
        description: body.description || null,
        reference_type: null,
        reference_id: null,
        user_id: user.id,
        created_at: nowISO(),
      };
      openReg.movements.unshift(mov);
      if (mov.type === 'INFLOW') {
        openReg.total_inflows += amount;
        openReg.current_balance += amount;
      } else {
        openReg.total_outflows += amount;
        openReg.current_balance -= amount;
      }
      this.saveState();
      return { status: 201, body: mov };
    }

    if (sub === '/cash-registers/close' && method === 'POST') {
      const openReg = this.state.cashRegisters.find(
        (r) => r.unit_id === unitId && r.status === 'OPEN'
      );
      if (!openReg) return this.err(400, 'NO_OPEN_REGISTER', 'Nenhum caixa aberto para fechar.');
      const counted = Number(body.counted_cash || 0);
      const expected = openReg.current_balance;
      const diff = Number((counted - expected).toFixed(2));
      openReg.status = 'CLOSED';
      openReg.closed_at = nowISO();
      this.saveState();
      return {
        status: 200,
        body: {
          cash_register: openReg,
          expected_balance: expected,
          counted_cash: counted,
          difference: diff,
          status: diff === 0 ? 'EXACT' : diff < 0 ? 'SHORTAGE' : 'SURPLUS',
        },
      };
    }

    if (sub === '/cash-registers/history' && method === 'GET') {
      const items = this.state.cashRegisters.filter((r) => r.unit_id === unitId);
      return { status: 200, body: { items, total: items.length, page: 1, page_size: 20 } };
    }

    // ---------------- RECEIVABLES ----------------
    if (sub === '/receivables') {
      if (method === 'GET') {
        const search = (q.search || '').trim().toLowerCase();
        let items = this.state.receivables.filter((r) => r.unit_id === unitId);
        if (q.client_id) items = items.filter((r) => r.client_id === q.client_id);
        if (q.status) items = items.filter((r) => r.status === q.status);
        if (search) {
          items = items.filter(
            (r) =>
              r.client_name.toLowerCase().includes(search) ||
              (r.description || '').toLowerCase().includes(search)
          );
        }
        const total_debt = items.reduce((acc, r) => acc + (r.current_balance || 0), 0);
        return {
          status: 200,
          body: { items, total: items.length, page: 1, page_size: 50, total_debt },
        };
      }
      if (method === 'POST') {
        const client = body.client_id
          ? this.state.clients.find((c) => c.id === body.client_id)
          : null;
        const amount = Number(body.amount || 0);
        const created = {
          id: this.nextId('aaaaaaaa'),
          unit_id: unitId,
          client_id: client ? client.id : null,
          client_name: client?.full_name || (body.customer_name || '').trim() || 'Cliente Avulso',
          client_phone: client?.phone || (body.customer_phone || '').trim() || null,
          original_amount: amount,
          current_balance: amount,
          status: 'PENDING',
          due_date: body.due_date || todayOffsetISO(15),
          description: body.description || 'Serviço a prazo',
          work_order_id: body.work_order_id || null,
          created_at: nowISO(),
          payments: [],
        };
        this.state.receivables.unshift(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    const recMatch = /^\/receivables\/([^/]+)$/.exec(sub);
    if (method === 'GET' && recMatch) {
      const rec = this.state.receivables.find((r) => r.unit_id === unitId && r.id === recMatch[1]);
      if (!rec) return this.err(404, 'RECEIVABLE_NOT_FOUND', 'Título não encontrado.');
      return { status: 200, body: rec };
    }

    const recPayMatch = /^\/receivables\/([^/]+)\/payments$/.exec(sub);
    if (method === 'POST' && recPayMatch) {
      const rec = this.state.receivables.find(
        (r) => r.unit_id === unitId && r.id === recPayMatch[1]
      );
      if (!rec) return this.err(404, 'RECEIVABLE_NOT_FOUND', 'Título não encontrado.');
      const amount = Math.min(rec.current_balance, Number(body.amount || 0));
      const payment = {
        id: this.nextId('rp000000'),
        receivable_id: rec.id,
        amount,
        payment_method: body.payment_method || 'PIX',
        notes: body.notes || null,
        user_id: user.id,
        created_at: nowISO(),
      };
      rec.payments.unshift(payment);
      rec.current_balance = Number(Math.max(0, rec.current_balance - amount).toFixed(2));
      rec.status = rec.current_balance <= 0 ? 'PAID' : 'PARTIALLY_PAID';
      const openReg = this.state.cashRegisters.find(
        (r) => r.unit_id === unitId && r.status === 'OPEN'
      );
      if (openReg) {
        openReg.movements.unshift({
          id: this.nextId('cm000000'),
          cash_register_id: openReg.id,
          type: 'INFLOW',
          amount,
          payment_method: payment.payment_method,
          category: 'RECEIVABLE_PAYMENT',
          description: `Recebimento fiado — ${rec.client_name}`,
          reference_type: 'RECEIVABLE_PAYMENT',
          reference_id: payment.id,
          user_id: user.id,
          created_at: nowISO(),
        });
        openReg.total_inflows += amount;
        openReg.current_balance += amount;
      }
      this.saveState();
      return { status: 201, body: payment };
    }

    // ---------------- RECEIPTS ----------------
    const woReceiptMatch = /^\/receipts\/work-order\/([^/]+)$/.exec(sub);
    if (method === 'GET' && woReceiptMatch) {
      const wo = this.state.workOrders.find(
        (w) => w.unit_id === unitId && w.id === woReceiptMatch[1]
      );
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'OS não encontrada.');
      return {
        status: 200,
        body: {
          work_order_id: wo.id,
          order_number: String(wo.number).padStart(4, '0'),
          unit_name: unitName,
          unit_cnpj: '12.345.678/0001-90',
          unit_phone: unit?.phone || '(11) 99999-0001',
          client_name: wo.client_name,
          client_phone: wo.client_phone,
          vehicle_plate: wo.vehicle_plate,
          vehicle_model: wo.vehicle_model,
          items: (wo.items || []).map((i: any) => ({
            name: i.name,
            quantity: i.quantity,
            unit_price: Number(i.unit_price),
            total_price: Number(i.total_price),
          })),
          total_amount: Number(wo.total_amount),
          payment_method: 'PIX',
          completed_at: wo.completed_at || nowISO(),
          receipt_url: null,
        },
      };
    }

    const payReceiptMatch = /^\/receipts\/receivable-payment\/([^/]+)$/.exec(sub);
    if (method === 'GET' && payReceiptMatch) {
      for (const rec of this.state.receivables) {
        const pay = (rec.payments || []).find((p: any) => p.id === payReceiptMatch[1]);
        if (pay) {
          return {
            status: 200,
            body: {
              payment_id: pay.id,
              receivable_id: rec.id,
              unit_name: unitName,
              client_name: rec.client_name,
              amount_paid: pay.amount,
              remaining_balance: rec.current_balance,
              payment_method: pay.payment_method,
              paid_at: pay.created_at,
            },
          };
        }
      }
      return this.err(404, 'RECEIPT_NOT_FOUND', 'Recibo não encontrado.');
    }

    // ---------------- REPORTS ----------------
    if (sub === '/reports/cash-summary' && method === 'GET') {
      const regs = this.state.cashRegisters.filter((r) => r.unit_id === unitId);
      const movs = regs.flatMap((r) => r.movements || []);
      const total_inflows = movs
        .filter((m) => m.type === 'INFLOW')
        .reduce((a, m) => a + Number(m.amount), 0);
      const total_outflows = movs
        .filter((m) => m.type === 'OUTFLOW')
        .reduce((a, m) => a + Number(m.amount), 0);
      const by_payment_method: Record<string, number> = {};
      const by_category: Record<string, number> = {};
      for (const m of movs) {
        const signed = m.type === 'INFLOW' ? Number(m.amount) : -Number(m.amount);
        by_payment_method[m.payment_method] = (by_payment_method[m.payment_method] || 0) + signed;
        by_category[m.category] = (by_category[m.category] || 0) + Math.abs(signed);
      }
      return {
        status: 200,
        body: {
          start_date: q.start_date || todayOffsetISO(-30),
          end_date: q.end_date || todayOffsetISO(0),
          total_inflows,
          total_outflows,
          net_balance: total_inflows - total_outflows,
          by_payment_method,
          by_category,
        },
      };
    }

    if (sub === '/reports/dre' && method === 'GET') {
      const isBorr = unitId === UNIT_BORRACHARIA_ID;
      const start = q.start_date || '';
      const end = q.end_date || '';
      // Ajusta escala realista conforme período selecionado (Hoje vs 7 Dias vs Mês)
      let factor = 1;
      if (start && end) {
        const diffDays = Math.max(
          0,
          Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000)
        );
        if (diffDays <= 1) factor = 0.16;
        else if (diffDays <= 8) factor = 0.45;
      }
      const baseRevenue = isBorr ? 14850 : 9420;
      const basePartsCost = isBorr ? 6120 : 3840;
      const baseExpenses = isBorr ? 1680 : 1120;

      const gross_revenue = Math.round(baseRevenue * factor);
      const parts_cost = Math.round(basePartsCost * factor);
      const gross_margin = gross_revenue - parts_cost;
      const gross_margin_percent = gross_revenue > 0 ? (gross_margin / gross_revenue) * 100 : 0;
      const operating_expenses = Math.round(baseExpenses * factor);
      const net_profit = gross_margin - operating_expenses;
      const net_margin_percent = gross_revenue > 0 ? (net_profit / gross_revenue) * 100 : 0;

      const servicesMap = new Map<string, { count: number; total: number }>();
      const productsMap = new Map<string, { count: number; total: number }>();
      const completedWos = this.state.workOrders.filter(
        (w) => w.unit_id === unitId && w.status === 'COMPLETED'
      );
      for (const wo of completedWos) {
        for (const it of wo.items || []) {
          const map = it.item_type === 'PRODUCT' ? productsMap : servicesMap;
          const prev = map.get(it.name) || { count: 0, total: 0 };
          prev.count += Number(it.quantity || 1);
          prev.total += Number(it.total_price || 0);
          map.set(it.name, prev);
        }
      }
      const top_services = Array.from(servicesMap.entries())
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 5)
        .map(([name, v]) => ({ name, count: v.count, total: toDec(v.total) }));
      const top_products = Array.from(productsMap.entries())
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 5)
        .map(([name, v]) => ({ name, count: v.count, total: toDec(v.total) }));

      return {
        status: 200,
        body: {
          start_date: q.start_date || todayOffsetISO(-30),
          end_date: q.end_date || todayOffsetISO(0),
          gross_revenue,
          parts_cost,
          gross_margin,
          gross_margin_percent: Number(gross_margin_percent.toFixed(1)),
          operating_expenses,
          net_profit,
          net_margin_percent: Number(net_margin_percent.toFixed(1)),
          top_services,
          top_products,
        },
      };
    }

    if (sub === '/reports/receivables' && method === 'GET') {
      const today = todayOffsetISO(0);
      const openRecs = this.state.receivables.filter(
        (r) => r.unit_id === unitId && r.current_balance > 0 && r.status !== 'CANCELLED'
      );
      const overdue = openRecs.filter((r) => r.due_date < today);
      const byClient = new Map<string, any>();
      for (const r of openRecs) {
        const existing = byClient.get(r.client_id) || {
          client_id: r.client_id,
          client_name: r.client_name,
          total_debt: 0,
          overdue_debt: 0,
          oldest_due_date: r.due_date,
        };
        existing.total_debt += r.current_balance;
        if (r.due_date < today) existing.overdue_debt += r.current_balance;
        if (r.due_date < existing.oldest_due_date) existing.oldest_due_date = r.due_date;
        byClient.set(r.client_id, existing);
      }
      return {
        status: 200,
        body: {
          total_receivable: openRecs.reduce((a, r) => a + r.current_balance, 0),
          overdue_amount: overdue.reduce((a, r) => a + r.current_balance, 0),
          overdue_count: overdue.length,
          clients_summary: Array.from(byClient.values()),
        },
      };
    }

    // ---------------- SCHEDULING ----------------
    if (sub === '/schedules') {
      if (method === 'GET') {
        let items = this.state.schedules.filter((s) => s.unit_id === unitId);
        if (q.date) items = items.filter((s) => s.scheduled_date === q.date);
        if (q.start_date) items = items.filter((s) => s.scheduled_date >= q.start_date!);
        if (q.end_date) items = items.filter((s) => s.scheduled_date <= q.end_date!);
        if (q.status) items = items.filter((s) => s.status === q.status);
        return { status: 200, body: { items, total: items.length } };
      }
      if (method === 'POST') {
        const client = this.state.clients.find((c) => c.id === body.client_id);
        const vehicle = this.state.vehicles.find((v) => v.id === body.vehicle_id);
        const created = {
          id: this.nextId('sch00000'),
          unit_id: unitId,
          client_id: body.client_id,
          client_name: client?.full_name || 'Cliente',
          client_phone: client?.phone || null,
          vehicle_id: body.vehicle_id || null,
          vehicle_plate: vehicle?.license_plate || null,
          vehicle_model: vehicle ? `${vehicle.brand} ${vehicle.model}` : null,
          scheduled_date: body.scheduled_date || todayOffsetISO(0),
          scheduled_time: body.scheduled_time || '09:00',
          estimated_duration_minutes: Number(body.estimated_duration_minutes || 30),
          service_description: String(body.service_description || 'Serviço agendado'),
          notes: body.notes || null,
          pickup_mode:
            body.pickup_mode === 'WORKSHOP_PICKUP' ? 'WORKSHOP_PICKUP' : 'CLIENT_BRINGS',
          pickup_address:
            body.pickup_mode === 'WORKSHOP_PICKUP' && body.pickup_address
              ? String(body.pickup_address).trim()
              : null,
          status: 'SCHEDULED',
          work_order_id: null,
          work_order_number: null,
          created_by: user.id,
          created_at: nowISO(),
        };
        this.state.schedules.unshift(created);
        this.saveState();
        return { status: 201, body: created };
      }
    }

    const schMatch = /^\/schedules\/([^/]+)$/.exec(sub);
    if (schMatch) {
      const sch = this.state.schedules.find((s) => s.unit_id === unitId && s.id === schMatch[1]);
      if (!sch) return this.err(404, 'SCHEDULE_NOT_FOUND', 'Agendamento não encontrado.');
      if (method === 'GET') return { status: 200, body: sch };
      if (method === 'PATCH') {
        Object.assign(sch, body);
        this.saveState();
        return { status: 200, body: sch };
      }
    }

    const schConvertMatch = /^\/schedules\/([^/]+)\/convert-to-work-order$/.exec(sub);
    if (method === 'POST' && schConvertMatch) {
      const sch = this.state.schedules.find(
        (s) => s.unit_id === unitId && s.id === schConvertMatch[1]
      );
      if (!sch) return this.err(404, 'SCHEDULE_NOT_FOUND', 'Agendamento não encontrado.');
      const unitOrders = this.state.workOrders.filter((w) => w.unit_id === unitId);
      const nextNum = unitOrders.reduce((max, o) => Math.max(max, o.number), 0) + 1;
      const woId = this.nextId('77777777');
      const wo = {
        id: woId,
        unit_id: unitId,
        number: nextNum,
        client_id: sch.client_id,
        client_name: sch.client_name,
        client_phone: sch.client_phone,
        vehicle_id: sch.vehicle_id || VEH_1_ID,
        vehicle_plate: sch.vehicle_plate || 'SEMPLACA',
        vehicle_model: sch.vehicle_model,
        status: 'OPEN',
        description: sch.service_description,
        internal_notes: sch.notes,
        subtotal_services: '0.00',
        subtotal_products: '0.00',
        discount: '0.00',
        total_amount: '0.00',
        total_cost: '0.00',
        total_profit: '0.00',
        margin_percent: '0.00',
        opened_at: nowISO(),
        completed_at: null,
        created_by: user.id,
        assigned_to: null,
        created_at: nowISO(),
        items: [],
        checklist: null,
      };
      this.state.workOrders.unshift(wo);
      sch.status = 'IN_ATTENDANCE';
      sch.work_order_id = woId;
      sch.work_order_number = nextNum;
      this.saveState();
      return {
        status: 201,
        body: {
          schedule_id: sch.id,
          work_order_id: woId,
          work_order_number: nextNum,
          message: `Ordem de serviço #${String(nextNum).padStart(4, '0')} aberta a partir do agendamento.`,
        },
      };
    }

    const schWaMatch = /^\/schedules\/([^/]+)\/whatsapp-message$/.exec(sub);
    if (method === 'GET' && schWaMatch) {
      const sch = this.state.schedules.find((s) => s.unit_id === unitId && s.id === schWaMatch[1]);
      if (!sch) return this.err(404, 'SCHEDULE_NOT_FOUND', 'Agendamento não encontrado.');
      const phone = (sch.client_phone || '11999990000').replace(/\D/g, '');
      const fullPhone = phone.startsWith('55') ? phone : `55${phone}`;
      const content = `Olá, ${sch.client_name}! Confirmando seu horário na ${unitName}: ${sch.scheduled_date} às ${sch.scheduled_time} (${sch.service_description}).`;
      return {
        status: 200,
        body: {
          schedule_id: sch.id,
          phone: fullPhone,
          content,
          whatsapp_url: `https://wa.me/${fullPhone}?text=${encodeURIComponent(content)}`,
        },
      };
    }

    // ---------------- FISCAL ----------------
    if (sub === '/fiscal/config') {
      if (!this.state.fiscalConfigs[unitId]) {
        this.state.fiscalConfigs[unitId] = createDefaultFiscalConfig(unitId, unitName);
      }
      const cfg = this.state.fiscalConfigs[unitId];
      if (method === 'GET') return { status: 200, body: cfg };
      if (method === 'PUT') {
        Object.assign(cfg, body, { updated_at: nowISO(), is_complete: true, missing_fields: [] });
        this.saveState();
        return { status: 200, body: cfg };
      }
    }

    if (method === 'POST' && sub === '/fiscal/config/certificate') {
      const cfg = this.state.fiscalConfigs[unitId] || createDefaultFiscalConfig(unitId, unitName);
      cfg.has_certificate = true;
      cfg.has_certificate_password = true;
      cfg.certificate_filename = 'certificado-upload-a1.pfx';
      cfg.certificate_uploaded_at = nowISO();
      this.state.fiscalConfigs[unitId] = cfg;
      this.saveState();
      return { status: 200, body: cfg };
    }

    if (method === 'POST' && sub === '/fiscal/config/environment') {
      const cfg = this.state.fiscalConfigs[unitId] || createDefaultFiscalConfig(unitId, unitName);
      cfg.environment = body.environment || 'HOMOLOGATION';
      if (cfg.environment === 'PRODUCTION') {
        cfg.production_confirmed_at = nowISO();
        cfg.production_confirmed_by = user.id;
      }
      this.state.fiscalConfigs[unitId] = cfg;
      this.saveState();
      return { status: 200, body: cfg };
    }

    if (method === 'GET' && sub === '/fiscal/documents') {
      let items = this.state.fiscalDocuments.filter((d) => d.unit_id === unitId);
      if (q.status) items = items.filter((d) => d.status === q.status);
      if (q.doc_type) items = items.filter((d) => d.doc_type === q.doc_type);
      if (q.work_order_id) items = items.filter((d) => d.work_order_id === q.work_order_id);
      return { status: 200, body: { items, total: items.length, page: 1, page_size: 50 } };
    }

    const fiscalEmitMatch = /^\/fiscal\/work-orders\/([^/]+)\/emit$/.exec(sub);
    if (method === 'POST' && fiscalEmitMatch) {
      const wo = this.state.workOrders.find(
        (w) => w.unit_id === unitId && w.id === fiscalEmitMatch[1]
      );
      if (!wo) return this.err(404, 'WO_NOT_FOUND', 'OS não encontrada.');
      const docType = body.doc_type || 'NFSE';
      const num = this.state.fiscalDocuments.length + 1;
      const doc = {
        id: this.nextId('nf000000'),
        unit_id: unitId,
        work_order_id: wo.id,
        work_order_number: wo.number,
        vehicle_plate: wo.vehicle_plate,
        client_name: wo.client_name,
        doc_type: docType,
        environment: this.state.fiscalConfigs[unitId]?.environment || 'HOMOLOGATION',
        status: 'AUTHORIZED',
        series: '1',
        number: num,
        provider_name: 'fake',
        external_id: `ext-${num}`,
        access_key: `3526121234567800019055001000000${String(num).padStart(3, '0')}1000000001`,
        protocol_number: `13526000000${num}`,
        total_services: wo.subtotal_services,
        total_products: wo.subtotal_products,
        discount_amount: wo.discount,
        total_amount: wo.total_amount,
        has_xml: true,
        has_pdf: true,
        last_error_code: null,
        last_error_message: null,
        cancellation_reason: null,
        issued_at: nowISO(),
        authorized_at: nowISO(),
        canceled_at: null,
        created_by: user.id,
        canceled_by: null,
        created_at: nowISO(),
        updated_at: nowISO(),
        items_snapshot: wo.items || [],
        recipient_snapshot: { full_name: wo.client_name },
        attempts: [
          {
            id: this.nextId('att00000'),
            attempt_number: 1,
            operation: 'EMIT',
            provider_name: 'fake',
            status: 'SUCCESS',
            http_status: 200,
            provider_code: '100',
            provider_message: 'Autorizado em ambiente de homologação (Mock)',
            actor_user_id: user.id,
            created_at: nowISO(),
          },
        ],
      };
      this.state.fiscalDocuments.unshift(doc);
      this.saveState();
      return { status: 201, body: doc };
    }

    const fiscalDocMatch = /^\/fiscal\/documents\/([^/]+)$/.exec(sub);
    if (method === 'GET' && fiscalDocMatch) {
      const doc = this.state.fiscalDocuments.find(
        (d) => d.unit_id === unitId && d.id === fiscalDocMatch[1]
      );
      if (!doc) return this.err(404, 'DOC_NOT_FOUND', 'Nota fiscal não encontrada.');
      return { status: 200, body: doc };
    }

    const fiscalCancelMatch = /^\/fiscal\/documents\/([^/]+)\/cancel$/.exec(sub);
    if (method === 'POST' && fiscalCancelMatch) {
      const doc = this.state.fiscalDocuments.find(
        (d) => d.unit_id === unitId && d.id === fiscalCancelMatch[1]
      );
      if (!doc) return this.err(404, 'DOC_NOT_FOUND', 'Nota fiscal não encontrada.');
      doc.status = 'CANCELED';
      doc.cancellation_reason = body.reason || 'Cancelamento operacional';
      doc.canceled_at = nowISO();
      doc.canceled_by = user.id;
      this.saveState();
      return { status: 200, body: doc };
    }

    const fiscalFileMatch = /^\/fiscal\/documents\/([^/]+)\/(xml|pdf)$/.exec(sub);
    if (method === 'GET' && fiscalFileMatch) {
      const [, docId, kind] = fiscalFileMatch;
      const content =
        kind === 'xml'
          ? `<?xml version="1.0" encoding="UTF-8"?><NFeMock id="${docId}" status="AUTHORIZED" />`
          : `%PDF-1.4\n% Mock DANFE ${docId}\n%%EOF`;
      return {
        status: 200,
        body: content,
        contentType: kind === 'xml' ? 'application/xml' : 'application/pdf',
        headers: {
          'Content-Disposition': `attachment; filename="nota-fiscal-${docId}.${kind}"`,
        },
      };
    }

    // ---------------- AI ASSISTANT ----------------
    if (method === 'POST' && sub === '/ai/interpret') {
      const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
      const hasAudio = Boolean(body?.audio_received);
      const hasImage = Boolean(body?.image_received);
      const unitSlug = unit?.slug || 'borracharia';

      let screenContext: Record<string, any> | null = null;
      if (typeof body?.screen_context_json === 'string' && body.screen_context_json.trim()) {
        try {
          const parsedCtx = JSON.parse(body.screen_context_json);
          if (parsedCtx && typeof parsedCtx === 'object') {
            screenContext = parsedCtx as Record<string, any>;
          }
        } catch {
          screenContext = null;
        }
      } else if (body?.screen_context && typeof body.screen_context === 'object') {
        screenContext = body.screen_context as Record<string, any>;
      }

      if (!rawText && !hasAudio && !hasImage) {
        return this.err(
          400,
          'AI_EMPTY_INPUT',
          'Envie uma mensagem de texto, grave um áudio ou anexe uma foto para o assistente interpretar.'
        );
      }

      const screenId = typeof screenContext?.screen_id === 'string' ? screenContext.screen_id : null;
      const simulatedImageText =
        screenId === 'product_new'
          ? 'Pneu Pirelli 195/55 R15 Cinturato P1 novo custo R$ 260,00 venda R$ 390,00 estoque 4'
          : unitSlug === 'mecanica_motos'
          ? 'Moto Honda CG 160 placa MOT2E45 pneu 90/90-18 revisão e troca de óleo'
          : 'Placa ABC1D23 pneu 195/55 R15 alinhamento e balanceamento';

      const effectiveText =
        rawText ||
        (hasImage
          ? simulatedImageText
          : unitSlug === 'mecanica_motos'
          ? 'Agendar troca de óleo amanhã às 10h para moto CG 160'
          : 'Agendar alinhamento amanhã às 10h');

      if (screenContext?.screen_type === 'form') {
        const { form_fill, assistant_message } = extractFormFillFromCommand(
          effectiveText,
          screenContext,
          unitSlug,
          hasImage,
          this.state.clients,
          this.state.vehicles
        );
        return {
          status: 200,
          body: {
            transcript: effectiveText,
            assistant_message,
            actions: [],
            needs_clarification: Object.keys(form_fill).length === 0,
            provider: 'local_nlp',
            form_fill,
            screen_id: screenId,
          },
        };
      }

      const parsed = parsePortugueseAiCommand(
        effectiveText,
        unitSlug,
        unitId,
        unitName,
        this.state.clients,
        this.state.vehicles
      );

      return {
        status: 200,
        body: {
          transcript: effectiveText,
          assistant_message: parsed.assistant_message,
          actions: parsed.actions,
          needs_clarification: parsed.needs_clarification,
          provider: 'local_nlp',
          form_fill: null,
          screen_id: screenId,
        },
      };
    }

    if (method === 'POST' && sub === '/ai/purchase-forecast') {
      const unitProducts = this.state.products.filter(
        (p) => p.unit_id === unitId && p.is_active
      );
      const isMoto = unit?.slug === 'mecanica_motos';
      const items = unitProducts
        .filter((p) => (!isMoto || !p.is_tire) && p.stock_quantity <= p.min_stock_quantity + 2)
        .map((p) => {
          const suggested_qty = Math.max(2, p.min_stock_quantity * 2 - p.stock_quantity);
          const unitCost = Number(p.cost_price || 0);
          const urgency =
            p.stock_quantity === 0
              ? 'HIGH'
              : p.stock_quantity <= p.min_stock_quantity
              ? 'MEDIUM'
              : 'LOW';
          return {
            product_id: p.id,
            product_name: p.name,
            category: p.category,
            current_stock: p.stock_quantity,
            min_stock: p.min_stock_quantity,
            suggested_qty,
            estimated_unit_cost: Number(unitCost.toFixed(2)),
            estimated_total_cost: Number((unitCost * suggested_qty).toFixed(2)),
            urgency,
            reason:
              p.stock_quantity === 0
                ? 'Estoque zerado — reposição urgente.'
                : `Estoque atual (${p.stock_quantity}) próximo/abaixo do mínimo (${p.min_stock_quantity}).`,
          };
        });
      const total_estimated_cost = Number(
        items.reduce((acc, it) => acc + it.estimated_total_cost, 0).toFixed(2)
      );
      return {
        status: 200,
        body: {
          summary:
            items.length > 0
              ? `Estimados ${items.length} item(ns) para a próxima compra da unidade ${unit?.name || 'Oficina'}.`
              : `Estoque equilibrado na unidade ${unit?.name || 'Oficina'} — nenhuma compra urgente.`,
          items,
          total_estimated_cost,
          provider: 'local_nlp',
          generated_at: nowISO(),
        },
      };
    }

    if (method === 'POST' && sub === '/ai/execute') {
      const actions = Array.isArray(body?.actions) ? body.actions : [];
      if (actions.length === 0) {
        return this.err(400, 'AI_NO_ACTIONS', 'Nenhuma ação selecionada para executar.');
      }

      const unitSlug = unit?.slug || 'borracharia';
      const created: any[] = [];
      let lastClient: any = null;
      let lastVehicle: any = null;

      const resolveClient = (data: Record<string, any>) => {
        if (lastClient) return lastClient;
        if (data.client_id) {
          const found = this.state.clients.find((c) => c.id === data.client_id);
          if (found) return found;
        }
        const candidateName = String(data.client_name || data.full_name || '').trim();
        if (candidateName) {
          const lower = candidateName.toLowerCase();
          const existing = this.state.clients.find(
            (c) =>
              c.full_name.toLowerCase().includes(lower) ||
              (c.nickname && c.nickname.toLowerCase().includes(lower))
          );
          if (existing) return existing;
          const newClient = {
            id: this.nextId('33333333'),
            full_name: candidateName,
            nickname: data.nickname || null,
            phone: String(data.phone || '(11) 99999-0000'),
            cpf_cnpj: data.cpf_cnpj || null,
            notes: 'Cadastrado via Assistente IA',
            credit_limit: '0.00',
            is_active: true,
            vehicles_count: 0,
            created_at: nowISO(),
          };
          this.state.clients.unshift(newClient);
          lastClient = newClient;
          return newClient;
        }
        return this.state.clients[0];
      };

      const resolveVehicle = (data: Record<string, any>, client: any) => {
        if (lastVehicle) return lastVehicle;
        if (data.vehicle_id) {
          const found = this.state.vehicles.find((v) => v.id === data.vehicle_id);
          if (found) return found;
        }
        const rawPlate = String(data.license_plate || data.vehicle_plate || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '');
        if (rawPlate) {
          const existing = this.state.vehicles.find((v) => v.license_plate === rawPlate);
          if (existing) return existing;
        }
        if (rawPlate || data.vehicle_model || data.model) {
          const plate = rawPlate || `IA${String(this.state.seq + 1).padStart(5, '0').slice(-5)}`;
          const modelStr = String(
            data.model || data.vehicle_model || (unitSlug === 'mecanica_motos' ? 'CG 160' : 'Veículo')
          );
          const newVeh = {
            id: this.nextId('44444444'),
            client_id: client?.id || CLIENT_1_ID,
            client_name: client?.full_name || 'Cliente',
            license_plate: plate,
            vehicle_type:
              data.vehicle_type || (unitSlug === 'mecanica_motos' ? 'MOTORCYCLE' : 'CAR'),
            brand: String(data.brand || (unitSlug === 'mecanica_motos' ? 'Honda' : 'Geral')),
            model: modelStr,
            year: data.year ? Number(data.year) : null,
            color: data.color || null,
            notes: 'Cadastrado via Assistente IA',
            is_active: true,
            created_at: nowISO(),
          };
          this.state.vehicles.unshift(newVeh);
          lastVehicle = newVeh;
          return newVeh;
        }
        const byClient = this.state.vehicles.find((v) => v.client_id === client?.id);
        return byClient || this.state.vehicles[0];
      };

      for (const action of actions) {
        const actionType = String(action?.action_type || action?.type || '');
        const data: Record<string, any> =
          action?.data && typeof action.data === 'object' ? action.data : {};

        if (actionType === 'CREATE_CLIENT') {
          const fullName = String(data.full_name || data.client_name || 'Cliente Novo IA').trim();
          const newClient = {
            id: this.nextId('33333333'),
            full_name: fullName,
            nickname: data.nickname || null,
            phone: String(data.phone || '(11) 99999-0000'),
            cpf_cnpj: data.cpf_cnpj || null,
            notes: data.notes || 'Cadastrado via Assistente IA',
            credit_limit: '0.00',
            is_active: true,
            vehicles_count: 0,
            created_at: nowISO(),
          };
          this.state.clients.unshift(newClient);
          lastClient = newClient;
          created.push({
            action_type: 'CREATE_CLIENT',
            id: newClient.id,
            title: `Cliente: ${newClient.full_name}`,
            subtitle: newClient.phone,
            route: `/clientes/${newClient.id}`,
          });
        } else if (actionType === 'CREATE_VEHICLE') {
          const client = resolveClient(data);
          const rawPlate = String(data.license_plate || '')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
          const plate = rawPlate || `MOT${String(this.state.seq + 1).slice(-4)}`;
          const existingPlate = this.state.vehicles.find((v) => v.license_plate === plate);
          if (existingPlate) {
            lastVehicle = existingPlate;
            created.push({
              action_type: 'CREATE_VEHICLE',
              id: existingPlate.id,
              title: `Veículo já cadastrado: ${existingPlate.license_plate}`,
              subtitle: `${existingPlate.brand} ${existingPlate.model}`.trim(),
              route: `/clientes/${existingPlate.client_id}`,
            });
          } else {
            const newVeh = {
              id: this.nextId('44444444'),
              client_id: client.id,
              client_name: client.full_name,
              license_plate: plate,
              vehicle_type:
                data.vehicle_type || (unitSlug === 'mecanica_motos' ? 'MOTORCYCLE' : 'CAR'),
              brand: String(data.brand || (unitSlug === 'mecanica_motos' ? 'Honda' : 'Geral')),
              model: String(data.model || (unitSlug === 'mecanica_motos' ? 'CG 160' : 'Veículo')),
              year: data.year ? Number(data.year) : null,
              color: data.color || null,
              notes: data.notes || 'Cadastrado via Assistente IA',
              is_active: true,
              created_at: nowISO(),
            };
            this.state.vehicles.unshift(newVeh);
            lastVehicle = newVeh;
            created.push({
              action_type: 'CREATE_VEHICLE',
              id: newVeh.id,
              title: `Veículo: ${newVeh.brand} ${newVeh.model} (${newVeh.license_plate})`,
              subtitle: `Cliente: ${client.full_name}`,
              route: `/clientes/${client.id}`,
            });
          }
        } else if (actionType === 'CREATE_SCHEDULE') {
          const client = resolveClient(data);
          const vehicle = resolveVehicle(data, client);
          const scheduledDate = String(data.scheduled_date || todayOffsetISO(1));
          const scheduledTime = String(data.scheduled_time || '10:00');
          const serviceDesc = String(data.service_description || 'Serviço agendado via IA');
          const newSch = {
            id: this.nextId('sch00000'),
            unit_id: unitId,
            client_id: client.id,
            client_name: client.full_name,
            client_phone: client.phone || null,
            vehicle_id: vehicle?.id || null,
            vehicle_plate: vehicle?.license_plate || null,
            vehicle_model: vehicle ? `${vehicle.brand} ${vehicle.model}`.trim() : null,
            scheduled_date: scheduledDate,
            scheduled_time: scheduledTime,
            estimated_duration_minutes: Number(data.estimated_duration_minutes || 45),
            service_description: serviceDesc,
            notes: data.notes || 'Agendado pelo Assistente IA',
            status: 'SCHEDULED',
            work_order_id: null,
            work_order_number: null,
            created_by: user.id,
            created_at: nowISO(),
          };
          this.state.schedules.unshift(newSch);
          created.push({
            action_type: 'CREATE_SCHEDULE',
            id: newSch.id,
            title: `Agendamento: ${scheduledDate} às ${scheduledTime}`,
            subtitle: `${serviceDesc} — ${client.full_name}`,
            route: '/agendamentos',
          });
        } else if (actionType === 'CREATE_WORK_ORDER') {
          const client = resolveClient(data);
          const vehicle = resolveVehicle(data, client);
          const unitOrders = this.state.workOrders.filter((w) => w.unit_id === unitId);
          const nextNum = unitOrders.reduce((max, o) => Math.max(max, o.number), 0) + 1;
          const description = String(data.description || 'Ordem de serviço via IA');
          const woId = this.nextId('77777777');
          const rawItems = Array.isArray(data.items) ? data.items : [];
          let subServices = 0;
          let subProducts = 0;
          const items = rawItems.map((it: any) => {
            const qty = Math.max(1, Number(it.quantity || 1));
            const price = Math.max(0, Number(it.unit_price || 0));
            const total = qty * price;
            if (it.item_type === 'PRODUCT') subProducts += total;
            else subServices += total;
            return {
              id: this.nextId('woi00000'),
              work_order_id: woId,
              item_type: it.item_type === 'PRODUCT' ? 'PRODUCT' : 'SERVICE',
              product_id: null,
              name: String(it.name || description),
              quantity: qty,
              unit_price: toDec(price),
              unit_cost: '0.00',
              total_price: toDec(total),
              total_cost: '0.00',
            };
          });
          const totalAmount = subServices + subProducts;
          const newWo = {
            id: woId,
            unit_id: unitId,
            number: nextNum,
            client_id: client.id,
            client_name: client.full_name,
            client_phone: client.phone || null,
            vehicle_id: vehicle.id,
            vehicle_plate: vehicle.license_plate,
            vehicle_model: `${vehicle.brand} ${vehicle.model}`.trim(),
            status: 'OPEN',
            description,
            internal_notes: data.internal_notes || 'Aberta via Assistente IA',
            subtotal_services: toDec(subServices),
            subtotal_products: toDec(subProducts),
            discount: '0.00',
            total_amount: toDec(totalAmount),
            total_cost: '0.00',
            total_profit: toDec(totalAmount),
            margin_percent: totalAmount > 0 ? '100.00' : '0.00',
            opened_at: nowISO(),
            completed_at: null,
            created_by: user.id,
            assigned_to: null,
            created_at: nowISO(),
            items,
            checklist: null,
          };
          this.state.workOrders.unshift(newWo);
          created.push({
            action_type: 'CREATE_WORK_ORDER',
            id: newWo.id,
            title: `OS #${String(newWo.number).padStart(4, '0')} — ${vehicle.license_plate}`,
            subtitle: description,
            route: `/ordens-servico/${newWo.id}`,
          });
        } else if (actionType === 'CREATE_QUOTE') {
          const client = resolveClient(data);
          const vehicle = resolveVehicle(data, client);
          const unitQuotes = this.state.quotes.filter((qt) => qt.unit_id === unitId);
          const nextNum = unitQuotes.reduce((max, o) => Math.max(max, o.number), 0) + 1;
          const description = String(data.description || 'Orçamento via IA');
          const quoteId = this.nextId('88888888');
          const rawItems = Array.isArray(data.items) ? data.items : [];
          let subServices = 0;
          let subProducts = 0;
          const items = rawItems.map((it: any) => {
            const qty = Math.max(1, Number(it.quantity || 1));
            const price = Math.max(0, Number(it.unit_price || 0));
            const total = qty * price;
            if (it.item_type === 'PRODUCT') subProducts += total;
            else subServices += total;
            return {
              id: this.nextId('qi000000'),
              quote_id: quoteId,
              item_type: it.item_type === 'PRODUCT' ? 'PRODUCT' : 'SERVICE',
              product_id: null,
              name: String(it.name || description),
              quantity: qty,
              unit_price: toDec(price),
              total_price: toDec(total),
            };
          });
          const totalAmount = subServices + subProducts;
          const newQuote = {
            id: quoteId,
            unit_id: unitId,
            number: nextNum,
            client_id: client.id,
            client_name: client.full_name,
            client_phone: client.phone || null,
            vehicle_id: vehicle.id,
            vehicle_plate: vehicle.license_plate,
            vehicle_model: `${vehicle.brand} ${vehicle.model}`.trim(),
            status: 'OPEN',
            description,
            subtotal_services: toDec(subServices),
            subtotal_products: toDec(subProducts),
            discount: '0.00',
            total_amount: toDec(totalAmount),
            valid_until: String(data.valid_until || todayOffsetISO(7)),
            converted_work_order_id: null,
            created_at: nowISO(),
            items,
          };
          this.state.quotes.unshift(newQuote);
          created.push({
            action_type: 'CREATE_QUOTE',
            id: newQuote.id,
            title: `Orçamento #${String(newQuote.number).padStart(4, '0')}`,
            subtitle: description,
            route: `/orcamentos/${newQuote.id}`,
          });
        } else if (actionType === 'CREATE_CASH_MOVEMENT') {
          let openReg = this.state.cashRegisters.find(
            (r) => r.unit_id === unitId && r.status === 'OPEN'
          );
          if (!openReg) {
            openReg = {
              id: this.nextId('99999999'),
              unit_id: unitId,
              status: 'OPEN',
              opened_at: nowISO(),
              closed_at: null,
              opening_balance: 0,
              current_balance: 0,
              total_inflows: 0,
              total_outflows: 0,
              opened_by: user.id,
              closed_by: null,
              notes: 'Aberto automaticamente via Assistente IA',
              movements: [],
            };
            this.state.cashRegisters.unshift(openReg);
          }
          const amount = Math.max(0.01, Number(data.amount || 0));
          const movType =
            data.type === 'OUTFLOW' || data.movement_type === 'OUTFLOW' ? 'OUTFLOW' : 'INFLOW';
          const mov = {
            id: this.nextId('cm000000'),
            cash_register_id: openReg.id,
            type: movType,
            amount,
            payment_method: String(data.payment_method || 'CASH'),
            category: String(data.category || (movType === 'OUTFLOW' ? 'EXPENSE' : 'SERVICE_PAYMENT')),
            description: String(data.description || 'Lançamento via Assistente IA'),
            reference_type: null,
            reference_id: null,
            user_id: user.id,
            created_at: nowISO(),
          };
          openReg.movements.unshift(mov);
          if (mov.type === 'INFLOW') {
            openReg.total_inflows += amount;
            openReg.current_balance += amount;
          } else {
            openReg.total_outflows += amount;
            openReg.current_balance -= amount;
          }
          created.push({
            action_type: 'CREATE_CASH_MOVEMENT',
            id: mov.id,
            title: `Caixa (${movType === 'INFLOW' ? 'Entrada' : 'Saída'}) R$ ${toDec(amount).replace('.', ',')}`,
            subtitle: mov.description,
            route: '/caixa',
          });
        }
      }

      this.saveState();

      return {
        status: 200,
        body: {
          assistant_message:
            created.length === 1
              ? `1 registro salvo com sucesso na unidade ${unitName}.`
              : `${created.length} registros salvos com sucesso na unidade ${unitName}.`,
          created,
        },
      };
    }

    return this.err(404, 'NOT_FOUND', `Endpoint mock não implementado: ${method} /units/${unitId}${sub}`);
  }
}

function parsePortugueseDateISO(lower: string): string {
  const now = new Date();
  if (/\bhoje\b/.test(lower)) return todayOffsetISO(0);
  if (/\bamanh[aã]\b/.test(lower)) return todayOffsetISO(1);
  if (/\bdepois de amanh[aã]\b/.test(lower)) return todayOffsetISO(2);

  const explicit = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(lower);
  if (explicit) {
    const day = Number(explicit[1]);
    const month = Number(explicit[2]);
    let year = explicit[3] ? Number(explicit[3]) : now.getFullYear();
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const weekdays: [RegExp, number][] = [
    [/\bdomingo\b/, 0],
    [/\bsegunda(?:-feira)?\b/, 1],
    [/\bter[cç]a(?:-feira)?\b/, 2],
    [/\bquarta(?:-feira)?\b/, 3],
    [/\bquinta(?:-feira)?\b/, 4],
    [/\bsexta(?:-feira)?\b/, 5],
    [/\bs[aá]bado\b/, 6],
  ];
  for (const [rx, targetDay] of weekdays) {
    if (rx.test(lower)) {
      const currentDay = now.getDay();
      let diff = targetDay - currentDay;
      if (diff <= 0) diff += 7;
      return todayOffsetISO(diff);
    }
  }

  return todayOffsetISO(1);
}

function parsePortugueseTime(lower: string): string {
  const match = /\b(?:[aà]s\s+)?([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?\b/.exec(lower);
  if (match) {
    const hh = String(Number(match[1])).padStart(2, '0');
    const mm = match[2] ? match[2].padStart(2, '0') : '00';
    return `${hh}:${mm}`;
  }
  const simpleHour = /\b[aà]s\s+([01]?\d|2[0-3])\b/.exec(lower);
  if (simpleHour) {
    return `${String(Number(simpleHour[1])).padStart(2, '0')}:00`;
  }
  return '10:00';
}

function parsePortugueseAmount(text: string): number | null {
  const match = /(?:r\$\s*(\d+(?:[.,]\d{1,2})?))|(?:(\d+(?:[.,]\d{1,2})?)\s*reais\b)/i.exec(text);
  if (!match) return null;
  const raw = (match[1] || match[2] || '').replace(',', '.');
  const val = Number(raw);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function parseFuelLevel(lower: string): string | null {
  if (/\b(tanque\s+cheio|combust[ií]vel\s+cheio|\bcheio\b)\b/.test(lower)) return 'FULL';
  if (/\b(3\/4|tr[eê]s\s+quartos)\b/.test(lower)) return 'THREE_QUARTERS';
  if (/\b(meio\s+tanque|tanque\s+meio|metade|1\/2)\b/.test(lower)) return 'HALF';
  if (/\b(1\/4|um\s+quarto)\b/.test(lower)) return 'ONE_QUARTER';
  if (/\b(vazio|na\s+reserva|reserva)\b/.test(lower)) return 'EMPTY';
  return null;
}

function parseOdometer(text: string): number | null {
  const match =
    /(?:od[oô]metro|km|quilometragem)\s*[:=]?\s*(\d{1,3}(?:[.,]\d{3})+|\d{2,7})/i.exec(text) ||
    /\b(\d{1,3}(?:[.,]\d{3})+|\d{3,7})\s*km\b/i.exec(text);
  if (!match) return null;
  const digits = match[1].replace(/[.,]/g, '');
  const val = Number(digits);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function extractFormFillFromCommand(
  text: string,
  screenContext: Record<string, any>,
  unitSlug: string,
  hasImage: boolean,
  clients: any[],
  vehicles: any[]
): { form_fill: Record<string, unknown>; assistant_message: string } {
  const lower = text.toLowerCase();
  const screenId = String(screenContext?.screen_id || '');
  const isMotoUnit = unitSlug === 'mecanica_motos';

  const plateMatch = /\b([A-Za-z]{3})[-\s]?([0-9][A-Za-z0-9][0-9]{2})\b/.exec(text);
  const licensePlate = plateMatch
    ? `${plateMatch[1]}${plateMatch[2]}`.toUpperCase()
    : hasImage
    ? isMotoUnit
      ? 'MOT2E45'
      : 'ABC1D23'
    : null;

  const phoneMatch = /(?:\(?\d{2}\)?\s*)?9?\d{4}[-\s]?\d{4}\b/.exec(text);
  const phone = phoneMatch ? phoneMatch[0].trim() : null;

  const cpfCnpjMatch = /\b(\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})\b/.exec(text);
  const cpfCnpj = cpfCnpjMatch ? cpfCnpjMatch[1] : null;

  const amount = parsePortugueseAmount(text);
  const odometer = parseOdometer(text);
  const fuelLevel = parseFuelLevel(lower);

  const tireMeasureMatch =
    /\b(\d{2,3}\s*\/\s*\d{2,3}\s*(?:[rR]|-)\s*\d{2}(?:\.\d)?)\b/.exec(text);
  const tireMeasure = tireMeasureMatch
    ? tireMeasureMatch[1].replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '/').toUpperCase()
    : hasImage
    ? isMotoUnit
      ? '90/90-18'
      : '195/55 R15'
    : null;

  const tireBrandMatch =
    /\b(pirelli|michelin|goodyear|bridgestone|continental|dunlop|firestone|levorin|metzeler|vipal|maggion|hankook)\b/i.exec(
      text
    );
  const tireBrand = tireBrandMatch
    ? tireBrandMatch[1].charAt(0).toUpperCase() + tireBrandMatch[1].slice(1).toLowerCase()
    : null;

  const motoModelMatch =
    /\b(cg\s*160(?:\s*titan)?|cg\s*150|cg\s*125|titan\s*\d*|fan\s*\d*|biz\s*\d*|fazer\s*\d*|factor\s*\d*|xre\s*\d*|bros\s*\d*|cb\s*\d+|twister|mt-?03|pcx|nmax|lander|crosser|sahara)\b/i.exec(
      text
    );
  const carModelMatch =
    /\b(gol|onix|hb20|corolla|civic|strada|saveiro|hilux|palio|uno|argo|mobi|compass|renegade|polo|virtus|kwid|sandero|s10|ranger|fh\s*540|mf\s*4275)\b/i.exec(
      text
    );

  let matchedClient = clients.find(
    (c) =>
      lower.includes(c.full_name.toLowerCase()) ||
      (c.nickname && lower.includes(c.nickname.toLowerCase()))
  );
  if (!matchedClient && licensePlate) {
    const matchedVeh = vehicles.find((v) => v.license_plate === licensePlate);
    if (matchedVeh) {
      matchedClient = clients.find((c) => c.id === matchedVeh.client_id);
    }
  }

  let extractedClientName = matchedClient?.full_name || '';
  if (!extractedClientName) {
    const nameMatch =
      /(?:cliente|para\s+o|para\s+a|para|pro|pra)\s+([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+)?)/.exec(
        text
      ) || /^([A-ZÀ-Ú][a-zà-ú]+\s+[A-ZÀ-Ú][a-zà-ú]+)\b/.exec(text);
    if (nameMatch) {
      extractedClientName = nameMatch[1].trim();
    }
  }

  const formFill: Record<string, unknown> = {};

  if (screenId === 'work_order_new') {
    if (extractedClientName) formFill.client_name = extractedClientName;
    if (licensePlate) formFill.license_plate = licensePlate;
    formFill.description = text;
    if (fuelLevel) formFill.fuel_level = fuelLevel;
    if (odometer) formFill.odometer = odometer;
    if (hasImage) {
      formFill.internal_notes = `Leitura automática via foto${tireMeasure ? ` (medida ${tireMeasure})` : ''}.`;
    }
  } else if (screenId === 'schedule_new') {
    if (extractedClientName) formFill.client_name = extractedClientName;
    if (licensePlate) formFill.license_plate = licensePlate;
    formFill.scheduled_date = parsePortugueseDateISO(lower);
    formFill.scheduled_time = parsePortugueseTime(lower);
    const durMatch = /\b(\d{2,3})\s*(?:min|minutos?)\b/i.exec(text);
    if (durMatch) {
      formFill.estimated_duration_minutes = Number(durMatch[1]);
    }
    formFill.service_description = text;
  } else if (screenId === 'client_new') {
    if (extractedClientName) formFill.full_name = extractedClientName;
    const nickMatch = /apelido\s+([A-ZÀ-Úa-zà-ú0-9\s]{2,25}?)(?:,|\.|;|$|\bfone\b|\bwhatsapp\b|\blimite\b)/i.exec(text);
    if (nickMatch) formFill.nickname = nickMatch[1].trim();
    if (phone) formFill.phone = phone;
    if (cpfCnpj) formFill.cpf_cnpj = cpfCnpj;
    const creditMatch = /limite(?:\s+de)?(?:\s+fiado)?\s*(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i.exec(text);
    if (creditMatch) {
      formFill.credit_limit = creditMatch[1].replace(',', '.');
    } else if (amount) {
      formFill.credit_limit = toDec(amount);
    }
    formFill.notes = text;
  } else if (screenId === 'vehicle_new') {
    if (extractedClientName) formFill.client_name = extractedClientName;
    if (licensePlate) formFill.license_plate = licensePlate;
    const isTruck = /\b(caminh[aã]o|[oô]nibus|volvo|scania|mercedes)\b/.test(lower);
    const isTractor = /\b(trator|agr[ií]cola|massey|john\s*deere)\b/.test(lower);
    const isMoto = isMotoUnit || /\bmoto\b|\bmotocicleta\b/.test(lower) || Boolean(motoModelMatch);
    formFill.vehicle_type = isTractor
      ? 'TRACTOR_AGRI'
      : isTruck
      ? 'TRUCK_BUS'
      : isMoto
      ? 'MOTORCYCLE'
      : 'CAR';
    const brandMatch =
      /\b(honda|yamaha|suzuki|kawasaki|bmw|fiat|volkswagen|vw|chevrolet|ford|toyota|hyundai|volvo|scania|renault|jeep|massey\s*ferguson)\b/i.exec(
        text
      );
    if (brandMatch) {
      formFill.brand = brandMatch[1].charAt(0).toUpperCase() + brandMatch[1].slice(1).toLowerCase();
    } else if (motoModelMatch) {
      formFill.brand = /fazer|factor|mt|nmax|lander|crosser/i.test(motoModelMatch[0]) ? 'Yamaha' : 'Honda';
    }
    if (motoModelMatch) {
      formFill.model = motoModelMatch[0].toUpperCase();
    } else if (carModelMatch) {
      formFill.model = carModelMatch[0].charAt(0).toUpperCase() + carModelMatch[0].slice(1).toLowerCase();
    }
    const yearMatch = /\b(19[89]\d|20[0-3]\d)\b/.exec(text);
    if (yearMatch) formFill.year = Number(yearMatch[1]);
    const colorMatch =
      /\b(branc[oa]|pret[oa]|prat[oa]|vermelh[oa]|azul|cinza|verde|amarel[oa]|grafite|dourad[oa])\b/i.exec(
        text
      );
    if (colorMatch) {
      formFill.color = colorMatch[1].charAt(0).toUpperCase() + colorMatch[1].slice(1).toLowerCase();
    }
    if (tireMeasure) {
      formFill.notes = `Pneu ${tireMeasure}`;
    }
  } else if (screenId === 'quote_new') {
    if (extractedClientName) formFill.client_name = extractedClientName;
    if (licensePlate) formFill.license_plate = licensePlate;
    formFill.description = text;
    const daysMatch = /v[aá]lido\s+por\s+(\d+)\s+dias?/i.exec(text);
    if (daysMatch) {
      formFill.valid_until = todayOffsetISO(Number(daysMatch[1]));
    }
    const discountMatch = /desconto\s*(?:de\s*)?(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i.exec(text);
    if (discountMatch) {
      formFill.discount = discountMatch[1].replace(',', '.');
    }
  } else if (screenId === 'product_new') {
    const isTire = Boolean(tireMeasure) || /\bpneu\b/i.test(lower);
    const isFluid = /\b([oó]leo|fluido|lubrificante|aditivo)\b/i.test(lower);
    const isAccessory = /\b(bico|v[aá]lvula|calota|acess[oó]rio|capacete|bauleto)\b/i.test(lower);
    const category = isTire ? 'TIRE' : isFluid ? 'FLUID' : isAccessory ? 'ACCESSORY' : 'PART';
    formFill.category = category;
    formFill.is_tire = isTire;
    if (tireMeasure) formFill.tire_measure = tireMeasure;
    if (tireBrand) formFill.tire_brand = tireBrand;
    if (isTire) {
      formFill.tire_condition = /\b(usado|meia\s*vida|remold)\b/i.test(lower) ? 'USED' : 'NEW';
      const modelMatch = /\b(cinturato\s*p\d+|x\s*multi|matrix|scorpion|pilot|sport\s*demon|primacy)\b/i.exec(text);
      if (modelMatch) formFill.tire_model = modelMatch[1];
    }
    formFill.name = isTire
      ? `Pneu ${tireBrand || ''} ${tireMeasure || ''}`.replace(/\s+/g, ' ').trim()
      : text.slice(0, 80);
    const costMatch = /custo\s*(?:de\s*)?(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i.exec(text);
    const saleMatch = /venda\s*(?:de\s*)?(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i.exec(text);
    if (costMatch) formFill.cost_price = costMatch[1].replace(',', '.');
    if (saleMatch) {
      formFill.sale_price = saleMatch[1].replace(',', '.');
    } else if (amount && !costMatch) {
      formFill.sale_price = toDec(amount);
    }
    const stockMatch = /estoque(?:\s+inicial)?\s*[:=]?\s*(\d+)/i.exec(text);
    if (stockMatch) formFill.stock_quantity = Number(stockMatch[1]);
    const minStockMatch = /m[ií]nimo\s*[:=]?\s*(\d+)/i.exec(text);
    if (minStockMatch) formFill.min_stock_quantity = Number(minStockMatch[1]);
    const locMatch = /\b(p[aá]tio\s+[a-z0-9]+|prateleira\s+[a-zà-ú0-9\s]{1,20}|gaveta\s+[a-zà-ú0-9\s]{1,20})\b/i.exec(text);
    if (locMatch) formFill.location = locMatch[1].trim();
  } else if (screenId === 'cash_movement_new') {
    const isOutflow = /\b(despesa|sangria|sa[ií]da|paguei|compra|retirada)\b/.test(lower);
    formFill.movement_type = isOutflow ? 'OUTFLOW' : 'INFLOW';
    if (amount) formFill.amount = amount;
    formFill.payment_method = /\bpix\b/.test(lower)
      ? 'PIX'
      : /\bcr[eé]dito\b/.test(lower)
      ? 'CREDIT_CARD'
      : /\bd[eé]bito\b/.test(lower)
      ? 'DEBIT_CARD'
      : 'CASH';
    formFill.category = /\bsangria\b|\bretirada\b/.test(lower)
      ? 'WITHDRAWAL'
      : /\bsuprimento\b|\btroco\b/.test(lower)
      ? 'SUPPLY'
      : /\bdespesa\b|\bcompra\b|\bpaguei\b/.test(lower)
      ? 'EXPENSE'
      : /\bbalc[aã]o\b|\bvenda\b/.test(lower)
      ? 'COUNTER_SALE'
      : 'SERVICE_PAYMENT';
    formFill.description = text;
  } else {
    if (extractedClientName) formFill.client_name = extractedClientName;
    if (licensePlate) formFill.license_plate = licensePlate;
    if (phone) formFill.phone = phone;
    if (amount) formFill.amount = amount;
    formFill.description = text;
  }

  const fieldCount = Object.keys(formFill).length;
  const screenTitle = typeof screenContext?.title === 'string' ? screenContext.title : 'formulário';
  const assistant_message =
    fieldCount > 0
      ? `Pronto! Preenchi ${fieldCount} ${fieldCount === 1 ? 'campo' : 'campos'} diretamente em "${screenTitle}"${hasImage ? ' a partir da foto' : ''}. Revise os dados na tela e salve quando estiver tudo certo.`
      : `Não identifiquei campos suficientes para preencher "${screenTitle}". Tente dizer ou fotografar mais detalhes.`;

  return { form_fill: formFill, assistant_message };
}

function parsePortugueseAiCommand(
  text: string,
  unitSlug: string,
  _unitId: string,
  unitName: string,
  clients: any[],
  vehicles: any[]
): { assistant_message: string; actions: any[]; needs_clarification: boolean } {
  const lower = text.toLowerCase();
  const isMotoUnit = unitSlug === 'mecanica_motos';

  // Plate extraction (ABC1D23 or ABC-1234)
  const plateMatch = /\b([A-Za-z]{3})[-\s]?([0-9][A-Za-z0-9][0-9]{2})\b/.exec(text);
  const licensePlate = plateMatch ? `${plateMatch[1]}${plateMatch[2]}`.toUpperCase() : null;

  // Phone extraction
  const phoneMatch = /(?:\(?\d{2}\)?\s*)?9?\d{4}[-\s]?\d{4}\b/.exec(text);
  const phone = phoneMatch ? phoneMatch[0].trim() : null;

  // Amount extraction
  const amount = parsePortugueseAmount(text);

  // Moto / Vehicle model detection
  const motoModelMatch =
    /\b(cg\s*160|cg\s*150|cg\s*125|titan\s*\d*|fan\s*\d*|biz\s*\d*|fazer\s*\d*|factor\s*\d*|xre\s*\d*|bros\s*\d*|cb\s*\d+|twister|mt-?03|pcx|nmax|lander|crosser|sahara)\b/i.exec(
      text
    );
  const carModelMatch =
    /\b(gol|onix|hb20|corolla|civic|strada|saveiro|hilux|palio|uno|argo|mobi|compass|renegade|polo|virtus|kwid|sandero|s10|ranger)\b/i.exec(
      text
    );
  const isMotoMention = isMotoUnit || /\bmoto\b|\bmotocicleta\b/.test(lower) || Boolean(motoModelMatch);
  const vehicleModel = motoModelMatch
    ? motoModelMatch[0].toUpperCase()
    : carModelMatch
    ? carModelMatch[0].charAt(0).toUpperCase() + carModelMatch[0].slice(1).toLowerCase()
    : isMotoUnit
    ? 'CG 160'
    : 'Veículo';
  const vehicleBrand = motoModelMatch
    ? /fazer|factor|mt|nmax|lander|crosser/i.test(motoModelMatch[0])
      ? 'Yamaha'
      : 'Honda'
    : isMotoMention
    ? 'Honda'
    : 'Geral';

  // Existing client match or extracted name
  let matchedClient = clients.find(
    (c) =>
      lower.includes(c.full_name.toLowerCase()) ||
      (c.nickname && lower.includes(c.nickname.toLowerCase()))
  );
  if (!matchedClient && licensePlate) {
    const matchedVeh = vehicles.find((v) => v.license_plate === licensePlate);
    if (matchedVeh) {
      matchedClient = clients.find((c) => c.id === matchedVeh.client_id);
    }
  }

  let extractedClientName = matchedClient?.full_name || '';
  if (!extractedClientName) {
    const nameMatch =
      /(?:cliente|para\s+o|para\s+a|para|pro|pra)\s+([A-ZÀ-Ú][a-zà-ú]+(?:\s+[A-ZÀ-Ú][a-zà-ú]+)?)/.exec(
        text
      );
    if (nameMatch) {
      extractedClientName = nameMatch[1].trim();
    }
  }

  const actions: any[] = [];

  // 1. Cash movement intent
  if (
    /\b(caixa|despesa|sangria|lan[cç]ar\s+no\s+caixa|entrada\s+no\s+caixa|sa[ií]da\s+no\s+caixa|paguei)\b/.test(
      lower
    )
  ) {
    const isOutflow = /\b(despesa|sangria|sa[ií]da|paguei|compra)\b/.test(lower);
    const movAmount = amount || 50;
    actions.push({
      action_type: 'CREATE_CASH_MOVEMENT',
      summary: `${isOutflow ? 'Saída' : 'Entrada'} de R$ ${toDec(movAmount).replace('.', ',')} — ${text}`,
      data: {
        type: isOutflow ? 'OUTFLOW' : 'INFLOW',
        amount: movAmount,
        payment_method: /\bpix\b/.test(lower)
          ? 'PIX'
          : /\bcr[eé]dito\b/.test(lower)
          ? 'CREDIT_CARD'
          : /\bd[eé]bito\b/.test(lower)
          ? 'DEBIT_CARD'
          : 'CASH',
        category: isOutflow ? 'EXPENSE' : 'SERVICE_PAYMENT',
        description: text,
      },
    });
    return {
      assistant_message: `Entendi! Preparei o lançamento no caixa da unidade ${unitName}. Confira os dados abaixo e confirme para salvar.`,
      actions,
      needs_clarification: false,
    };
  }

  // 2. Schedule intent
  if (/\b(agend[a-zà-ú]*|marcar|hor[aá]rio)\b/.test(lower)) {
    const scheduledDate = parsePortugueseDateISO(lower);
    const scheduledTime = parsePortugueseTime(lower);
    const clientName = extractedClientName || (isMotoUnit ? 'Ana Paula Ferreira' : 'José Almeida');
    actions.push({
      action_type: 'CREATE_SCHEDULE',
      summary: `${scheduledDate} às ${scheduledTime} — ${text}`,
      data: {
        client_id: matchedClient?.id || undefined,
        client_name: clientName,
        vehicle_plate: licensePlate || undefined,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        estimated_duration_minutes: isMotoUnit ? 45 : 30,
        service_description: text,
      },
    });
    return {
      assistant_message: `Perfeito! Montei a prévia do agendamento para ${scheduledDate} às ${scheduledTime} na ${unitName}. Toque em Confirmar para gravar na agenda.`,
      actions,
      needs_clarification: false,
    };
  }

  // 3. Quote intent
  if (/\b(or[cç]amento|or[cç]ar|cota[cç][aã]o)\b/.test(lower)) {
    const clientName = extractedClientName || (isMotoUnit ? 'Ana Paula Ferreira' : 'José Almeida');
    actions.push({
      action_type: 'CREATE_QUOTE',
      summary: `${text}${amount ? ` — R$ ${toDec(amount).replace('.', ',')}` : ''}`,
      data: {
        client_id: matchedClient?.id || undefined,
        client_name: clientName,
        vehicle_plate: licensePlate || undefined,
        description: text,
        items: amount
          ? [{ item_type: 'SERVICE', name: text, quantity: 1, unit_price: amount }]
          : undefined,
      },
    });
    return {
      assistant_message: `Pronto! Estruturei o orçamento na ${unitName}. Revise os detalhes abaixo e toque em Confirmar.`,
      actions,
      needs_clarification: false,
    };
  }

  // 4. Work Order intent
  if (
    /\b(abrir\s+os|ordem\s+de\s+servi[cç]o|\bos\b|conserto|furo|troca\s+de\s+[oó]leo|kit\s+rela[cç][aã]o|freio|revis[aã]o|alinhamento|balanceamento|pneu|vulcaniza[a-zà-ú]*)\b/.test(
      lower
    )
  ) {
    const clientName = extractedClientName || (isMotoUnit ? 'Ana Paula Ferreira' : 'José Almeida');
    actions.push({
      action_type: 'CREATE_WORK_ORDER',
      summary: `${text}${amount ? ` — R$ ${toDec(amount).replace('.', ',')}` : ''}`,
      data: {
        client_id: matchedClient?.id || undefined,
        client_name: clientName,
        vehicle_plate: licensePlate || undefined,
        description: text,
        items: amount
          ? [{ item_type: 'SERVICE', name: text, quantity: 1, unit_price: amount }]
          : undefined,
      },
    });
    return {
      assistant_message: `Preparei a abertura da Ordem de Serviço na unidade ${unitName}. Confirme para registrar no sistema.`,
      actions,
      needs_clarification: false,
    };
  }

  // 5. Client / Vehicle registration intent
  if (/\b(cadastr[a-zà-ú]*|novo\s+cliente|cliente|placa|ve[ií]culo|moto)\b/.test(lower)) {
    const clientName = extractedClientName || 'Novo Cliente Oficina';
    if (!matchedClient) {
      actions.push({
        action_type: 'CREATE_CLIENT',
        summary: `${clientName}${phone ? ` • ${phone}` : ''}`,
        data: {
          full_name: clientName,
          phone: phone || '(11) 99999-0000',
        },
      });
    }
    if (licensePlate || motoModelMatch || carModelMatch || /\bmoto\b|\bplaca\b|\bve[ií]culo\b/.test(lower)) {
      actions.push({
        action_type: 'CREATE_VEHICLE',
        summary: `${vehicleBrand} ${vehicleModel}${licensePlate ? ` • Placa ${licensePlate}` : ''}`,
        data: {
          client_id: matchedClient?.id || undefined,
          client_name: clientName,
          license_plate: licensePlate || (isMotoMention ? 'MOT2E45' : 'CAR1A23'),
          vehicle_type: isMotoMention ? 'MOTORCYCLE' : 'CAR',
          brand: vehicleBrand,
          model: vehicleModel,
        },
      });
    }
    if (actions.length > 0) {
      return {
        assistant_message: `Encontrei os dados de cadastro! Confira o resumo abaixo e toque em Confirmar para salvar.`,
        actions,
        needs_clarification: false,
      };
    }
  }

  // Fallback friendly guidance
  return {
    assistant_message: `Entendi sua mensagem na unidade ${unitName}. Você pode me pedir para agendar um horário, abrir uma OS, criar um orçamento, cadastrar cliente/veículo ou lançar no caixa!`,
    actions: [],
    needs_clarification: true,
  };
}

let browserMockInstance: MockApiEngine | null = null;

export function getBrowserMockEngine(): MockApiEngine {
  if (!browserMockInstance) {
    browserMockInstance = new MockApiEngine(true);
  }
  return browserMockInstance;
}

export function isClientMockApiEnabled(): boolean {
  try {
    if (import.meta.env?.MODE === 'test') return false;
    if (import.meta.env?.VITE_MOCK_API === 'true') return true;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mock') === '1') return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function executeBrowserMockRequest(
  url: string,
  init: RequestInit = {}
): Response {
  const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const query: Record<string, string | undefined> = {};
  parsed.searchParams.forEach((v, k) => {
    query[k] = v;
  });

  const headers: Record<string, string | undefined> = {};
  if (init.headers) {
    new Headers(init.headers).forEach((v, k) => {
      headers[k] = v;
    });
  }

  let body: unknown = undefined;
  if (typeof FormData !== 'undefined' && init.body instanceof FormData) {
    const formObj: Record<string, unknown> = {};
    init.body.forEach((value, key) => {
      if (typeof value === 'string') {
        formObj[key] = value;
      } else if (value && typeof value === 'object') {
        const fileLike = value as File;
        const isImageKey = key === 'image';
        formObj[`${key}_received`] = true;
        formObj[`${key}_filename`] = fileLike.name || (isImageKey ? 'photo.jpg' : 'audio.webm');
        formObj[`${key}_size`] = fileLike.size || 0;
        formObj[`${key}_type`] = fileLike.type || (isImageKey ? 'image/jpeg' : 'audio/webm');
      }
    });
    body = formObj;
  } else if (typeof init.body === 'string' && init.body.length > 0) {
    try {
      body = JSON.parse(init.body);
    } catch {
      body = init.body;
    }
  }

  const res = getBrowserMockEngine().handle({
    method: init.method || 'GET',
    path: parsed.pathname,
    query,
    body,
    headers,
  });

  if (res.status === 204) {
    return new Response(null, { status: 204 });
  }

  const contentType = res.contentType || 'application/json';
  const payload = contentType === 'application/json' ? JSON.stringify(res.body) : String(res.body ?? '');

  return new Response(payload, {
    status: res.status,
    headers: {
      'Content-Type': contentType,
      ...(res.headers || {}),
    },
  });
}
