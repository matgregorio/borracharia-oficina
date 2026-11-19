import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { ReportsPage } from './pages/ReportsPage';

export const ReportsRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<ReportsPage />} />
    </Routes>
  );
};
