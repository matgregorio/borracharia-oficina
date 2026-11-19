import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { WorkOrderDetailPage } from './pages/WorkOrderDetailPage';
import { WorkOrderFormPage } from './pages/WorkOrderFormPage';
import { WorkOrdersListPage } from './pages/WorkOrdersListPage';

export const WorkOrdersRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<WorkOrdersListPage />} />
      <Route path="/nova" element={<WorkOrderFormPage />} />
      <Route path="/:id" element={<WorkOrderDetailPage />} />
    </Routes>
  );
};
