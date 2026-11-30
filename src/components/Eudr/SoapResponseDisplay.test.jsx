import React from 'react';
import { render, screen } from '@testing-library/react';
vi.mock('./DueDiligenceStatement', () => ({ default: () => null }));
vi.mock('../Guest/utils/pdfUtils.js', () => ({ generatePdfBlob: vi.fn() }));
import SoapResponseDisplay from './SoapResponseDisplay';

describe('TRACES response', () => {
  it('shows only the fields TRACES returned (no "Invalid Date", no empty operator)', () => {
    render(<SoapResponseDisplay data={{ referenceNumber: '26UGCF', verificationCode: 'MBRK', status: 'AVAILABLE', date: '2026-10-28T10:00:00Z', operator: {} }} />);
    expect(screen.getByText('26UGCF')).toBeInTheDocument();
    expect(screen.getByText('MBRK')).toBeInTheDocument();
    expect(screen.queryByText(/Invalid Date/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Operator:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Activity Type:/)).not.toBeInTheDocument();
    expect(screen.getByText(/Status Date:/)).toBeInTheDocument();
  });

  it('shows the TRACES error and its hint', () => {
    render(<SoapResponseDisplay data={{ error: { error: 'This is not a DDS identifier.', detail: '36 characters' } }} />);
    expect(screen.getByText('This is not a DDS identifier.')).toBeInTheDocument();
    expect(screen.getByText('36 characters')).toBeInTheDocument();
  });
});

describe('TRACES response after a retract', () => {
  it('says the statement was withdrawn instead of only showing the JSON', () => {
    render(<SoapResponseDisplay data={{ status: 200, ddsStatus: 'WITHDRAWN', response: '<xml/>' }} />);
    expect(screen.getByText(/Statement withdrawn from TRACES \(status: WITHDRAWN\)/)).toBeInTheDocument();
  });
});
