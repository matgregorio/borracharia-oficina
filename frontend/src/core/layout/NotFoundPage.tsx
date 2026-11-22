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
        icon="🧭"
        title="Página não encontrada"
        description="O endereço que você tentou abrir não existe ou foi movido. Volte para o início para continuar usando o sistema."
        action={
          <Button variant="primary" fullWidth onClick={() => navigate('/')}>
            Voltar para o Início
          </Button>
        }
      />
    </AppShell>
  );
};
