import { render, screen } from '@tests/test-utils';
import { describe, expect, spyOn, test } from 'bun:test';
import { ErrorBoundary } from './ErrorBoundary';

const Broken: React.FC = () => {
  throw new Error('chunk failed to load');
};

describe('ErrorBoundary', () => {
  test('renders its children when nothing fails', () => {
    render(<ErrorBoundary fallback={<p>FALLBACK</p>}>Content</ErrorBoundary>);

    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(screen.queryByText('FALLBACK')).not.toBeInTheDocument();
  });

  test('renders the fallback when a child throws', () => {
    spyOn(console, 'error').mockImplementation(() => {});

    render(
      <>
        <p>SIBLING</p>
        <ErrorBoundary fallback={<p>FALLBACK</p>}>
          <Broken />
        </ErrorBoundary>
      </>,
    );

    expect(screen.getByText('FALLBACK')).toBeInTheDocument();
    expect(screen.getByText('SIBLING')).toBeInTheDocument();
  });
});
