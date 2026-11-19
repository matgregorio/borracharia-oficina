import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { FiscalConfigPage } from './pages/FiscalConfigPage';
import { FiscalDocumentsPage } from './pages/FiscalDocumentsPage';

export const FiscalRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<FiscalDocumentsPage />} />
      <Route path="/:id" element={<FiscalDocumentsPage />} />
      <Route path="/configuracoes" element={<FiscalConfigPage />} />
    </Routes>
  );
};
