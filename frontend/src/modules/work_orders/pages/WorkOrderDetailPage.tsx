import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  ProductResponse,
  WorkOrderItemCreateRequest,
  WorkOrderItemOwnerResponse,
  WorkOrderItemType,
  WorkOrderOwnerResponse,
  WorkOrderResponse,
  WorkOrderStatus,
} from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell } from '../../../core/layout/AppShell';
import { getWorkOrderFiscalSection } from '../../../core/registry';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  BottomSheetModal,
  Button,
  Card,
  ConfirmModal,
  MoneyInput,
  SkeletonCard,
  TextField,
} from '../../../design-system';
import {
  formatCurrencyBRL,
  isAdminOrOwner,
  parseCurrencyBRLToNumber,
  triggerHapticFeedback,
} from '../../../utils/format';
import { WhatsAppModal } from '../components/WhatsAppModal';
import { formatFuelLevel, WORK_ORDER_STATUS_DEFINITIONS } from '../types';

export const WorkOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { activeUnit, enabledModuleCodes } = useUnit();
  const navigate = useNavigate();
  const isOwner = isAdminOrOwner(user?.role);
  const isFiscalEnabled = enabledModuleCodes.has('fiscal');
  const FiscalSectionComponent = getWorkOrderFiscalSection();

  const [order, setOrder] = useState<WorkOrderResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [itemModalError, setItemModalError] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Modal adicionar item
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemType, setItemType] = useState<WorkOrderItemType>('SERVICE');
  const [itemName, setItemName] = useState('');
  const [itemServiceCode, setItemServiceCode] = useState('');
  const [productId, setProductId] = useState('');
  const [itemQuantity, setItemQuantity] = useState('1');
  const [itemUnitPrice, setItemUnitPrice] = useState('');
  const [inventoryProducts, setInventoryProducts] = useState<ProductResponse[]>([]);
  const [isSubmittingItem, setIsSubmittingItem] = useState(false);

  // Status transitions confirm modal
  const [confirmStatusModalOpen, setConfirmStatusModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<WorkOrderStatus | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [completionWarrantyDays, setCompletionWarrantyDays] = useState<number>(90);
  const [completionRevisionDays, setCompletionRevisionDays] = useState<number>(0);
  const [completionRevisionNote, setCompletionRevisionNote] = useState<string>('');

  // WhatsApp modal
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [whatsAppText, setWhatsAppText] = useState('');

  const loadOrder = useCallback(async () => {
    if (!activeUnit || !id) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.getWorkOrder(activeUnit.id, id);
      setOrder(res);
    } catch (err) {
      setLoadError(
        err instanceof ApiError ? err.message : 'Não foi possível carregar a ordem de serviço.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  // Carrega produtos do estoque para escolha
  const loadInventory = useCallback(async () => {
    if (!activeUnit) return;
    try {
      const res = await apiClient.listInventoryProducts(activeUnit.id, { page_size: 100 });
      setInventoryProducts(res?.items || []);
    } catch {
      // Fallback
    }
  }, [activeUnit]);

  const handleOpenAddItemModal = () => {
    void loadInventory();
    setItemType('SERVICE');
    setItemName('');
    setItemServiceCode('');
    setProductId('');
    setItemQuantity('1');
    setItemUnitPrice('');
    setItemModalError(null);
    setActionError(null);
    setIsItemModalOpen(true);
  };

  const handleCloseAddItemModal = () => {
    if (isSubmittingItem) return;
    setIsItemModalOpen(false);
    setItemModalError(null);
  };

  const handleProductSelect = (selectedId: string) => {
    setProductId(selectedId);
    const found = inventoryProducts.find((p) => p.id === selectedId);
    if (found) {
      setItemName(found.is_tire && found.tire_measure ? `Pneu ${found.tire_measure} ${found.name}` : found.name);
      setItemUnitPrice(formatCurrencyBRL(found.sale_price).replace('R$', '').trim());
    }
  };

  const handleAddItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit || !id) return;

    setItemModalError(null);

    if (itemType === 'PRODUCT' && !productId) {
      setItemModalError('Por favor, selecione uma peça ou pneu do estoque.');
      return;
    }
    if (!itemName.trim()) {
      setItemModalError('Informe a descrição do serviço ou peça.');
      return;
    }

    const qty = parseInt(itemQuantity, 10);
    if (isNaN(qty) || qty <= 0) {
      setItemModalError('A quantidade deve ser de no mínimo 1.');
      return;
    }

    const unitPriceNum = parseCurrencyBRLToNumber(itemUnitPrice);
    if (isNaN(unitPriceNum) || unitPriceNum < 0) {
      setItemModalError('Informe um valor unitário válido.');
      return;
    }

    setIsSubmittingItem(true);
    try {
      const payload: WorkOrderItemCreateRequest = {
        item_type: itemType,
        product_id: itemType === 'PRODUCT' ? productId : undefined,
        service_code:
          itemType === 'SERVICE' && isFiscalEnabled && itemServiceCode.trim()
            ? itemServiceCode.trim()
            : undefined,
        name: itemName.trim(),
        quantity: qty,
        unit_price: unitPriceNum.toFixed(2),
      };

      const updated = await apiClient.addWorkOrderItem(activeUnit.id, id, payload);
      setOrder(updated);
      setItemModalError(null);
      setActionError(null);
      setIsItemModalOpen(false);
      triggerHapticFeedback(40);
      setActionSuccessMessage('Item adicionado à ordem de serviço!');
    } catch (err) {
      setItemModalError(
        err instanceof ApiError ? err.message : 'Não foi possível adicionar o item.'
      );
    } finally {
      setIsSubmittingItem(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!activeUnit || !id) return;
    setActionError(null);
    try {
      const updated = await apiClient.removeWorkOrderItem(activeUnit.id, id, itemId);
      setOrder(updated);
      triggerHapticFeedback(40);
      setActionSuccessMessage('Item removido.');
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Não foi possível remover o item.'
      );
    }
  };

  const triggerStatusChange = (newStatus: WorkOrderStatus) => {
    setActionError(null);
    setPendingStatus(newStatus);
    if (newStatus === 'COMPLETED') {
      setCompletionWarrantyDays(order?.warranty_days ?? 90);
      setCompletionRevisionDays(
        order?.next_revision_days ?? (activeUnit?.slug === 'mecanica_motos' ? 90 : 0)
      );
      setCompletionRevisionNote(order?.next_revision_note ?? '');
    }
    setConfirmStatusModalOpen(true);
  };

  const handleConfirmStatusChange = async () => {
    if (!activeUnit || !id || !pendingStatus) return;
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      const updated = await apiClient.updateWorkOrderStatus(activeUnit.id, id, {
        status: pendingStatus,
        ...(pendingStatus === 'COMPLETED'
          ? {
              warranty_days: completionWarrantyDays,
              next_revision_days: completionRevisionDays,
              next_revision_note: completionRevisionNote.trim() || null,
            }
          : {}),
      });
      setOrder(updated);
      setConfirmStatusModalOpen(false);
      triggerHapticFeedback(40);
      setActionSuccessMessage(`Status atualizado para ${WORK_ORDER_STATUS_DEFINITIONS[pendingStatus].label}!`);
    } catch (err) {
      setConfirmStatusModalOpen(false);
      setActionError(
        err instanceof ApiError ? err.message : 'Não foi possível alterar o status da OS.'
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleOpenWhatsApp = () => {
    if (!order) return;
    const unitName = activeUnit?.name || 'Borracharia';
    const isCompleted = order.status === 'COMPLETED';

    const msg = isCompleted
      ? `Olá, ${order.client_name}! Aqui é da ${unitName}.\nSeu veículo ${order.vehicle_plate} já está pronto! \n\n*Ordem de Serviço #${String(order.number).padStart(4, '0')} Concluída*\n*Valor Total: ${formatCurrencyBRL(order.total_amount)}*\n\nPode vir retirar quando quiser. Ficamos à disposição!`
      : `Olá, ${order.client_name}! Aqui é da ${unitName}.\nSua Ordem de Serviço #${String(order.number).padStart(4, '0')} do veículo ${order.vehicle_plate} está com status: *${WORK_ORDER_STATUS_DEFINITIONS[order.status]?.label || order.status}*.\nValor atual: ${formatCurrencyBRL(order.total_amount)}\nQualquer dúvida estamos à disposição!`;

    setWhatsAppText(msg);
    setIsWhatsAppOpen(true);
  };

  if (isLoading) {
    return (
      <AppShell title="Ordem de Serviço" backTo="/ordens-servico" showBottomNav={false}>
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AppShell>
    );
  }

  if (!order || loadError) {
    return (
      <AppShell title="Ordem de Serviço" backTo="/ordens-servico" showBottomNav={false}>
        <div className="space-y-4">
          <AlertBanner
            variant="danger"
            message={loadError || 'Ordem de serviço não encontrada nesta unidade.'}
          />
          <Button variant="primary" fullWidth onClick={() => navigate('/ordens-servico')}>
            Voltar para a Lista de OS
          </Button>
        </div>
      </AppShell>
    );
  }

  const statusDef = WORK_ORDER_STATUS_DEFINITIONS[order.status] || {
    label: order.status,
    badgeClass: 'border-border-strong bg-surface-muted text-ink-secondary',
    icon: '●',
  };
  const ownerOrder = isOwner ? (order as WorkOrderOwnerResponse) : null;
  const formattedNumber = `#${String(order.number).padStart(4, '0')}`;

  const isClosed = order.status === 'COMPLETED' || order.status === 'CANCELED';

  return (
    <AppShell
      title={`OS ${formattedNumber} — ${order.vehicle_plate}`}
      backTo="/ordens-servico"
      showBottomNav={false}
      bottomAction={
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            size="default"
            data-testid="work-order-whatsapp-button"
            onClick={handleOpenWhatsApp}
          >
            WhatsApp
          </Button>

          {!isClosed ? (
            <Button
              type="button"
              variant="primary"
              size="default"
              data-testid="work-order-status-complete-button"
              onClick={() => triggerStatusChange('COMPLETED')}
            >
              ✓ Concluir OS
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="default"
              onClick={() => navigate('/ordens-servico')}
            >
              ← Voltar à Lista
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {actionError && (
          <AlertBanner
            variant="danger"
            message={actionError}
            onClose={() => setActionError(null)}
            testId="work-order-action-error"
          />
        )}

        {actionSuccessMessage && (
          <AlertBanner
            variant="success"
            message={actionSuccessMessage}
            onClose={() => setActionSuccessMessage(null)}
          />
        )}

        {/* Ficha Principal de Identificação */}
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span
                  data-testid="work-order-detail-number"
                  className="text-2xl font-bold text-ink-primary"
                >
                  {formattedNumber}
                </span>
                <span
                  data-testid="work-order-detail-plate"
                  className="rounded-lg border border-border-strong bg-surface-muted px-2.5 py-1 text-sm font-bold uppercase text-ink-primary"
                >
                  {order.vehicle_plate}
                </span>
              </div>

              <h1
                data-testid="work-order-detail-client"
                className="text-xl font-bold text-ink-primary mt-1"
              >
                {order.client_name}
                {order.client_phone ? ` • ${order.client_phone}` : ''}
              </h1>
              {order.vehicle_model && (
                <p className="text-sm text-ink-secondary">
                  Modelo: {order.vehicle_model}
                </p>
              )}
            </div>

            {/* Badge de Status Atual */}
            <div
              data-testid="work-order-detail-status-badge"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs-safe font-bold ${statusDef.badgeClass}`}
            >
              <span>{statusDef.icon}</span>
              <span>{statusDef.label}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-border">
            <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
              Problema Relatado:
            </span>
            <p className="text-base font-medium text-ink-primary">
              {order.description}
            </p>
          </div>
        </Card>

        {/* Máquina de Estados de 1 Toque */}
        {order.status !== 'CANCELED' && (
          <Card className="p-3 space-y-2">
            <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
              Mudar Andamento do Serviço:
            </span>
            <div className="flex flex-wrap gap-2">
              {!isClosed && order.status !== 'IN_PROGRESS' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  className="flex-1 min-w-[140px]"
                  data-testid="work-order-status-in-progress-button"
                  onClick={() => triggerStatusChange('IN_PROGRESS')}
                >
                  ▶️ Iniciar Serviço
                </Button>
              )}

              {!isClosed && order.status !== 'WAITING_PARTS' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  className="flex-1 min-w-[140px]"
                  data-testid="work-order-status-waiting-parts-button"
                  onClick={() => triggerStatusChange('WAITING_PARTS')}
                >
                  ⏸️ Aguardar Peças
                </Button>
              )}

              <Button
                type="button"
                variant="danger"
                size="default"
                className="flex-1 min-w-[140px]"
                data-testid="work-order-status-cancel-button"
                onClick={() => triggerStatusChange('CANCELED')}
              >
                × Cancelar OS
              </Button>
            </div>
          </Card>
        )}

        {/* Checklist de Entrada */}
        {order.checklist && (
          <Card className="p-4 space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink-secondary">
              Checklist de Entrada
            </h2>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="block text-xs-safe font-medium text-ink-secondary">
                  Combustível:
                </span>
                <span className="font-bold text-ink-primary">
                  {formatFuelLevel(order.checklist.fuel_level)}
                </span>
              </div>
              <div>
                <span className="block text-xs-safe font-medium text-ink-secondary">
                  Odômetro:
                </span>
                <span className="font-bold text-ink-primary">
                  {order.checklist.odometer ? `${order.checklist.odometer} km` : 'Não anotado'}
                </span>
              </div>
            </div>
            {order.checklist.notes && (
              <p className="text-xs-safe text-ink-secondary italic pt-1">
                Avarias / Notas: {order.checklist.notes}
              </p>
            )}
            {order.checklist.damage_photos && order.checklist.damage_photos.length > 0 && (
              <div
                data-testid="wo-detail-damage-photos"
                className="pt-2 space-y-1.5 border-t border-border"
              >
                <span className="block text-xs font-semibold text-ink-secondary">
                  Fotos de Entrada / Avarias ({order.checklist.damage_photos.length})
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {order.checklist.damage_photos.map((photo, idx) => (
                    <a
                      key={`wo-photo-${idx}`}
                      href={photo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block aspect-square overflow-hidden rounded-xl border border-border bg-surface-muted"
                    >
                      <img
                        src={photo}
                        alt={`Foto de entrada ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Garantia e Lembrete de Próxima Revisão (OS Concluída) */}
        {(Boolean(order.warranty_days && order.warranty_days > 0) || Boolean(order.next_revision_date)) && (
          <Card
            data-testid="wo-warranty-revision-card"
            className="p-4 space-y-2.5 border border-emerald-300/60 dark:border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-500/10"
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
              Garantia & Retorno Programado
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {order.warranty_days && order.warranty_days > 0 && (
                <div className="rounded-xl border border-border bg-surface-card p-2.5">
                  <span className="block text-[11px] text-ink-secondary">Garantia do Serviço</span>
                  <span className="font-bold text-ink-primary">
                    {order.warranty_days} dias
                    {order.warranty_expires_at
                      ? ` (até ${order.warranty_expires_at.split('-').reverse().join('/')})`
                      : ''}
                  </span>
                </div>
              )}
              {order.next_revision_date && (
                <div className="rounded-xl border border-border bg-surface-card p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-ink-secondary">Próxima Revisão</span>
                    <span className="font-bold text-ink-primary">
                      {order.next_revision_date.split('-').reverse().join('/')}
                    </span>
                    {order.next_revision_note && (
                      <span className="block text-[11px] text-ink-secondary truncate">
                        {order.next_revision_note}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="wo-revision-whatsapp-button"
                    onClick={() => {
                      const cleanPhone = (order.client_phone || '').replace(/\D/g, '');
                      const fullPhone = cleanPhone
                        ? cleanPhone.startsWith('55')
                          ? cleanPhone
                          : `55${cleanPhone}`
                        : '';
                      const revMsg = encodeURIComponent(
                        `Olá, ${order.client_name}! Aqui é da ${activeUnit?.name || 'oficina'}. ` +
                          `Passando para lembrar da revisão programada do veículo ${order.vehicle_model || ''} (${order.vehicle_plate})` +
                          `${order.next_revision_note ? ` — ${order.next_revision_note}` : ''}. Vamos agendar um horário?`
                      );
                      window.open(`https://wa.me/${fullPhone}?text=${revMsg}`, '_blank', 'noopener,noreferrer');
                    }}
                    className="min-h-[38px] shrink-0 rounded-lg bg-whatsapp px-2.5 py-1 text-[11px] font-bold text-white hover:bg-whatsapp-pressed transition-tactile active:scale-[0.96] touch-manipulation"
                  >
                    Lembrar
                  </button>
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Itens da Ordem de Serviço */}
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink-primary">
              Peças e Mão de Obra
            </h2>

            {!isClosed && (
              <Button
                type="button"
                variant="primary"
                size="default"
                data-testid="work-order-add-item-button"
                onClick={handleOpenAddItemModal}
              >
                + Adicionar Item
              </Button>
            )}
          </div>

          <div data-testid="work-order-items-list" className="space-y-2.5">
            {order.items.length === 0 ? (
              <p className="text-sm text-ink-secondary italic py-2">
                Nenhum serviço ou peça lançado nesta OS ainda.
              </p>
            ) : (
              order.items.map((it) => {
                const isService = it.item_type === 'SERVICE';
                const ownerItem = isOwner ? (it as WorkOrderItemOwnerResponse) : null;

                return (
                  <div
                    key={it.id}
                    data-testid={`work-order-item-${it.id}`}
                    className="flex items-start justify-between gap-2 p-2.5 rounded-xl border border-border bg-surface-bg"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span aria-hidden="true">{isService ? '' : ''}</span>
                        <span className="text-base font-bold text-ink-primary">
                          {it.name}
                        </span>
                      </div>
                      <p className="text-xs-safe text-ink-secondary">
                        {it.quantity}x a {formatCurrencyBRL(it.unit_price)}
                        {/* Se for OWNER e tiver custo, mostra custo unitário */}
                        {isOwner && ownerItem?.cost_price && (
                          <span className="ml-2 text-emerald-800 dark:text-emerald-300 font-bold tabular-nums">
                            (Custo: {formatCurrencyBRL(ownerItem.cost_price)})
                          </span>
                        )}
                      </p>
                      {isFiscalEnabled && isService && it.service_code && (
                        <span className="mt-1 inline-block rounded-lg border border-border bg-surface-card px-2 py-0.5 text-xs-safe font-semibold text-ink-secondary">
                          Cód. Serviço: {it.service_code}
                        </span>
                      )}
                    </div>

                    <div className="text-right flex items-center gap-2">
                      <span className="text-base font-bold text-ink-primary">
                        {formatCurrencyBRL(it.total_price)}
                      </span>

                      {!isClosed && (
                        <button
                          type="button"
                          data-testid={`work-order-item-remove-button-${it.id}`}
                          onClick={() => void handleRemoveItem(it.id)}
                          aria-label={`Remover ${it.name || 'item'}`}
                          className="min-h-[48px] min-w-[48px] flex items-center justify-center text-status-danger-text font-bold rounded-xl hover:bg-status-danger-bg transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                          title="Remover item"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Subtotais e Valor Cobrado */}
          <div className="pt-3 border-t border-border space-y-1.5 text-base">
            <div className="flex justify-between text-ink-secondary">
              <span>Mão de Obra / Serviços:</span>
              <span data-testid="work-order-subtotal-services" className="font-bold">
                {formatCurrencyBRL(order.subtotal_services)}
              </span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Peças e Pneus:</span>
              <span data-testid="work-order-subtotal-products" className="font-bold">
                {formatCurrencyBRL(order.subtotal_products)}
              </span>
            </div>
            {parseFloat(order.discount || '0') > 0 && (
              <div className="flex justify-between text-rose-600 dark:text-rose-400 font-bold tabular-nums">
                <span>Desconto concedido:</span>
                <span>- {formatCurrencyBRL(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-border-strong text-xl font-bold text-ink-primary">
              <span>Total a Cobrar:</span>
              <span data-testid="work-order-total-amount" className="text-2xl text-brand-primary dark:text-blue-300 tabular-nums">
                {formatCurrencyBRL(order.total_amount)}
              </span>
            </div>
          </div>
        </Card>

        {/* Bloco Financeiro e de Lucratividade — EXCLUSIVO PARA O DONO (OWNER) */}
        {isOwner && ownerOrder && (
          <Card
            data-testid="work-order-financial-block"
            className="p-4 space-y-2 border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-500/15"
          >
            <span className="block text-xs-safe font-bold uppercase text-emerald-900 dark:text-emerald-200 tracking-wider">
              Painel do Dono — Custos e Lucro Desta OS
            </span>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <span className="block text-xs-safe font-medium text-emerald-800 dark:text-emerald-300">
                  Custo Total das Peças:
                </span>
                <span
                  data-testid="work-order-cost-total"
                  className="text-lg font-bold text-emerald-950 dark:text-emerald-100 tabular-nums"
                >
                  {formatCurrencyBRL(ownerOrder.total_cost || '0.00')}
                </span>
              </div>
              <div>
                <span className="block text-xs-safe font-medium text-emerald-800 dark:text-emerald-300">
                  Lucro Bruto Previsto:
                </span>
                <span
                  data-testid="work-order-profit-amount"
                  className="text-xl font-bold text-emerald-900 dark:text-emerald-200 tabular-nums"
                >
                  {formatCurrencyBRL(ownerOrder.total_profit || '0.00')}
                </span>
              </div>
            </div>
          </Card>
        )}

        {/* Emissão Manual de Nota Fiscal — VISÍVEL SOMENTE QUANDO O MÓDULO FISCAL ESTIVER LIGADO */}
        {isFiscalEnabled && FiscalSectionComponent && (
          <React.Suspense fallback={<SkeletonCard />}>
            <FiscalSectionComponent workOrder={order} />
          </React.Suspense>
        )}
      </div>

      {/* Modal Adicionar Item */}
      <BottomSheetModal
        isOpen={isItemModalOpen}
        onClose={handleCloseAddItemModal}
        ariaLabelledBy="add-item-modal-title"
        preventBackdropClose={isSubmittingItem}
        testId="work-order-item-modal"
        className="max-h-[90vh] max-h-[90dvh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto space-y-4"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
          <h2 id="add-item-modal-title" className="text-xl font-bold text-ink-primary">
            Adicionar Item na OS
          </h2>
          <button
            type="button"
            onClick={handleCloseAddItemModal}
            disabled={isSubmittingItem}
            aria-label="Fechar modal"
            className="min-h-[48px] min-w-[48px] -mr-2 flex items-center justify-center rounded-xl text-ink-secondary text-2xl font-bold hover:text-ink-primary transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {itemModalError && (
          <AlertBanner
            variant="danger"
            message={itemModalError}
            onClose={() => setItemModalError(null)}
            testId="work-order-item-modal-error"
          />
        )}

        <form
          id="add-item-form"
          onSubmit={handleAddItemSubmit}
          className="space-y-4"
        >
          {/* Seletor do Tipo de Item: Serviço vs Produto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={itemType === 'SERVICE'}
              data-testid="work-order-item-type-SERVICE"
              onClick={() => {
                setItemType('SERVICE');
                setProductId('');
                setItemName('');
                setItemServiceCode('');
                setItemUnitPrice('');
                setItemModalError(null);
              }}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                itemType === 'SERVICE'
                  ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              Mão de Obra
            </button>

            <button
              type="button"
              aria-pressed={itemType === 'PRODUCT'}
              data-testid="work-order-item-type-PRODUCT"
              onClick={() => {
                setItemType('PRODUCT');
                setItemName('');
                setItemServiceCode('');
                setItemUnitPrice('');
                setItemModalError(null);
              }}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                itemType === 'PRODUCT'
                  ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              Peça do Estoque
            </button>
          </div>

          {itemType === 'PRODUCT' ? (
            <div className="space-y-1.5">
              <label
                htmlFor="wo-item-product-select"
                className="block text-lg font-semibold text-ink-primary"
              >
                Escolha a peça / pneu do estoque *
              </label>
              <select
                id="wo-item-product-select"
                data-testid="work-order-item-product-select"
                value={productId}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleProductSelect(e.target.value)}
                className="min-h-[56px] w-full rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="">Selecione uma peça ou pneu...</option>
                {inventoryProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.is_tire && p.tire_measure ? `[${p.tire_measure}] ` : ''}{p.name} — {formatCurrencyBRL(p.sale_price)} (Saldo: {p.stock_quantity})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3">
              <TextField
                label="Descrição do Serviço / Mão de Obra *"
                placeholder="Ex.: Troca de pneu, Alinhamento, Vulcanização..."
                value={itemName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setItemName(e.target.value)}
                data-testid="work-order-item-name-input"
              />

              {isFiscalEnabled && (
                <TextField
                  label="Código do Serviço (NFS-e)"
                  optionalLabel="opcional"
                  placeholder="Ex.: 14.01 (Manutenção e conserto)"
                  maxLength={20}
                  value={itemServiceCode}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setItemServiceCode(e.target.value)
                  }
                  data-testid="work-order-item-service-code-input"
                  helperText="Código municipal usado na Nota Fiscal de Serviço. Consulte seu contador."
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextField
              label="Quantidade *"
              type="number"
              min={1}
              value={itemQuantity}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setItemQuantity(e.target.value)}
              data-testid="work-order-item-quantity-input"
            />

            <MoneyInput
              label="Preço Unitário (R$) *"
              value={itemUnitPrice}
              onChange={setItemUnitPrice}
              data-testid="work-order-item-unit-price-input"
            />
          </div>

          <div className="space-y-3 pt-2">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              isLoading={isSubmittingItem}
              loadingText="Lançando item..."
              data-testid="work-order-item-submit-button"
            >
              Confirmar e Lançar Item
            </Button>
            <Button
              type="button"
              variant="secondary"
              fullWidth
              disabled={isSubmittingItem}
              onClick={handleCloseAddItemModal}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </BottomSheetModal>

      {/* Modal Conclusão com Garantia e Retorno de Revisão */}
      {pendingStatus === 'COMPLETED' ? (
        <BottomSheetModal
          isOpen={confirmStatusModalOpen}
          onClose={() => setConfirmStatusModalOpen(false)}
          title="Concluir Ordem de Serviço"
          testId="wo-complete-modal"
        >
          <div className="space-y-4">
            <p className="text-xs text-ink-secondary">
              As peças utilizadas receberão baixa automática no estoque. Defina a garantia e o lembrete de retorno (opcionais):
            </p>

            {/* Garantia */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold uppercase tracking-wide text-ink-secondary">
                Garantia (sai no recibo)
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {[
                  { days: 0, label: 'Sem' },
                  { days: 30, label: '30 dias' },
                  { days: 90, label: '90 dias' },
                  { days: 180, label: '6 meses' },
                  { days: 365, label: '1 ano' },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    data-testid={`wo-warranty-chip-${opt.days}`}
                    onClick={() => setCompletionWarrantyDays(opt.days)}
                    className={`min-h-[40px] rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-[0.96] touch-manipulation ${
                      completionWarrantyDays === opt.days
                        ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Retorno / Próxima Revisão */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold uppercase tracking-wide text-ink-secondary">
                Lembrete de Próxima Revisão
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {[
                  { days: 0, label: 'Sem' },
                  { days: 30, label: '30d' },
                  { days: 60, label: '60d' },
                  { days: 90, label: '90d' },
                  { days: 180, label: '180d' },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    data-testid={`wo-revision-chip-${opt.days}`}
                    onClick={() => setCompletionRevisionDays(opt.days)}
                    className={`min-h-[40px] rounded-xl border px-2 py-1 text-xs font-bold transition-tactile active:scale-[0.96] touch-manipulation ${
                      completionRevisionDays === opt.days
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {completionRevisionDays > 0 && (
                <input
                  type="text"
                  data-testid="wo-revision-note-input"
                  value={completionRevisionNote}
                  onChange={(e) => setCompletionRevisionNote(e.target.value)}
                  placeholder="Ex.: Troca de óleo / revisar pastilha de freio"
                  className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                />
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                fullWidth
                onClick={() => setConfirmStatusModalOpen(false)}
              >
                Voltar
              </Button>
              <Button
                type="button"
                variant="primary"
                fullWidth
                isLoading={isUpdatingStatus}
                data-testid="confirm-modal-confirm-button"
                onClick={() => void handleConfirmStatusChange()}
              >
                Sim, concluir serviço
              </Button>
            </div>
          </div>
        </BottomSheetModal>
      ) : (
        <ConfirmModal
          isOpen={confirmStatusModalOpen}
          title={pendingStatus ? `Mudar status para ${WORK_ORDER_STATUS_DEFINITIONS[pendingStatus].label}?` : ''}
          description={
            pendingStatus === 'CANCELED'
              ? 'Tem certeza de que deseja cancelar esta ordem de serviço?'
              : 'Confirma a transição de status da OS?'
          }
          confirmLabel="Confirmar transição"
          cancelLabel="Voltar"
          variant={pendingStatus === 'CANCELED' ? 'danger' : 'primary'}
          isLoading={isUpdatingStatus}
          onConfirm={() => void handleConfirmStatusChange()}
          onCancel={() => setConfirmStatusModalOpen(false)}
        />
      )}

      {/* Modal WhatsApp */}
      <WhatsAppModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        phone={order.client_phone || ''}
        clientName={order.client_name}
        messageText={whatsAppText}
      />
    </AppShell>
  );
};
