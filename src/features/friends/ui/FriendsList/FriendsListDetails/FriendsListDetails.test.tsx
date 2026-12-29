import { I18nTestProvider } from '@/test/authTestUtils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FriendsListDetails } from './index';

describe('FriendsListDetails', () => {
  it('renders full displayName title and text online status', () => {
    render(
      <I18nTestProvider>
        <FriendsListDetails displayName="ОченьДлинноеИмяИгрока" online />
      </I18nTestProvider>,
    );
    expect(screen.getByText('ОченьДлинноеИмяИгрока').getAttribute('title')).toBe('ОченьДлинноеИмяИгрока');
    expect(screen.getByText('В сети')).toBeTruthy();
  });

  it('renders offline text status without relying only on dot color', () => {
    render(
      <I18nTestProvider>
        <FriendsListDetails displayName="Боцман" online={false} />
      </I18nTestProvider>,
    );
    expect(screen.getByText('Не в сети')).toBeTruthy();
  });
});
