import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { SchedulesPage } from './pages/SchedulesPage';
import { NewSchedulePage } from './pages/NewSchedulePage';

export const SchedulesRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<SchedulesPage />} />
      <Route path="/novo" element={<NewSchedulePage />} />
    </Routes>
  );
};
