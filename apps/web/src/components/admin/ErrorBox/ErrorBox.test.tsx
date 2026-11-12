import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { render } from '@testing-library/react';
import { ErrorBox } from './ErrorBox';

setupDom();

describe('ErrorBox', () => {
  test('shows the message', () => {
    const { getByText } = render(<ErrorBox message="ERR: UNAUTHORIZED" />);

    expect(getByText('ERR: UNAUTHORIZED')).toBeInTheDocument();
  });
});
