import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Pagination, RowActions, formatNumber } from './nk';

describe('formatNumber', () => {
  it('adds thousand separators', () => {
    expect(formatNumber(53787)).toBe('53,787');
    expect(formatNumber(undefined)).toBe('0');
  });
});

describe('Pagination', () => {
  const setup = (props = {}) => {
    const onPage = vi.fn();
    const onPerPage = vi.fn();
    render(<Pagination page={1000} totalPages={2152} total={53787} perPage={25} onPage={onPage} onPerPage={onPerPage} noun="farms" {...props} />);
    return { onPage, onPerPage };
  };

  it('shows the visible range and the total', () => {
    setup();
    expect(screen.getByText('24,976–25,000')).toBeInTheDocument();
    expect(screen.getByText('53,787')).toBeInTheDocument();
  });

  it('shows first, last and neighbour pages with ellipses', () => {
    setup();
    ['1', '999', '1,000', '1,001', '2,152'].forEach((p) => expect(screen.getByRole('button', { name: p })).toBeInTheDocument());
    expect(screen.getAllByText('…')).toHaveLength(2);
    expect(screen.getByRole('button', { name: '1,000' })).toHaveAttribute('aria-current', 'page');
  });

  it('goes to the previous, next and a typed page', () => {
    const { onPage } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.change(screen.getByLabelText('Go to'), { target: { value: '42' } });
    fireEvent.submit(screen.getByLabelText('Go to').closest('form'));
    expect(onPage.mock.calls.map((c) => c[0])).toEqual([999, 1001, 42]);
  });

  it('ignores a page number out of range', () => {
    const { onPage } = setup();
    fireEvent.change(screen.getByLabelText('Go to'), { target: { value: '99999' } });
    fireEvent.submit(screen.getByLabelText('Go to').closest('form'));
    expect(onPage).not.toHaveBeenCalled();
  });

  it('changes the number of rows', () => {
    const { onPerPage } = setup();
    fireEvent.change(screen.getByLabelText('Rows'), { target: { value: '50' } });
    expect(onPerPage).toHaveBeenCalledWith(50);
  });

  it('renders nothing when the list is empty', () => {
    const { container } = render(<Pagination page={1} totalPages={1} total={0} perPage={25} onPage={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('RowActions', () => {
  const setup = () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <MemoryRouter>
        <RowActions label="More actions for Cocoa"
          primary={[{ label: 'Map', to: '/mapview' }]}
          menu={[{ label: 'Edit', onClick: onEdit }, { label: 'Delete', danger: true, onClick: onDelete }]} />
      </MemoryRouter>,
    );
    return { onEdit, onDelete };
  };

  it('shows primary actions and hides the rest in a menu', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Map' })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Cocoa' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(2);
  });

  it('runs the action and closes the menu', () => {
    const { onDelete } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Cocoa' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes with Escape', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Cocoa' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
