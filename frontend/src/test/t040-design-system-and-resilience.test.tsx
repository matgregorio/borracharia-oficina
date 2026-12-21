import { useState } from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  AlertBanner,
  BottomSheetModal,
  Card,
  MoneyInput,
  OfflineBanner,
  PasswordInput,
  PlateInput,
  SearchInput,
  Skeleton,
  SkeletonCard,
  SkeletonText,
  Surface3DCard,
  TextField,
  Toast,
} from '../design-system';
import { HomePage } from '../core/layout/HomePage';
import { formatCashCategory, formatCashPaymentMethod } from '../modules/cash_register/types';
import { InteractiveProfitChart, type ChartDataPoint } from '../modules/reports/components/InteractiveProfitChart';
import { ErrorBoundary } from '../core/layout/ErrorBoundary';
import { NotFoundPage } from '../core/layout/NotFoundPage';
import { AuthProvider } from '../core/auth/AuthContext';
import { UnitProvider } from '../core/units/UnitContext';
import { saveTokens } from '../api/client';
import type { TokenResponse, UnitModuleResponse, UnitResponse } from '../api/schema';
import {
  formatCurrencyBRL,
  formatPhoneBR,
  getLocalISODate,
  normalizeLicensePlate,
  parseCurrencyBRLToNumber,
  toApiDecimalString,
} from '../utils/format';

const normalizeSpaces = (text: string | null | undefined): string =>
  (text || '').replace(/\u00a0/g, ' ');

describe('T-040 — Design System, Dataviz, 3D, Resiliência e Utilitários', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.body.style.overflow = '';
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  /* -------------------------------------------------------------------------
   * 1. BottomSheetModal
   * ----------------------------------------------------------------------- */
  describe('BottomSheetModal', () => {
    it('renderiza condicionalmente, aplica atributos ARIA e trava/restaura document.body.style.overflow', () => {
      document.body.style.overflow = 'auto';
      const onClose = vi.fn();

      const { rerender, unmount } = render(
        <BottomSheetModal isOpen={false} onClose={onClose} title="Confirmar Ação">
          <p>Conteúdo oculto</p>
        </BottomSheetModal>
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(document.body.style.overflow).toBe('auto');

      rerender(
        <BottomSheetModal
          isOpen={true}
          onClose={onClose}
          ariaLabelledBy="modal-custom-title"
        >
          <h2 id="modal-custom-title">Título Customizado</h2>
          <p>Conteúdo visível</p>
        </BottomSheetModal>
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveAttribute('aria-labelledby', 'modal-custom-title');
      expect(document.body.style.overflow).toBe('hidden');

      unmount();
      expect(document.body.style.overflow).toBe('auto');
    });

    it('fecha com tecla Escape e clique no backdrop quando preventBackdropClose é false', () => {
      const onClose = vi.fn();
      render(
        <BottomSheetModal isOpen={true} onClose={onClose} title="Modal Interativo">
          <p>Corpo</p>
        </BottomSheetModal>
      );

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);

      const backdrop = document.body.querySelector('[aria-hidden="true"]');
      expect(backdrop).not.toBeNull();
      fireEvent.click(backdrop!);
      expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('impede fechamento por Escape e backdrop quando preventBackdropClose={true}', () => {
      const onClose = vi.fn();
      render(
        <BottomSheetModal
          isOpen={true}
          onClose={onClose}
          title="Modal Bloqueado"
          preventBackdropClose={true}
        >
          <p>Obrigatório confirmar</p>
        </BottomSheetModal>
      );

      fireEvent.keyDown(window, { key: 'Escape' });
      const backdrop = document.body.querySelector('[aria-hidden="true"]');
      expect(backdrop).not.toBeNull();
      fireEvent.click(backdrop!);

      expect(onClose).not.toHaveBeenCalled();
    });

    it('permite fechar por gesto de swipe-down no drag handle e bloqueia quando preventBackdropClose={true}', () => {
      const onClose = vi.fn();
      const { rerender } = render(
        <BottomSheetModal isOpen={true} onClose={onClose} title="Swipe Sheet">
          <p>Arraste para baixo</p>
        </BottomSheetModal>
      );

      const handle = screen.getByTestId('bottom-sheet-drag-handle');
      fireEvent.touchStart(handle, { touches: [{ clientY: 100 }] });
      fireEvent.touchMove(handle, { touches: [{ clientY: 220 }] });
      fireEvent.touchEnd(handle);
      expect(onClose).toHaveBeenCalledTimes(1);

      onClose.mockClear();
      rerender(
        <BottomSheetModal
          isOpen={true}
          onClose={onClose}
          title="Swipe Bloqueado"
          preventBackdropClose={true}
        >
          <p>Bloqueado</p>
        </BottomSheetModal>
      );

      const lockedHandle = screen.getByTestId('bottom-sheet-drag-handle');
      fireEvent.touchStart(lockedHandle, { touches: [{ clientY: 100 }] });
      fireEvent.touchMove(lockedHandle, { touches: [{ clientY: 240 }] });
      fireEvent.touchEnd(lockedHandle);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('move o foco para dentro do modal ao abrir e restaura o foco ao elemento anterior ao fechar', async () => {
      const user = userEvent.setup();

      const FocusHarness = () => {
        const [isOpen, setIsOpen] = useState(false);
        return (
          <div>
            <button
              type="button"
              data-testid="modal-trigger-btn"
              onClick={() => setIsOpen(true)}
            >
              Abrir Modal
            </button>
            <BottomSheetModal
              isOpen={isOpen}
              onClose={() => setIsOpen(false)}
              title="Confirmar Operação"
            >
              <button
                type="button"
                data-testid="modal-confirm-btn"
                onClick={() => setIsOpen(false)}
              >
                Confirmar
              </button>
            </BottomSheetModal>
          </div>
        );
      };

      render(<FocusHarness />);
      const triggerBtn = screen.getByTestId('modal-trigger-btn');
      triggerBtn.focus();
      expect(triggerBtn).toHaveFocus();

      await user.click(triggerBtn);
      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();

      await waitFor(() => {
        expect(dialog.contains(document.activeElement)).toBe(true);
      });

      await user.click(screen.getByTestId('modal-confirm-btn'));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(triggerBtn).toHaveFocus();
      });
    });
  });

  /* -------------------------------------------------------------------------
   * 2. Skeleton / SkeletonText / SkeletonCard
   * ----------------------------------------------------------------------- */
  describe('Skeleton, SkeletonText e SkeletonCard', () => {
    it('renderiza com aria-hidden="true", classe animate-shimmer e número de linhas configurável', () => {
      const { container: singleContainer } = render(<Skeleton />);
      const singleSkeleton = singleContainer.firstElementChild as HTMLElement;
      expect(singleSkeleton).toHaveAttribute('aria-hidden', 'true');
      expect(singleSkeleton).toHaveClass('animate-shimmer');

      const { container: textContainer } = render(<SkeletonText lines={5} />);
      const textWrapper = textContainer.firstElementChild as HTMLElement;
      expect(textWrapper).toHaveAttribute('aria-hidden', 'true');
      const shimmerLines = textWrapper.querySelectorAll('.animate-shimmer');
      expect(shimmerLines).toHaveLength(5);

      const { container: cardContainer } = render(<SkeletonCard />);
      const cardWrapper = cardContainer.firstElementChild as HTMLElement;
      expect(cardWrapper).toHaveAttribute('aria-hidden', 'true');
      expect(cardWrapper.querySelectorAll('.animate-shimmer').length).toBeGreaterThanOrEqual(4);
    });
  });

  /* -------------------------------------------------------------------------
   * 3. HomePage — Dashboard Interativo Operacional e Financeiro (sem 3D inútil)
   * ----------------------------------------------------------------------- */
  describe('HomePage — Dashboard Interativo', () => {
    it('renderiza KPIs financeiros para OWNER, alterna abas operacionais do pátio e não possui widget 3D', async () => {
      const user = userEvent.setup();
      const mockOwnerToken: TokenResponse = {
        access_token: 'owner-token',
        refresh_token: 'owner-refresh',
        token_type: 'bearer',
        expires_in: 1800,
        user: {
          id: 'u-1',
          username: 'dono1',
          full_name: 'Carlos Dono',
          role: 'OWNER',
          unit_id: null,
          is_active: true,
        },
      };
      const mockUnits: UnitResponse[] = [
        { id: 'unit-1', slug: 'borracharia', name: 'Borracharia', is_active: true },
      ];
      const mockModules: UnitModuleResponse[] = [
        { module_code: 'work_orders', name: 'OS', description: '', phase: 3, is_enabled: true, owner_only: false, depends_on: [], active_dependents: [] },
        { module_code: 'reports', name: 'Relatórios', description: '', phase: 4, is_enabled: true, owner_only: true, depends_on: [], active_dependents: [] },
      ];

      saveTokens(mockOwnerToken);
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.endsWith('/auth/me')) return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
          if (url.endsWith('/units')) return new Response(JSON.stringify(mockUnits), { status: 200 });
          if (url.includes('/modules')) return new Response(JSON.stringify(mockModules), { status: 200 });
          return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 });
        })
      );

      render(
        <MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <UnitProvider>
              <HomePage />
            </UnitProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-interactive-dashboard')).toBeInTheDocument();
      });

      // Não deve existir widget 3D
      expect(screen.queryByTestId('interactive-tire-3d-widget')).not.toBeInTheDocument();

      // KPIs financeiros do dono visíveis
      expect(screen.getByTestId('home-kpi-net-profit')).toBeInTheDocument();
      expect(screen.getByTestId('home-kpi-gross-revenue')).toBeInTheDocument();
      expect(screen.getByTestId('home-kpi-cash-register')).toBeInTheDocument();
      expect(screen.getByTestId('home-kpi-receivables')).toBeInTheDocument();

      // Alternar abas operacionais (Pátio, Concluídas, Agenda Hoje, Estoque Baixo)
      await user.click(screen.getByTestId('home-filter-completed'));
      expect(screen.getByTestId('home-filter-completed')).toHaveAttribute('aria-selected', 'true');

      await user.click(screen.getByTestId('home-filter-schedules'));
      expect(screen.getByTestId('home-filter-schedules')).toHaveAttribute('aria-selected', 'true');

      await user.click(screen.getByTestId('home-filter-low-stock'));
      expect(screen.getByTestId('home-filter-low-stock')).toHaveAttribute('aria-selected', 'true');
    });
  });

  /* -------------------------------------------------------------------------
   * 4. InteractiveProfitChart
   * ----------------------------------------------------------------------- */
  describe('InteractiveProfitChart', () => {
    const sampleData: ChartDataPoint[] = [
      { label: 'Sem 1', revenue: 1200, expense: 400, profit: 800 },
      { label: 'Sem 2', revenue: 900, expense: 1100, profit: -200 },
      { label: 'Sem 3', revenue: 2000, expense: 700, profit: 1300 },
    ];

    it('renderiza dados normais e lucro negativo e atualiza chart-scrubber-hud ao interagir', () => {
      render(<InteractiveProfitChart data={sampleData} badge="30 dias" />);

      expect(screen.getByTestId('interactive-profit-chart')).toBeInTheDocument();
      const hud = screen.getByTestId('chart-scrubber-hud');
      // Inicialmente mostra o último ponto (Sem 3)
      expect(hud).toHaveTextContent('Sem 3');
      expect(normalizeSpaces(hud.textContent)).toContain('R$ 1.300,00');

      const svg = screen.getByRole('img', { name: /Evolução Financeira/i });
      vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 360,
        bottom: 180,
        width: 360,
        height: 180,
        toJSON: () => ({}),
      });

      // Move para o meio (ponto Sem 2 com lucro negativo)
      fireEvent.mouseMove(svg, { clientX: 180 });
      expect(hud).toHaveTextContent('Sem 2');
      expect(normalizeSpaces(hud.textContent)).toContain('-R$ 200,00');

      // Move para o início (ponto Sem 1)
      fireEvent.mouseMove(svg, { clientX: 16 });
      expect(hud).toHaveTextContent('Sem 1');
      expect(normalizeSpaces(hud.textContent)).toContain('R$ 800,00');

      // Mouse leave retorna ao último ponto
      fireEvent.mouseLeave(svg);
      expect(hud).toHaveTextContent('Sem 3');
    });

    it('renderiza array vazio sem lançar erros', () => {
      render(<InteractiveProfitChart data={[]} />);
      expect(screen.getByTestId('interactive-profit-chart')).toBeInTheDocument();
      expect(screen.queryByTestId('chart-scrubber-hud')).not.toBeInTheDocument();
    });

    it('permite navegação por teclado (ArrowLeft/ArrowRight) e destaque interativo de séries na legenda', async () => {
      const user = userEvent.setup();
      render(<InteractiveProfitChart data={sampleData} />);

      const svg = screen.getByRole('img', { name: /Evolução Financeira/i });
      const hud = screen.getByTestId('chart-scrubber-hud');
      expect(hud).toHaveTextContent('Sem 3');

      fireEvent.keyDown(svg, { key: 'ArrowLeft' });
      expect(hud).toHaveTextContent('Sem 2');

      fireEvent.keyDown(svg, { key: 'ArrowRight' });
      expect(hud).toHaveTextContent('Sem 3');

      const revenueLegend = screen.getByRole('button', { name: 'Receita' });
      expect(revenueLegend).toHaveAttribute('aria-pressed', 'false');
      await user.click(revenueLegend);
      expect(revenueLegend).toHaveAttribute('aria-pressed', 'true');
    });

    it('reseta e clampa activeIndex com segurança e atualiza data-signature ao trocar dataset por outro menor', () => {
      const { rerender } = render(<InteractiveProfitChart data={sampleData} />);
      const svg = screen.getByRole('img', { name: /Evolução Financeira/i });
      const initialSignature = svg.getAttribute('data-signature');

      // Seleciona último índice (2) explicitamente via teclado
      fireEvent.keyDown(svg, { key: 'ArrowLeft' });
      fireEvent.keyDown(svg, { key: 'ArrowRight' });
      expect(screen.getByTestId('chart-scrubber-hud')).toHaveTextContent('Sem 3');

      // Troca por dataset menor (2 pontos, ex.: troca de período ou unidade)
      const smallerData: ChartDataPoint[] = [
        { label: 'Seg', revenue: 500, expense: 100, profit: 400 },
        { label: 'Ter', revenue: 750, expense: 250, profit: 500 },
      ];
      rerender(<InteractiveProfitChart data={smallerData} />);

      const hud = screen.getByTestId('chart-scrubber-hud');
      expect(hud).toHaveTextContent('Ter');
      expect(normalizeSpaces(hud.textContent)).toContain('R$ 500,00');
      expect(svg.getAttribute('data-signature')).not.toBe(initialSignature);
    });
  });

  /* -------------------------------------------------------------------------
   * 5. Fields (TextField, PasswordInput, SearchInput, PlateInput, MoneyInput)
   * ----------------------------------------------------------------------- */
  describe('Fields', () => {
    it('TextField associa label[htmlFor] ao input[id], helperText e mensagem de erro acessível', () => {
      const { rerender } = render(
        <TextField
          id="campo-nome"
          label="Nome completo"
          helperText="Digite ao menos 2 letras"
        />
      );

      const input = screen.getByLabelText('Nome completo');
      expect(input).toHaveAttribute('id', 'campo-nome');
      expect(input).toHaveAttribute('aria-invalid', 'false');
      expect(input).toHaveAttribute('aria-describedby', 'campo-nome-helper');
      expect(screen.getByText('Digite ao menos 2 letras')).toHaveAttribute('id', 'campo-nome-helper');

      rerender(
        <TextField
          id="campo-nome"
          label="Nome completo"
          helperText="Digite ao menos 2 letras"
          error="Campo obrigatório"
        />
      );

      const alert = screen.getByRole('alert');
      expect(alert).toHaveAttribute('id', 'campo-nome-error');
      expect(alert).toHaveTextContent('Campo obrigatório');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-describedby', 'campo-nome-error');
    });

    it('PasswordInput alterna visibilidade entre Mostrar e Ocultar', async () => {
      const user = userEvent.setup();
      render(<PasswordInput label="Senha" />);

      const input = screen.getByLabelText('Senha');
      expect(input).toHaveAttribute('type', 'password');

      const toggleBtn = screen.getByTestId('login-password-toggle');
      expect(toggleBtn).toHaveTextContent('Mostrar');

      await user.click(toggleBtn);
      expect(input).toHaveAttribute('type', 'text');
      expect(toggleBtn).toHaveTextContent('Ocultar');

      await user.click(toggleBtn);
      expect(input).toHaveAttribute('type', 'password');
    });

    it('SearchInput possui role="search" e botão Limpar funcional', async () => {
      const user = userEvent.setup();
      const onClear = vi.fn();

      const ControlledSearch = () => {
        const [val, setVal] = useState('Gol');
        return (
          <SearchInput
            label="Buscar veículo"
            value={val}
            onChange={setVal}
            onClear={onClear}
            inputTestId="search-field"
            clearTestId="search-clear-btn"
          />
        );
      };

      render(<ControlledSearch />);

      expect(screen.getByRole('search')).toBeInTheDocument();
      const input = screen.getByTestId('search-field');
      expect(input).toHaveValue('Gol');

      const clearBtn = screen.getByTestId('search-clear-btn');
      expect(clearBtn).toHaveAttribute('aria-label', 'Limpar busca');

      await user.click(clearBtn);
      expect(input).toHaveValue('');
      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('PlateInput normaliza placa digitada para maiúsculas sem hífen', async () => {
      const user = userEvent.setup();
      const ControlledPlate = () => {
        const [plate, setPlate] = useState('');
        return <PlateInput label="Placa" value={plate} onChange={setPlate} />;
      };

      render(<ControlledPlate />);
      const input = screen.getByLabelText('Placa');
      await user.type(input, 'abc-1d23');
      expect(input).toHaveValue('ABC1D23');
    });

    it('MoneyInput preenche valor ao clicar nos quickChips', async () => {
      const user = userEvent.setup();
      const ControlledMoney = () => {
        const [amount, setAmount] = useState('');
        return (
          <MoneyInput
            label="Valor"
            value={amount}
            onChange={setAmount}
            quickChips={[
              { label: 'R$ 50', value: '50,00', testId: 'chip-50' },
              { label: 'R$ 100', value: '100,00', testId: 'chip-100' },
            ]}
          />
        );
      };

      render(<ControlledMoney />);
      await user.click(screen.getByTestId('chip-100'));
      expect(screen.getByLabelText('Valor')).toHaveValue('100,00');
    });
  });

  /* -------------------------------------------------------------------------
   * 6. Card interactive
   * ----------------------------------------------------------------------- */
  describe('Card interactive', () => {
    it('suporta navegação por teclado (Enter e Space), role="button" e tabIndex={0}', () => {
      const onClick = vi.fn();
      render(
        <Card interactive onClick={onClick} data-testid="interactive-card">
          Abrir OS #42
        </Card>
      );

      const card = screen.getByTestId('interactive-card');
      expect(card).toHaveAttribute('role', 'button');
      expect(card).toHaveAttribute('tabIndex', '0');

      fireEvent.keyDown(card, { key: 'Enter' });
      fireEvent.keyDown(card, { key: ' ' });
      expect(onClick).toHaveBeenCalledTimes(2);
    });
  });

  /* -------------------------------------------------------------------------
   * 7. Feedback (OfflineBanner, Toast, AlertBanner)
   * ----------------------------------------------------------------------- */
  describe('Feedback', () => {
    it('OfflineBanner reage aos eventos offline e online da janela', () => {
      render(<OfflineBanner />);
      expect(screen.queryByTestId('offline-indicator-banner')).not.toBeInTheDocument();

      fireEvent(window, new Event('offline'));
      expect(screen.getByTestId('offline-indicator-banner')).toBeInTheDocument();

      fireEvent(window, new Event('online'));
      expect(screen.queryByTestId('offline-indicator-banner')).not.toBeInTheDocument();
      expect(screen.getByTestId('online-restored-toast')).toBeInTheDocument();
    });

    it('Toast e AlertBanner possuem botões de fechar com aria-label acessíveis', async () => {
      const user = userEvent.setup();
      const onDismiss = vi.fn();
      const onCloseAlert = vi.fn();

      render(
        <>
          <Toast message="Salvo com sucesso!" onDismiss={onDismiss} />
          <AlertBanner
            variant="warning"
            message="Atenção ao estoque mínimo"
            onClose={onCloseAlert}
          />
        </>
      );

      const dismissToastBtn = screen.getByRole('button', { name: 'Fechar notificação' });
      await user.click(dismissToastBtn);
      expect(onDismiss).toHaveBeenCalledTimes(1);

      const closeAlertBtn = screen.getByRole('button', { name: 'Fechar aviso' });
      await user.click(closeAlertBtn);
      expect(onCloseAlert).toHaveBeenCalledTimes(1);
    });

    it('Toast usa posicionamento inferior não-bloqueante (classes bottom- em vez de top-)', () => {
      render(<Toast message="Unidade alterada para Motos" onDismiss={vi.fn()} />);

      const toast = screen.getByTestId('toast-notification');
      expect(toast.className).toMatch(/\bbottom-/);
      expect(toast.className).not.toMatch(/\btop-/);
      expect(toast.className).toContain('pointer-events-none');
    });
  });

  /* -------------------------------------------------------------------------
   * 8. ErrorBoundary
   * ----------------------------------------------------------------------- */
  describe('ErrorBoundary', () => {
    it('renderiza fallback com data-testid="error-boundary-fallback" quando filho lança erro', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const BrokenComponent = () => {
        throw new Error('Falha simulada de renderização');
      };

      try {
        render(
          <ErrorBoundary>
            <BrokenComponent />
          </ErrorBoundary>
        );

        const fallback = screen.getByTestId('error-boundary-fallback');
        expect(fallback).toBeInTheDocument();
        expect(fallback).toHaveTextContent('Algo deu errado nesta tela');
        expect(screen.getByTestId('error-boundary-reload-button')).toBeInTheDocument();
        expect(screen.getByTestId('error-boundary-home-button')).toBeInTheDocument();
      } finally {
        consoleSpy.mockRestore();
      }
    });
  });

  /* -------------------------------------------------------------------------
   * 9. NotFoundPage
   * ----------------------------------------------------------------------- */
  describe('NotFoundPage', () => {
    it('renderiza not-found-screen com botão Voltar para o Início', async () => {
      const mockUnits: UnitResponse[] = [
        {
          id: '11111111-1111-1111-1111-111111111111',
          slug: 'borracharia',
          name: 'Borracharia',
          phone: '11999990000',
          address: 'Rua A, 10',
          is_active: true,
        },
      ];
      const mockOwnerToken: TokenResponse = {
        access_token: 'owner-token',
        refresh_token: 'owner-refresh',
        token_type: 'bearer',
        expires_in: 1800,
        user: {
          id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          username: 'roberto',
          full_name: 'Roberto Silva',
          role: 'OWNER',
          unit_id: null,
          is_active: true,
        },
      };
      const mockModules: UnitModuleResponse[] = [];

      saveTokens(mockOwnerToken);
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.endsWith('/auth/me')) {
            return new Response(JSON.stringify(mockOwnerToken.user), { status: 200 });
          }
          if (url.endsWith('/units')) {
            return new Response(JSON.stringify(mockUnits), { status: 200 });
          }
          if (url.includes('/modules')) {
            return new Response(JSON.stringify(mockModules), { status: 200 });
          }
          return new Response(JSON.stringify({}), { status: 200 });
        })
      );

      render(
        <MemoryRouter
          initialEntries={['/rota-inexistente']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AuthProvider>
            <UnitProvider>
              <NotFoundPage />
            </UnitProvider>
          </AuthProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByTestId('not-found-screen')).toBeInTheDocument();
        expect(screen.getByTestId('unit-active-badge')).toHaveTextContent('Borracharia');
      });
      expect(screen.getByRole('button', { name: 'Voltar para o Início' })).toBeInTheDocument();
    });
  });

  /* -------------------------------------------------------------------------
   * 10. utils/format.ts
   * ----------------------------------------------------------------------- */
  describe('utils/format.ts', () => {
    it('formatCurrencyBRL e parseCurrencyBRLToNumber lidam com formatos BR, US e nulos', () => {
      expect(normalizeSpaces(formatCurrencyBRL('1.200,00'))).toBe('R$ 1.200,00');
      expect(normalizeSpaces(formatCurrencyBRL('250.50'))).toBe('R$ 250,50');
      expect(normalizeSpaces(formatCurrencyBRL(null))).toBe('R$ 0,00');

      expect(parseCurrencyBRLToNumber('1.200,50')).toBe(1200.5);
      expect(parseCurrencyBRLToNumber('250.50')).toBe(250.5);
      expect(parseCurrencyBRLToNumber(null)).toBe(0);
    });

    it('toApiDecimalString sanitiza NaN, negativos e vírgula BR', () => {
      expect(toApiDecimalString(Number.NaN)).toBe('0.00');
      expect(toApiDecimalString(-25)).toBe('0.00');
      expect(toApiDecimalString('-15,50')).toBe('0.00');
      expect(toApiDecimalString('1.250,75')).toBe('1250.75');
      expect(toApiDecimalString(null)).toBe('0.00');
    });

    it('getLocalISODate, formatPhoneBR e normalizeLicensePlate formatam corretamente', () => {
      const localDate = new Date(2026, 10, 5, 23, 50, 0); // 05/11/2026 hora local
      expect(getLocalISODate(localDate)).toBe('2026-11-05');

      expect(formatPhoneBR('11999998888')).toBe('(11) 99999-8888');
      expect(formatPhoneBR('1133334444')).toBe('(11) 3333-4444');
      expect(formatPhoneBR(null)).toBe('');

      expect(normalizeLicensePlate('abc-1d23')).toBe('ABC1D23');
      expect(normalizeLicensePlate('xy z 987654321')).toBe('XYZ9876543');
    });

    it('formatCashCategory e formatCashPaymentMethod traduzem enums crus para PT-BR preservando textos livres', () => {
      expect(formatCashCategory('SERVICE_PAYMENT', true).label).toBe('Pagamento de Serviço');
      expect(formatCashCategory('RECEIVABLE_PAYMENT', true).label).toBe('Recebimento de Fiado');
      expect(formatCashCategory('EXPENSE', false).label).toBe('Despesa Operacional');
      expect(formatCashCategory('Conserto de Pneu', true).label).toBe('Conserto de Pneu');

      expect(formatCashPaymentMethod('CASH')).toBe('Dinheiro');
      expect(formatCashPaymentMethod('PIX')).toBe('Pix');
      expect(formatCashPaymentMethod('DEBIT_CARD')).toBe('Cartão Débito');
      expect(formatCashPaymentMethod('CREDIT_CARD')).toBe('Cartão Crédito');
    });
  });

  /* -------------------------------------------------------------------------
   * 11. Surface3DCard (3D GPU-only com acessibilidade por teclado)
   * ----------------------------------------------------------------------- */
  describe('Surface3DCard', () => {
    it('suporta modo interativo acessível via teclado (Enter e Space)', () => {
      const onClick = vi.fn();
      render(
        <Surface3DCard interactive onClick={onClick} glowTone="emerald" data-testid="surface-3d-kpi">
          <span>Lucro Líquido</span>
        </Surface3DCard>
      );

      const card = screen.getByTestId('surface-3d-kpi');
      expect(card).toHaveAttribute('role', 'button');
      expect(card).toHaveAttribute('tabIndex', '0');

      fireEvent.keyDown(card, { key: 'Enter' });
      fireEvent.keyDown(card, { key: ' ' });
      expect(onClick).toHaveBeenCalledTimes(2);
    });
  });
});
