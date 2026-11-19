import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { QuoteDetailPage } from './pages/QuoteDetailPage';
import { QuoteFormPage } from './pages/QuoteFormPage';
import { QuotesListPage } from './pages/QuotesListPage';

export const QuotesRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<QuotesListPage />} />
      <Route path="/novo" element={<QuoteFormPage />} />
      <Route path="/:id" element={<QuoteDetailPage />} />
    </Routes>
  );
};
