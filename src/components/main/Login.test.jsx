import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import Login from './Login';

vi.mock('../../axiosInstance', () => ({ default: { post: vi.fn() } }));

const signIn = (status, data) => {
  axiosInstance.post.mockRejectedValueOnce({ response: { status, data } });
  const { container } = render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(container.querySelector('input[type="email"]'), { target: { value: 'a@b.co' } });
  fireEvent.change(container.querySelector('input[type="password"]'), { target: { value: 'x' } });
  fireEvent.submit(container.querySelector('form'));
};

describe('Login errors', () => {
  it('says how long to wait after too many attempts', async () => {
    signIn(429, { msg: 'Too many sign-in attempts. Please try again in 15 minutes.' });
    expect(await screen.findByText(/try again in 15 minutes/)).toBeTruthy();
  });
  it('keeps the usual message for a wrong password', async () => {
    signIn(401, { msg: 'x' });
    expect(await screen.findByText('Incorrect email or password.')).toBeTruthy();
  });
});
