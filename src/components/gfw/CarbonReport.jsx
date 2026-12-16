/**
 * CarbonReport.jsx  (FARM)
 * ─────────────────────────────────────────────────────────────────────────
 * Affiche directement le PDF généré par le backend
 * (GET /api/gfw/farm/<id>/carbon-pdf, ReportLab) — ce que l'utilisateur voit
 * est exactement ce qu'il télécharge.
 */
import React from 'react';
import useReportEntityId from '../../hooks/useReportEntityId';
import axiosInstance from '../../axiosInstance';
import BackendPdfPanel from './BackendPdfPanel.jsx';
import { PAID } from '../Payment/paidFeatures';

const CarbonReport = ({ farmId: farmIdProp } = {}) => {
  const farmId = useReportEntityId('farmId', 'WAK0001', farmIdProp);

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '16px 16px 60px' }}>
      <BackendPdfPanel
        fetchPdf={() => axiosInstance.get(`/api/gfw/farm/${farmId}/carbon-pdf`, { responseType: 'blob' })}
        storeKey={`carbon-farm-${farmId}`}
        filename={`Carbon_Farm_Report_${farmId}.pdf`}
        title="Farmland Carbon Report"
        waitingLabel="Generating your carbon report…"
        feature={PAID.CARBON_REPORT}
        paywall={{
          title: 'Farmland Carbon Report',
          description: `Carbon stored and exchanged on farm ${farmId}, as a PDF ready to share.`,
          perks: ['Carbon stock above and below ground, and in the soil', 'Yearly emissions, absorption and net balance in CO₂e', 'PDF you can download and share'],
          action: 'Generate the report',
        }}
      />
    </div>
  );
};

export default CarbonReport;
