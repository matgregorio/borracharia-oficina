import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../../../core/layout/AppShell';
import { Button, Card, SystemIcon } from '../../../design-system';

export const OpenCashRegisterPage: React.FC = () => {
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
          Caixa em Operação Contínua
        </h2>
        <p className="text-sm text-ink-secondary">
          O caixa permanece sempre aberto para agilizar o atendimento diário. Não é necessário abrir
          manualmente antes de registrar entradas ou saídas.
        </p>
        <Button
          type="button"
          variant="primary"
          fullWidth
          data-testid="cash-continuous-back-button"
          onClick={() => navigate('/caixa', { replace: true })}
        >
          Ir para o Caixa
        </Button>
      </Card>
    </AppShell>
  );
};
