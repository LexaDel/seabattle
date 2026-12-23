import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useBreakpointMock } = vi.hoisted(() => ({
  useBreakpointMock: vi.fn(),
}));

vi.mock('@/shared/lib', () => ({
  useBreakpoint: useBreakpointMock,
}));

import { Instruction } from './Instruction';

describe('Instruction', () => {
  beforeEach(() => {
    useBreakpointMock.mockReset();
  });

  it('shows desktop instruction and toggles hint', async () => {
    useBreakpointMock.mockReturnValue({ isMobile: false, isTablet: false, isDesktop: true });
    const user = userEvent.setup();
    render(<Instruction />);

    expect(screen.getByText(/С клавиатуры/)).toBeTruthy();
    expect(screen.queryByText(/Повторный тап — поворот/)).toBeNull();

    const toggle = screen.getByRole('button', { name: 'Показать инструкцию' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('placement-hint');

    await user.click(toggle);

    const opened = screen.getByRole('button', { name: 'Скрыть инструкцию' });
    expect(opened.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/С клавиатуры/).className).toContain('placement-screen__tray-hint');
  });

  it('shows mobile instruction without keyboard text', () => {
    useBreakpointMock.mockReturnValue({ isMobile: true, isTablet: false, isDesktop: false });
    render(<Instruction />);

    expect(screen.getByText(/Повторный тап — поворот/)).toBeTruthy();
    expect(screen.queryByText(/С клавиатуры/)).toBeNull();
  });

  it('shows mobile instruction on non-desktop breakpoints', () => {
    useBreakpointMock.mockReturnValue({ isMobile: false, isTablet: true, isDesktop: false });
    render(<Instruction />);

    expect(screen.getByText(/Повторный тап — поворот/)).toBeTruthy();
    expect(screen.queryByText(/С клавиатуры/)).toBeNull();
  });
});
