import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StampWorkspace from './StampWorkspace';

const STEPS = ['Farms', 'Product', 'Transaction', 'Store'];

const renderIt = (props = {}) => render(
  <MemoryRouter>
    <StampWorkspace type="export" title="Export stamps" stepNames={STEPS} currentStep={2}
      onStep={vi.fn()} preview={<p>RECEIPT</p>} {...props}>
      <p>FORM</p>
    </StampWorkspace>
  </MemoryRouter>,
);

beforeEach(() => localStorage.clear());

describe('StampWorkspace (Digital Trace pages)', () => {
  it('shows the form, the receipt preview and the four stamp types', () => {
    renderIt();
    expect(screen.getByText('FORM')).toBeInTheDocument();
    expect(screen.getByText('RECEIPT')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Stamp type' });
    expect(nav.querySelectorAll('a')).toHaveLength(4);
    expect(screen.getByRole('link', { name: /Export/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Fertilizer/ })).toHaveAttribute('href', '/qrfertilizer');
  });

  it('lets you go back to a finished step only', () => {
    const onStep = vi.fn();
    renderIt({ onStep });
    fireEvent.click(screen.getByRole('button', { name: /Product/ }));
    expect(onStep).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: /Store/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Transaction/ })).toHaveAttribute('aria-current', 'step');
  });

  it('collapses both side panels to icons and remembers it', () => {
    const { unmount } = renderIt({ hasReceipt: true });
    fireEvent.click(screen.getByRole('button', { name: /Hide the panel/ }));
    fireEvent.click(screen.getByRole('button', { name: /Hide the preview/ }));
    expect(screen.queryByText('RECEIPT')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Receipt ready — show it' })).toBeInTheDocument();
    unmount();
    renderIt();
    expect(screen.getByRole('button', { name: 'Show the panel' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show the receipt preview' }));
    expect(screen.getByText('RECEIPT')).toBeInTheDocument();
  });
});
