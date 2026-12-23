import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiError } from '../../../api/client';
import type { SupplierResponse } from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  SkeletonCard,
  TextField,
} from '../../../design-system';
import {
  buildWhatsAppLink,
  formatPhoneBR,
  isAdminOrOwner,
  triggerHapticFeedback,
} from '../../../utils/format';

export const SuppliersListPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const { activeUnit } = useUnit();

  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form de criação inline
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadSuppliers = useCallback(async () => {
    if (!activeUnit || (user && !isAdminOrOwner(user.role))) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const list = await apiClient.listInventorySuppliers(activeUnit.id, {
        include_inactive: false,
      });
      setSuppliers(list);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Não foi possível carregar os fornecedores.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, user]);

  useEffect(() => {
    if (user && !isAdminOrOwner(user.role)) return;
    void loadSuppliers();
  }, [loadSuppliers, user]);

  // Somente OWNER/SUPER_ADMIN pode acessar (após todos os hooks)
  if (user && !isAdminOrOwner(user.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setFormError(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setFormError('Informe o nome da distribuidora ou fornecedor.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiClient.createInventorySupplier(activeUnit.id, {
        name: cleanName,
        phone: phone.trim() || null,
        cpf_cnpj: cpfCnpj.trim() ? cpfCnpj.replace(/\D/g, '') : null,
        notes: notes.trim() || null,
      });

      triggerHapticFeedback(40);
      showToast('✓ Fornecedor cadastrado com sucesso!');
      setSuppliers((prev) => [created, ...prev]);
      setIsCreating(false);
      setName('');
      setPhone('');
      setCpfCnpj('');
      setNotes('');
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Não foi possível cadastrar o fornecedor.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell title="Fornecedores e Distribuidores" backTo="/estoque" showBottomNav={false}>
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Botão de Abrir Formulário de Cadastro */}
        {!isCreating && (
          <Button
            variant="primary"
            fullWidth
            data-testid="supplier-new-button"
            onClick={() => setIsCreating(true)}
          >
            + Cadastrar Novo Fornecedor
          </Button>
        )}

        {/* Formulário Inline de Cadastro de Fornecedor */}
        {isCreating && (
          <Card className="p-4 space-y-3 border border-brand-primary/50 dark:border-brand-accent/40 bg-blue-50/40 dark:bg-blue-500/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-ink-primary">
                Novo Fornecedor
              </h3>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl px-3 text-base font-bold text-ink-secondary hover:text-ink-primary transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                ✕ Fechar
              </button>
            </div>

            {formError && (
              <AlertBanner
                variant="danger"
                message={formError}
                onClose={() => setFormError(null)}
              />
            )}

            <form onSubmit={handleSaveSupplier} className="space-y-3">
              <TextField
                label="Nome do Fornecedor / Distribuidora *"
                placeholder="Ex.: Distribuidora de Pneus Brasil"
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="supplier-form-name-input"
                disabled={isSubmitting}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextField
                  label="Telefone / WhatsApp"
                  optionalLabel="opcional"
                  placeholder="Ex.: (11) 98765-4321"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  data-testid="supplier-form-phone-input"
                  disabled={isSubmitting}
                />

                <TextField
                  label="CNPJ / CPF"
                  optionalLabel="opcional"
                  placeholder="Ex.: 12.345.678/0001-90"
                  value={cpfCnpj}
                  onChange={(e) => setCpfCnpj(e.target.value)}
                  data-testid="supplier-form-cpfcnpj-input"
                  disabled={isSubmitting}
                />
              </div>

              <TextField
                label="Observações / Condições de Pagamento"
                optionalLabel="opcional"
                placeholder="Ex.: Prazo 28 dias no boleto, vendedor Carlos"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                data-testid="supplier-form-notes-input"
                disabled={isSubmitting}
              />

              <div className="grid grid-cols-2 gap-3 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsCreating(false)}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmitting}
                  loadingText="Salvando..."
                  data-testid="supplier-form-submit-button"
                >
                  Salvar
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Lista de Fornecedores */}
        <section className="space-y-3 pt-1">
          <h2 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
            Fornecedores Cadastrados ({suppliers.length})
          </h2>

          {isLoading ? (
            <div
              className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
              aria-busy="true"
            >
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : suppliers.length === 0 ? (
            <EmptyState
              icon=""
              title="Nenhum fornecedor cadastrado"
              description="Cadastre as distribuidoras de pneus e peças para facilitar compras e contatos."
              action={
                !isCreating ? (
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => setIsCreating(true)}
                  >
                    + Cadastrar primeiro fornecedor
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div
              data-testid="suppliers-list"
              className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
            >
              {suppliers.map((s) => (
                <Card
                  key={s.id}
                  data-testid={`supplier-card-${s.id}`}
                  className="p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-ink-primary">{s.name}</h3>
                      {s.cpf_cnpj && (
                        <p className="text-xs-safe text-ink-secondary">
                          CNPJ/CPF: {s.cpf_cnpj}
                        </p>
                      )}
                    </div>
                  </div>

                  {s.notes && (
                    <p className="text-base text-ink-secondary">{s.notes}</p>
                  )}

                  {s.phone && (
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-border">
                      <span className="text-base font-medium text-ink-primary">
                        {formatPhoneBR(s.phone)}
                      </span>

                      <a
                        href={buildWhatsAppLink(
                          s.phone,
                          `Olá, aqui é da oficina ${activeUnit?.name || ''}. Gostaria de fazer uma cotação de peças.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-emerald-600 dark:border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/15 px-3 py-2 text-xs-safe font-bold text-emerald-800 dark:text-emerald-200 active:bg-emerald-100 dark:active:bg-emerald-500/25 transition-tactile active:scale-[0.96] touch-manipulation"
                      >
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
