import { screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Sidebar from '../Sidebar';
import { renderWithProviders } from '../../../test/renderWithProviders';

const mockUseAuth = vi.hoisted(() => vi.fn());
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => mockUseAuth() }));
vi.mock('../../../api/organization', () => ({ useOrganizationLogo: () => null }));
vi.mock('../../time/TimerIndicator', () => ({ default: () => null }));
vi.mock('../OrganizationName', () => ({ default: () => null }));

function signIn(...capabilities: string[]) {
  mockUseAuth.mockReturnValue({
    currentUser: { name: 'Sam Doe', email: 'sam@pulse.io' },
    allow: (cap: string) => capabilities.includes(cap),
    logout: vi.fn(),
  });
}

const render = () => renderWithProviders(<Sidebar open onClose={() => {}} onOpenPalette={() => {}} />);
const link = (name: string) => screen.queryByRole('link', { name });

describe('Sidebar and directives', () => {
  beforeEach(() => mockUseAuth.mockReset());

  it('shows leadership the directives and notification items', () => {
    signIn('executive-read', 'directives-access');
    render();

    expect(link('Directives')).toBeInTheDocument();
    expect(link('Notifications')).toBeInTheDocument();
    expect(link('Departments')).not.toBeInTheDocument();
  });

  it('still hides notifications from a plain executive', () => {
    signIn('executive-read');
    render();

    expect(link('Directives')).not.toBeInTheDocument();
    expect(link('Notifications')).not.toBeInTheDocument();
  });

  it('shows the departments screen to the head of PMO', () => {
    signIn('any-head', 'head-of-pmo-only');
    render();

    expect(link('Directives')).toBeInTheDocument();
    expect(link('Departments')).toBeInTheDocument();
  });
});
