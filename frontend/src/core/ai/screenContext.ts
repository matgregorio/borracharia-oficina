export type AiScreenType = 'free' | 'form' | 'list' | 'detail';

export interface AiScreenFieldSpec {
  name: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'time' | 'enum' | 'boolean';
  options?: string[];
  description?: string;
}

export interface AiScreenContext {
  screen_id: string;
  screen_type: AiScreenType;
  title: string;
  subtitle: string;
  route_pattern: string;
  instructions: string;
  allowed_actions: string[];
  fields: AiScreenFieldSpec[];
  quick_suggestions: string[];
  supports_photo: boolean;
}

const ALL_ACTIONS = [
  'CREATE_WORK_ORDER',
  'CREATE_SCHEDULE',
  'CREATE_QUOTE',
  'CREATE_CLIENT',
  'CREATE_VEHICLE',
  'CREATE_CASH_MOVEMENT',
];

function normalizePath(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean || '/';
}

export function resolveAiScreenContext(
  pathname: string,
  unitSlug?: string | null
): AiScreenContext {
  const path = normalizePath(pathname);
  const isMoto = unitSlug === 'mecanica_motos';

  // 1. Home — modo livre completo
  if (path === '/') {
    return {
      screen_id: 'home',
      screen_type: 'free',
      title: 'Início — Assistente Geral',
      subtitle: isMoto
        ? 'Crie OS, agendamentos, orçamentos, cadastros ou lançamentos da Mecânica de Motos.'
        : 'Crie OS, agendamentos, orçamentos, cadastros ou lançamentos da Borracharia.',
      route_pattern: '/',
      instructions:
        'Usuário está na tela inicial. Você pode interpretar livremente qualquer comando operacional (OS, agendamento, orçamento, cliente, veículo, caixa) ou ler fotos de placas e medidas de pneus.',
      allowed_actions: ALL_ACTIONS,
      fields: [],
      quick_suggestions: isMoto
        ? [
            'Agendar revisão da CG 160 placa MOT2E45 amanhã às 10h',
            'Abrir OS de troca de óleo e kit relação para Ana Paula',
            'Orçamento de troca de pastilha de freio R$ 95',
            'Lançar despesa de R$ 45 no caixa no PIX',
          ]
        : [
            'Abrir OS de conserto de furo e alinhamento placa ABC1D23',
            'Agendar balanceamento amanhã às 14h para José Almeida',
            'Orçamento de 2 pneus 175/70 R14 R$ 660',
            'Lançar entrada de R$ 80 no caixa em dinheiro',
          ],
      supports_photo: true,
    };
  }

  // 2. Formulário: Nova Ordem de Serviço (/ordens-servico/nova)
  if (path === '/ordens-servico/nova') {
    return {
      screen_id: 'work_order_new',
      screen_type: 'form',
      title: 'Nova Ordem de Serviço',
      subtitle: 'Dite os dados ou fotografe a placa/painel para preencher a OS automaticamente.',
      route_pattern: '/ordens-servico/nova',
      instructions:
        'Usuário está preenchendo o formulário de Nova Ordem de Serviço. Extraia os campos para form_fill: client_name, license_plate, description, fuel_level (EMPTY|ONE_QUARTER|HALF|THREE_QUARTERS|FULL), odometer (número inteiro km) e internal_notes.',
      allowed_actions: ['CREATE_WORK_ORDER'],
      fields: [
        { name: 'client_name', label: 'Cliente', type: 'text', description: 'Nome completo ou apelido do cliente' },
        { name: 'license_plate', label: 'Placa do veículo', type: 'text', description: 'Placa Mercosul ou antiga sem hífen' },
        { name: 'description', label: 'Descrição do serviço', type: 'text', description: 'Problema relatado ou serviço a executar' },
        {
          name: 'fuel_level',
          label: 'Nível de combustível',
          type: 'enum',
          options: ['EMPTY', 'ONE_QUARTER', 'HALF', 'THREE_QUARTERS', 'FULL'],
        },
        { name: 'odometer', label: 'Quilometragem (km)', type: 'number', description: 'Leitura do odômetro do veículo' },
        { name: 'internal_notes', label: 'Observações internas', type: 'text', description: 'Anotações internas da equipe' },
      ],
      quick_suggestions: isMoto
        ? [
            'Cliente Ana Paula, placa MOT2E45, troca de óleo e freio, 32500 km, tanque meio',
            'Placa MOT2E45 revisão completa de 10 mil km, combustível cheio',
            'Tirar foto da placa ou painel da moto para preencher',
          ]
        : [
            'Cliente José Almeida, placa ABC1D23, conserto de furo traseiro, 215000 km, tanque cheio',
            'Placa CAR3F67 troca de 2 pneus e alinhamento, 85400 km, meio tanque',
            'Tirar foto da placa do veículo para preencher',
          ],
      supports_photo: true,
    };
  }

  // 3. Formulário: Novo Agendamento (/agendamentos/novo ou /agenda/novo)
  if (path === '/agendamentos/novo' || path === '/agenda/novo') {
    return {
      screen_id: 'schedule_new',
      screen_type: 'form',
      title: 'Novo Agendamento',
      subtitle: 'Fale cliente, placa, data, hora e serviço para preencher a agenda.',
      route_pattern: '/agendamentos/novo',
      instructions:
        'Usuário está preenchendo o formulário de Novo Agendamento. Extraia os campos para form_fill: client_name, license_plate, scheduled_date (YYYY-MM-DD), scheduled_time (HH:MM), estimated_duration_minutes (número), service_description e notes.',
      allowed_actions: ['CREATE_SCHEDULE'],
      fields: [
        { name: 'client_name', label: 'Cliente', type: 'text' },
        { name: 'license_plate', label: 'Placa', type: 'text' },
        { name: 'scheduled_date', label: 'Data', type: 'date', description: 'Formato YYYY-MM-DD' },
        { name: 'scheduled_time', label: 'Horário', type: 'time', description: 'Formato HH:MM' },
        { name: 'estimated_duration_minutes', label: 'Duração estimada (min)', type: 'number' },
        { name: 'service_description', label: 'Serviço', type: 'text' },
        { name: 'notes', label: 'Observações', type: 'text' },
      ],
      quick_suggestions: isMoto
        ? [
            'Amanhã às 09:30 para Ana Paula, placa MOT2E45, troca de kit relação, 60 min',
            'Sexta às 14h revisão elétrica CG 160',
          ]
        : [
            'Amanhã às 10:00 para José Almeida, placa ABC1D23, alinhamento e balanceamento, 45 min',
            'Hoje às 16h troca de 4 pneus placa CAR3F67',
          ],
      supports_photo: true,
    };
  }

  // 4. Formulário: Novo Cliente (/clientes/novo ou /clientes/:id/editar)
  if (path === '/clientes/novo' || /^\/clientes\/[^/]+\/editar$/i.test(path)) {
    return {
      screen_id: 'client_new',
      screen_type: 'form',
      title: 'Cadastro de Cliente',
      subtitle: 'Dite nome, apelido, WhatsApp, CPF/CNPJ e limite de fiado.',
      route_pattern: '/clientes/novo',
      instructions:
        'Usuário está preenchendo o formulário de Cliente. Extraia os campos para form_fill: full_name, nickname, phone, cpf_cnpj, credit_limit (número/decimal) e notes.',
      allowed_actions: ['CREATE_CLIENT'],
      fields: [
        { name: 'full_name', label: 'Nome completo', type: 'text' },
        { name: 'nickname', label: 'Apelido', type: 'text' },
        { name: 'phone', label: 'Telefone / WhatsApp', type: 'text' },
        { name: 'cpf_cnpj', label: 'CPF ou CNPJ', type: 'text' },
        { name: 'credit_limit', label: 'Limite de fiado (R$)', type: 'number' },
        { name: 'notes', label: 'Observações', type: 'text' },
      ],
      quick_suggestions: [
        'Carlos Eduardo, apelido Carlão, WhatsApp 11 98765-4321, limite fiado R$ 500',
        'Maria Santos, fone 11 99123-4567, cliente indicada pelo Zé',
      ],
      supports_photo: true,
    };
  }

  // 5. Formulário: Novo Veículo (/veiculos/novo ou /veiculos/:id/editar)
  if (path === '/veiculos/novo' || /^\/veiculos\/[^/]+\/editar$/i.test(path)) {
    return {
      screen_id: 'vehicle_new',
      screen_type: 'form',
      title: 'Cadastro de Veículo',
      subtitle: 'Fotografe a placa ou fale modelo, marca, ano e cor do veículo.',
      route_pattern: '/veiculos/novo',
      instructions:
        'Usuário está preenchendo o formulário de Veículo. Extraia os campos para form_fill: client_name, license_plate, vehicle_type (CAR|MOTORCYCLE|TRUCK_BUS|TRACTOR_AGRI), brand, model, year, color e notes.',
      allowed_actions: ['CREATE_VEHICLE'],
      fields: [
        { name: 'client_name', label: 'Cliente', type: 'text' },
        { name: 'license_plate', label: 'Placa', type: 'text' },
        {
          name: 'vehicle_type',
          label: 'Tipo de veículo',
          type: 'enum',
          options: ['CAR', 'MOTORCYCLE', 'TRUCK_BUS', 'TRACTOR_AGRI'],
        },
        { name: 'brand', label: 'Marca', type: 'text' },
        { name: 'model', label: 'Modelo', type: 'text' },
        { name: 'year', label: 'Ano', type: 'number' },
        { name: 'color', label: 'Cor', type: 'text' },
        { name: 'notes', label: 'Observações', type: 'text' },
      ],
      quick_suggestions: isMoto
        ? [
            'Moto Honda CG 160 Titan 2023 vermelha placa MOT2E45 para Ana Paula',
            'Yamaha Fazer 250 2022 preta placa FZR9A12',
          ]
        : [
            'Carro Fiat Uno 2019 prata placa CAR3F67 para Ana Paula',
            'Caminhão Volvo FH 540 2021 branco placa ABC1D23 pneu 295/80 R22.5',
          ],
      supports_photo: true,
    };
  }

  // 6. Formulário: Novo Orçamento (/orcamentos/novo)
  if (path === '/orcamentos/novo') {
    return {
      screen_id: 'quote_new',
      screen_type: 'form',
      title: 'Novo Orçamento',
      subtitle: 'Dite cliente, placa, serviços, validade e desconto para preencher.',
      route_pattern: '/orcamentos/novo',
      instructions:
        'Usuário está preenchendo o formulário de Novo Orçamento. Extraia os campos para form_fill: client_name, license_plate, description, valid_until (YYYY-MM-DD), discount (número) e notes.',
      allowed_actions: ['CREATE_QUOTE'],
      fields: [
        { name: 'client_name', label: 'Cliente', type: 'text' },
        { name: 'license_plate', label: 'Placa', type: 'text' },
        { name: 'description', label: 'Descrição do orçamento', type: 'text' },
        { name: 'valid_until', label: 'Validade', type: 'date', description: 'Formato YYYY-MM-DD' },
        { name: 'discount', label: 'Desconto (R$)', type: 'number' },
        { name: 'notes', label: 'Observações', type: 'text' },
      ],
      quick_suggestions: isMoto
        ? [
            'Cliente Ana Paula placa MOT2E45 revisão completa e troca de pneu traseiro, desconto R$ 20',
            'Orçamento troca de óleo e freios válido por 7 dias',
          ]
        : [
            'Cliente José Almeida placa ABC1D23 troca de 2 pneus e alinhamento, desconto R$ 30',
            'Orçamento vulcanização e balanceamento para placa CAR3F67',
          ],
      supports_photo: true,
    };
  }

  // 7. Formulário: Novo Produto / Pneu (/estoque/produtos/novo ou editar)
  if (path === '/estoque/produtos/novo' || /^\/estoque\/produtos\/[^/]+\/editar$/i.test(path)) {
    return {
      screen_id: 'product_new',
      screen_type: 'form',
      title: 'Cadastro de Produto / Pneu',
      subtitle: 'Fotografe a lateral do pneu ou dite medida, marca, custo e preço de venda.',
      route_pattern: '/estoque/produtos/novo',
      instructions:
        'Usuário está preenchendo o cadastro de Produto/Pneu no estoque. Extraia os campos para form_fill: name, sku, category (TIRE|PART|FLUID|ACCESSORY|OTHER), is_tire (boolean), tire_measure, tire_brand, tire_model, tire_condition (NEW|USED), cost_price, sale_price, stock_quantity, min_stock_quantity e location.',
      allowed_actions: [],
      fields: [
        { name: 'name', label: 'Nome do produto', type: 'text' },
        { name: 'sku', label: 'Código SKU', type: 'text' },
        {
          name: 'category',
          label: 'Categoria',
          type: 'enum',
          options: ['TIRE', 'PART', 'FLUID', 'ACCESSORY', 'OTHER'],
        },
        { name: 'is_tire', label: 'É pneu?', type: 'boolean' },
        { name: 'tire_measure', label: 'Medida do pneu', type: 'text', description: 'Ex.: 195/55 R15 ou 90/90-18' },
        { name: 'tire_brand', label: 'Marca do pneu', type: 'text' },
        { name: 'tire_model', label: 'Modelo do pneu', type: 'text' },
        {
          name: 'tire_condition',
          label: 'Condição do pneu',
          type: 'enum',
          options: ['NEW', 'USED'],
        },
        { name: 'cost_price', label: 'Preço de custo (R$)', type: 'number' },
        { name: 'sale_price', label: 'Preço de venda (R$)', type: 'number' },
        { name: 'stock_quantity', label: 'Estoque inicial', type: 'number' },
        { name: 'min_stock_quantity', label: 'Estoque mínimo', type: 'number' },
        { name: 'location', label: 'Localização', type: 'text' },
      ],
      quick_suggestions: isMoto
        ? [
            'Pneu Moto 90/90-18 Levorin Matrix novo, custo R$ 120, venda R$ 195, estoque 6, mínimo 2',
            'Óleo Mobil 20W50 1L fluido, custo R$ 22, venda R$ 38, estoque 20, Prateleira Óleos',
          ]
        : [
            'Pneu Pirelli 195/55 R15 Cinturato P1 novo, custo R$ 260, venda R$ 390, estoque 4, Pátio A2',
            'Pneu usado 175/70 R14 meia vida, custo R$ 60, venda R$ 130, estoque 2',
          ],
      supports_photo: true,
    };
  }

  // 8. Formulário: Nova Movimentação de Caixa (/caixa/movimentacoes/nova)
  if (path === '/caixa/movimentacoes/nova') {
    return {
      screen_id: 'cash_movement_new',
      screen_type: 'form',
      title: 'Nova Movimentação de Caixa',
      subtitle: 'Informe entrada ou saída, valor, forma de pagamento e descrição.',
      route_pattern: '/caixa/movimentacoes/nova',
      instructions:
        'Usuário está lançando uma movimentação no Caixa Diário. Extraia os campos para form_fill: movement_type (INFLOW|OUTFLOW), amount (número), payment_method (CASH|PIX|DEBIT_CARD|CREDIT_CARD), category (SERVICE_PAYMENT|COUNTER_SALE|EXPENSE|WITHDRAWAL|SUPPLY|OTHER) e description.',
      allowed_actions: ['CREATE_CASH_MOVEMENT'],
      fields: [
        { name: 'movement_type', label: 'Tipo', type: 'enum', options: ['INFLOW', 'OUTFLOW'] },
        { name: 'amount', label: 'Valor (R$)', type: 'number' },
        {
          name: 'payment_method',
          label: 'Forma de pagamento',
          type: 'enum',
          options: ['CASH', 'PIX', 'DEBIT_CARD', 'CREDIT_CARD'],
        },
        {
          name: 'category',
          label: 'Categoria',
          type: 'enum',
          options: ['SERVICE_PAYMENT', 'COUNTER_SALE', 'EXPENSE', 'WITHDRAWAL', 'SUPPLY', 'OTHER'],
        },
        { name: 'description', label: 'Descrição', type: 'text' },
      ],
      quick_suggestions: [
        'Entrada de R$ 150 no PIX pagamento de serviço de alinhamento',
        'Saída de R$ 65 em dinheiro despesa com material de limpeza',
        'Sangria de R$ 300 em dinheiro para depósito',
      ],
      supports_photo: true,
    };
  }

  // 9. Telas de Listagem e Detalhe
  if (path === '/ordens-servico' || path === '/os') {
    return {
      screen_id: 'work_orders_list',
      screen_type: 'list',
      title: 'Ordens de Serviço',
      subtitle: 'Abra uma nova OS rapidamente por voz, texto ou foto da placa.',
      route_pattern: '/ordens-servico',
      instructions:
        'Usuário está na lista de Ordens de Serviço. Priorize propor CREATE_WORK_ORDER (ou CREATE_CLIENT / CREATE_VEHICLE se necessário).',
      allowed_actions: ['CREATE_WORK_ORDER', 'CREATE_CLIENT', 'CREATE_VEHICLE'],
      fields: [],
      quick_suggestions: isMoto
        ? [
            'Abrir OS de troca de óleo e filtro na CG 160 placa MOT2E45',
            'Abrir OS de ajuste de freio e corrente para Ana Paula',
          ]
        : [
            'Abrir OS de remendo e calibragem placa ABC1D23 R$ 65',
            'Abrir OS de alinhamento e balanceamento placa CAR3F67 R$ 120',
          ],
      supports_photo: true,
    };
  }

  if (/^\/ordens-servico\/[^/]+$/i.test(path)) {
    return {
      screen_id: 'work_order_detail',
      screen_type: 'detail',
      title: 'Detalhes da Ordem de Serviço',
      subtitle: 'Consulte orientações, lance recebimento no caixa ou abra um novo agendamento.',
      route_pattern: '/ordens-servico/:id',
      instructions:
        'Usuário está visualizando os detalhes de uma Ordem de Serviço. Ajude com ações complementares como lançar pagamento no caixa, agendar retorno ou abrir nova OS.',
      allowed_actions: ['CREATE_CASH_MOVEMENT', 'CREATE_SCHEDULE', 'CREATE_WORK_ORDER'],
      fields: [],
      quick_suggestions: [
        'Lançar entrada no caixa de R$ 150 no PIX referente a esta OS',
        'Agendar retorno de revisão em 7 dias às 10h',
      ],
      supports_photo: true,
    };
  }

  if (path === '/orcamentos') {
    return {
      screen_id: 'quotes_list',
      screen_type: 'list',
      title: 'Orçamentos',
      subtitle: 'Monte um orçamento rápido informando cliente, veículo e valores.',
      route_pattern: '/orcamentos',
      instructions:
        'Usuário está na lista de Orçamentos. Priorize criar orçamentos (CREATE_QUOTE).',
      allowed_actions: ['CREATE_QUOTE', 'CREATE_CLIENT', 'CREATE_VEHICLE'],
      fields: [],
      quick_suggestions: isMoto
        ? ['Orçamento de kit relação e mão de obra CG 160 R$ 220 para Ana Paula']
        : ['Orçamento de 2 pneus 175/70 R14 + alinhamento R$ 740 placa CAR3F67'],
      supports_photo: true,
    };
  }

  if (/^\/orcamentos\/[^/]+$/i.test(path)) {
    return {
      screen_id: 'quote_detail',
      screen_type: 'detail',
      title: 'Detalhes do Orçamento',
      subtitle: 'Apoio para agendar atendimento ou criar nova cotação.',
      route_pattern: '/orcamentos/:id',
      instructions:
        'Usuário está visualizando um Orçamento. Ajude com novo orçamento, agendamento ou abertura de OS.',
      allowed_actions: ['CREATE_QUOTE', 'CREATE_SCHEDULE', 'CREATE_WORK_ORDER'],
      fields: [],
      quick_suggestions: [
        'Agendar execução do orçamento amanhã às 10h',
        'Criar novo orçamento complementar',
      ],
      supports_photo: true,
    };
  }

  if (path === '/clientes' || path === '/veiculos') {
    return {
      screen_id: 'clients_list',
      screen_type: 'list',
      title: 'Clientes e Veículos',
      subtitle: 'Cadastre um novo cliente ou fotografe uma placa para cadastrar o veículo.',
      route_pattern: '/clientes',
      instructions:
        'Usuário está na tela de Clientes e Veículos. Priorize CREATE_CLIENT e CREATE_VEHICLE.',
      allowed_actions: ['CREATE_CLIENT', 'CREATE_VEHICLE'],
      fields: [],
      quick_suggestions: isMoto
        ? ['Cadastrar cliente Lucas Souza fone 11 98877-6655 moto Honda Bros placa BRX4D12']
        : ['Cadastrar cliente Roberto Lima fone 11 98877-1122 carro Gol placa GOL3A45'],
      supports_photo: true,
    };
  }

  if (/^\/clientes\/[^/]+$/i.test(path)) {
    return {
      screen_id: 'client_detail',
      screen_type: 'detail',
      title: 'Ficha do Cliente',
      subtitle: 'Cadastre outro veículo, abra OS ou agende horário para este cliente.',
      route_pattern: '/clientes/:id',
      instructions:
        'Usuário está na ficha de um Cliente. Ajude cadastrando veículo, abrindo OS, orçamento ou agendamento.',
      allowed_actions: ['CREATE_VEHICLE', 'CREATE_WORK_ORDER', 'CREATE_SCHEDULE', 'CREATE_QUOTE'],
      fields: [],
      quick_suggestions: [
        'Cadastrar novo veículo placa ABC1D23 para este cliente',
        'Agendar atendimento amanhã às 14h',
      ],
      supports_photo: true,
    };
  }

  if (path === '/estoque' || path.startsWith('/estoque/')) {
    const isProductDetail = /^\/estoque\/produtos\/[^/]+$/i.test(path);
    return {
      screen_id: isProductDetail ? 'product_detail' : 'inventory_list',
      screen_type: isProductDetail ? 'detail' : 'list',
      title: isProductDetail ? 'Detalhes do Produto' : 'Estoque da Unidade',
      subtitle: isMoto
        ? 'Consulte ou abra OS/orçamento usando peças e fluidos de moto.'
        : 'Fotografe medidas de pneus ou abra OS/orçamento rapidamente.',
      route_pattern: isProductDetail ? '/estoque/produtos/:id' : '/estoque',
      instructions:
        'Usuário está no módulo de Estoque. Ajude com leitura de medidas de pneu/peças e ações operacionais rápidas.',
      allowed_actions: ['CREATE_WORK_ORDER', 'CREATE_QUOTE', 'CREATE_CASH_MOVEMENT'],
      fields: [],
      quick_suggestions: isMoto
        ? ['Orçamento de troca de óleo Mobil 20W50 e pastilha CG 160 R$ 110']
        : ['Orçamento de 2 pneus Pirelli 175/70 R14 R$ 660'],
      supports_photo: true,
    };
  }

  if (path === '/caixa' || path.startsWith('/caixa/')) {
    return {
      screen_id: 'cash_register',
      screen_type: 'list',
      title: 'Caixa Diário',
      subtitle: 'Lance entradas, despesas ou sangrias falando o valor e a forma de pagamento.',
      route_pattern: '/caixa',
      instructions:
        'Usuário está no módulo Caixa Diário. Priorize lançamentos financeiros (CREATE_CASH_MOVEMENT).',
      allowed_actions: ['CREATE_CASH_MOVEMENT'],
      fields: [],
      quick_suggestions: [
        'Lançar entrada de R$ 120 no PIX serviço de alinhamento',
        'Lançar despesa de R$ 55 em dinheiro compra de insumos',
      ],
      supports_photo: true,
    };
  }

  if (path === '/fiado' || path.startsWith('/fiado/')) {
    const isDetail = /^\/fiado\/[^/]+$/i.test(path);
    return {
      screen_id: isDetail ? 'receivable_detail' : 'receivables_list',
      screen_type: isDetail ? 'detail' : 'list',
      title: isDetail ? 'Detalhes do Fiado' : 'Fiado (Contas a Receber)',
      subtitle: 'Registre recebimentos no caixa ou agende retornos de clientes.',
      route_pattern: isDetail ? '/fiado/:clientId' : '/fiado',
      instructions:
        'Usuário está no módulo Fiado / A Receber. Auxilie no registro de entradas no caixa ou agendamentos.',
      allowed_actions: ['CREATE_CASH_MOVEMENT', 'CREATE_SCHEDULE'],
      fields: [],
      quick_suggestions: [
        'Lançar entrada de R$ 200 no PIX recebimento de fiado',
        'Agendar retorno do cliente amanhã às 11h',
      ],
      supports_photo: false,
    };
  }

  if (path === '/relatorios') {
    return {
      screen_id: 'reports',
      screen_type: 'detail',
      title: 'Relatórios e Lucro',
      subtitle: 'Apoio operacional enquanto você analisa faturamento, custos e margem.',
      route_pattern: '/relatorios',
      instructions:
        'Usuário está analisando Relatórios e Lucro. Ofereça lançamentos rápidos de caixa ou abertura de OS/agendamento.',
      allowed_actions: ['CREATE_CASH_MOVEMENT', 'CREATE_WORK_ORDER', 'CREATE_SCHEDULE'],
      fields: [],
      quick_suggestions: [
        'Lançar despesa fixa de R$ 180 no PIX no caixa',
        'Agendar revisão de cliente para amanhã às 09h',
      ],
      supports_photo: false,
    };
  }

  if (path === '/agendamentos' || path === '/agenda') {
    return {
      screen_id: 'schedules_list',
      screen_type: 'list',
      title: 'Agenda de Serviços',
      subtitle: 'Dite o dia, horário, cliente e serviço para marcar na agenda.',
      route_pattern: '/agendamentos',
      instructions:
        'Usuário está na Agenda de Serviços. Priorize propor agendamentos (CREATE_SCHEDULE).',
      allowed_actions: ['CREATE_SCHEDULE', 'CREATE_CLIENT', 'CREATE_VEHICLE'],
      fields: [],
      quick_suggestions: isMoto
        ? [
            'Agendar troca de óleo amanhã às 09h para Ana Paula moto CG 160',
            'Marcar revisão geral sexta às 15h placa MOT2E45',
          ]
        : [
            'Agendar alinhamento amanhã às 10h para José Almeida placa ABC1D23',
            'Marcar troca de pneus hoje às 16h placa CAR3F67',
          ],
      supports_photo: true,
    };
  }

  if (path === '/configuracoes' || path.startsWith('/configuracoes/')) {
    return {
      screen_id: 'settings',
      screen_type: 'detail',
      title: 'Configurações do Sistema',
      subtitle: 'Precisa registrar algo rápido enquanto ajusta a unidade? Pode pedir aqui.',
      route_pattern: '/configuracoes',
      instructions:
        'Usuário está em Configurações do Sistema. Aceite comandos operacionais gerais se solicitados.',
      allowed_actions: ALL_ACTIONS,
      fields: [],
      quick_suggestions: [
        'Agendar atendimento amanhã às 10h',
        'Cadastrar novo cliente rápido',
      ],
      supports_photo: false,
    };
  }

  if (path === '/notas-fiscais' || path.startsWith('/notas-fiscais/')) {
    return {
      screen_id: 'fiscal_documents',
      screen_type: 'list',
      title: 'Notas Fiscais',
      subtitle: 'Apoio rápido para ordens de serviço e consultas da unidade.',
      route_pattern: '/notas-fiscais',
      instructions:
        'Usuário está na tela de Notas Fiscais. Lembre que a emissão fiscal é sempre manual por segurança, mas você pode ajudar abrindo OS ou lançando no caixa.',
      allowed_actions: ['CREATE_WORK_ORDER', 'CREATE_CASH_MOVEMENT'],
      fields: [],
      quick_suggestions: [
        'Abrir nova OS para faturar serviço',
        'Lançar recebimento no caixa',
      ],
      supports_photo: false,
    };
  }

  // Fallback genérico
  return {
    screen_id: 'general',
    screen_type: 'free',
    title: 'Assistente IA da Oficina',
    subtitle: 'Diga ou fotografe o que precisa registrar na unidade ativa.',
    route_pattern: path,
    instructions:
      'Interprete livremente comandos operacionais da oficina (OS, agendamento, orçamento, cliente, veículo ou caixa).',
    allowed_actions: ALL_ACTIONS,
    fields: [],
    quick_suggestions: isMoto
      ? ['Agendar revisão da CG 160 amanhã às 10h', 'Abrir OS de troca de óleo']
      : ['Abrir OS de alinhamento placa ABC1D23', 'Agendar balanceamento amanhã às 14h'],
    supports_photo: true,
  };
}
