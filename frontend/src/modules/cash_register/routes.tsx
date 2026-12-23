import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { CashRegisterPage } from './pages/CashRegisterPage';
import { OpenCashRegisterPage } from './pages/OpenCashRegisterPage';
import { NewMovementPage } from './pages/NewMovementPage';
import { CloseCashRegisterPage } from './pages/CloseCashRegisterPage';

export const CashRegisterRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<CashRegisterPage />} />
      <Route path="/abrir" element={<OpenCashRegisterPage />} />
      <Route path="/movimentacoes/nova" element={<NewMovementPage />} />
      <Route path="/fechar" element={<CloseCashRegisterPage />} />
    </Routes>
  );
};
