import { render, screen } from '@tests/test-utils';
import { afterEach, describe, expect, test } from 'bun:test';
import { StatusBar } from './StatusBar';

afterEach(() => {
  window.localStorage.clear();
});

describe('StatusBar', () => {
  test('shows the system status and memory', async () => {
    render(<StatusBar />, { route: '/about' });

    expect(await screen.findByText('/// SYSTEM_READY')).toBeInTheDocument();
    expect(screen.getByText(/^MEM: /)).toBeInTheDocument();
  });

  test('no longer shows the fixed memory label', async () => {
    render(<StatusBar />, { route: '/about' });

    await screen.findByText('/// SYSTEM_READY');

    expect(screen.queryByText('MEM: 64KB')).toBeNull();
  });

  test('offers the scroll animations switch on Home', async () => {
    render(<StatusBar />, { route: '/' });

    expect(await screen.findByRole('button', { name: 'Scroll animations' })).toBeInTheDocument();
  });

  test('offers the full view switch on every page', async () => {
    render(<StatusBar />, { route: '/projects' });

    expect(await screen.findByRole('button', { name: 'Full view' })).toBeInTheDocument();
  });

  test('hides the scroll animations switch on other pages', async () => {
    render(<StatusBar />, { route: '/projects' });

    await screen.findByText(/^MEM: /);

    expect(screen.queryByRole('button', { name: 'Scroll animations' })).toBeNull();
  });
});
