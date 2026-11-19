import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { ReceivablesListPage } from './pages/ReceivablesListPage';
import { ReceivableDetailPage } from './pages/ReceivableDetailPage';

export const ReceivablesRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<ReceivablesListPage />} />
      <Route path="/:clientId" element={<ReceivableDetailPage />} />
    </Routes>
  );
};
