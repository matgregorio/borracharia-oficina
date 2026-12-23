import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState } from '../../design-system';
import { AppShell } from './AppShell';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <AppShell title="Página não encontrada" backTo="/" showBottomNav={true}>
      <EmptyState
        testId="not-found-screen"
        icon="info"
        title="Página não encontrada"
        description="O endereço solicitado não existe ou foi movido. Retorne ao painel principal para continuar."
        action={
          <Button variant="primary" size="default" onClick={() => navigate('/')}>
            Voltar para o Início
          </Button>
        }
      />
    </AppShell>
  );
};
