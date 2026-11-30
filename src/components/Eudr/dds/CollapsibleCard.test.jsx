import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
vi.mock('../SoapResponseDisplay', () => ({ default: () => null }));
import { CollapsibleCard } from './ddsViews';

beforeEach(() => localStorage.clear());

describe('Right-panel collapsible card', () => {
  it('rolls up and down on its title, and remembers it', () => {
    const { unmount } = render(<CollapsibleCard id="t" title="Where to find these codes"><p>BODY</p></CollapsibleCard>);
    const head = screen.getByRole('button', { name: /Where to find these codes/ });
    expect(head).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(head);
    expect(head).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('BODY')).not.toBeInTheDocument();
    unmount();
    render(<CollapsibleCard id="t" title="Where to find these codes"><p>BODY</p></CollapsibleCard>);
    expect(screen.queryByText('BODY')).not.toBeInTheDocument(); // mémorisé
    fireEvent.click(screen.getByRole('button', { name: /Where to find these codes/ }));
    expect(screen.getByText('BODY')).toBeInTheDocument();
  });

  it('keeps its action buttons usable when rolled up', () => {
    const onClose = vi.fn();
    render(<CollapsibleCard id="r" title="TRACES response" defaultOpen={false}
      actions={<button type="button" onClick={onClose}>Close</button>}><p>BODY</p></CollapsibleCard>);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
