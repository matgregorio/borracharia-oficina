import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { AdjustmentFormPage } from './pages/AdjustmentFormPage';
import { InventoryListPage } from './pages/InventoryListPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductFormPage } from './pages/ProductFormPage';
import { PurchaseFormPage } from './pages/PurchaseFormPage';
import { StockMovementsPage } from './pages/StockMovementsPage';
import { SuppliersListPage } from './pages/SuppliersListPage';

export const InventoryRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<InventoryListPage />} />
      <Route path="/produtos/novo" element={<ProductFormPage />} />
      <Route path="/produtos/:id" element={<ProductDetailPage />} />
      <Route path="/produtos/:id/editar" element={<ProductFormPage />} />
      <Route path="/compras/nova" element={<PurchaseFormPage />} />
      <Route path="/ajustes/novo" element={<AdjustmentFormPage />} />
      <Route path="/fornecedores" element={<SuppliersListPage />} />
      <Route path="/movimentacoes" element={<StockMovementsPage />} />
    </Routes>
  );
};

export default InventoryRoutes;
