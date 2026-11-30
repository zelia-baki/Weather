import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

/** L'ancienne page Farm Data est intégrée à la page Farms (onglet « Data » du détail). */
const FarmDataRedirect = () => {
  const farmId = useLocation().state?.farmId;
  return <Navigate replace to={farmId ? `/farmmanager?farm=${encodeURIComponent(farmId)}&tab=data` : '/farmmanager'} />;
};

export default FarmDataRedirect;
