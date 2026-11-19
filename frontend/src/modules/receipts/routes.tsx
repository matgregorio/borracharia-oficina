import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { WorkOrderReceiptPage } from './pages/WorkOrderReceiptPage';
import { ReceivablePaymentReceiptPage } from './pages/ReceivablePaymentReceiptPage';

export const ReceiptsRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/os/:id" element={<WorkOrderReceiptPage />} />
      <Route path="/pagamentos/:id" element={<ReceivablePaymentReceiptPage />} />
      <Route path="/fiado/:id" element={<ReceivablePaymentReceiptPage />} />
    </Routes>
  );
};
