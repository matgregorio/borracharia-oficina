import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../../../core/layout/AppShell';
import { Button, Card, SystemIcon } from '../../../design-system';

export const CloseCashRegisterPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <AppShell title="Caixa Sempre Aberto" backTo="/caixa" showBottomNav={false}>
      <Card className="p-6 text-center space-y-4">
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          aria-hidden="true"
        >
          <SystemIcon name="cash_register" className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-ink-primary tracking-tight">
          Fechamento Desativado
        </h2>
        <p className="text-sm text-ink-secondary">
          O caixa opera de forma contínua (sempre aberto). Todas as entradas, saídas e sangrias ficam
          registradas diretamente no extrato.
        </p>
        <Button
          type="button"
          variant="primary"
          fullWidth
          data-testid="cash-continuous-back-button"
          onClick={() => navigate('/caixa', { replace: true })}
        >
          Voltar para o Caixa
        </Button>
      </Card>
    </AppShell>
  );
};
