import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { vi } from 'vitest';
import PaymentModal from './PaymentModal';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: {} })) } }));

// Mobile Money : le provider renvoie « pending » puis ce qu'on lui demande.
const makeProvider = (answers) => {
  const queue = [...answers];
  return {
    mobileMoneyCurrencies: ['UGX'],
    startMobileMoney: vi.fn(async () => ({ ref: { txnId: 'TX-12345', phone: '256772000000' } })),
    checkMobileMoney: vi.fn(async () => queue.shift() || 'pending'),
  };
};

const open = async (provider, onSuccess = vi.fn()) => {
  render(<PaymentModal isOpen onClose={vi.fn()} title="Report" prices={{ UGX: 50000 }} defaultCurrency="UGX"
    phone="256772000000" provider={provider} onSuccess={onSuccess} />);
  fireEvent.click(screen.getByText('Mobile Money'));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Send request/ })); });
  return onSuccess;
};

const advance = async (ms) => { await act(async () => { vi.advanceTimersByTime(ms); }); };

describe('PaymentModal verification', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: false }));
  afterEach(() => vi.useRealTimers());

  it('counts down to the next check and shows the transaction ID', async () => {
    await open(makeProvider([]));
    expect(screen.getByText('Check your phone')).toBeInTheDocument();
    expect(screen.getByText('TX-12345')).toBeInTheDocument();
    expect(screen.getByText(/Checking payment status in/)).toHaveTextContent('5 seconds');
    await advance(2000);
    expect(screen.getByText(/Checking payment status in/)).toHaveTextContent('3 seconds');
  });

  it('shows each attempt and confirms when the operator says paid', async () => {
    const provider = makeProvider(['pending', 'SUCCESSFUL']);
    const onSuccess = await open(provider);
    await advance(5000);
    expect(screen.getByText(/still processing.*check 1/)).toBeInTheDocument();
    await advance(5000);
    expect(provider.checkMobileMoney).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Payment received')).toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ ref: { txnId: 'TX-12345', phone: '256772000000' } }));
  });

  it('"check now" does not wait for the countdown', async () => {
    const provider = makeProvider(['paid']);
    await open(provider);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /check now/ })); });
    expect(provider.checkMobileMoney).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Payment received')).toBeInTheDocument();
  });

  it('after the time limit, keeps the reference and lets the user check again', async () => {
    const provider = makeProvider([]);
    await open(provider);
    await advance(3 * 60 * 1000 + 5000);
    expect(screen.getByText('No confirmation yet')).toBeInTheDocument();
    expect(screen.getByText('TX-12345')).toBeInTheDocument();
    const calls = provider.checkMobileMoney.mock.calls.length;
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Check again' })); });
    expect(provider.checkMobileMoney.mock.calls.length).toBe(calls + 1);
    expect(screen.getByText('Check your phone')).toBeInTheDocument();
  });

  it('a declined payment ends on the failure screen', async () => {
    await open(makeProvider(['FAILED']));
    await advance(5000);
    expect(screen.getByText('Payment not completed')).toBeInTheDocument();
  });
});
