import type { FC } from 'react';

import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HistoryScreen } from './HistoryScreen';

const HistoryContentStub: FC = () => <div data-testid="history-feature-content" />;

vi.mock('@/features/history', () => ({
  HistoryContent: () => <HistoryContentStub />,
}));

describe('HistoryScreen', () => {
  it('renders page header and feature history content without a back button', () => {
    render(
      <I18nTestProvider>
        <HistoryScreen />
      </I18nTestProvider>,
    );

    expect(screen.getByRole('heading', { name: 'История матчей' })).toBeTruthy();
    expect(screen.getByText('Все ваши партии')).toBeTruthy();
    expect(screen.getByTestId('history-feature-content')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
