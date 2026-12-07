import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockFetch, renderWithProviders } from '../test/render';
import { LoginPage } from './LoginPage';

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), 'buyer@shoplab.dev');
  await user.type(screen.getByLabelText('Password'), 'secret123');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  it('shows the API error when login fails', async () => {
    mockFetch({}); // every call answers 404 "Not found"
    renderWithProviders(<LoginPage />);
    await fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Not found');
  });

  it('disables submit while the request is pending', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    renderWithProviders(<LoginPage />);
    await fillAndSubmit();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
  });

  it('switches to sign-up and asks for a name', async () => {
    renderWithProviders(<LoginPage />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
  });
});
