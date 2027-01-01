// @vitest-environment jsdom
import { describe, expect, it, beforeAll } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { App } from '../src/ui/App';

beforeAll(() => {
  // jsdom lacks these browser APIs.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
  window.scrollTo = () => {};
  globalThis.fetch = (async () => new Response(JSON.stringify({ error: 'offline' }), { status: 503 })) as typeof fetch;
});

describe('UI smoke test', () => {
  it('shows the 5-step tutorial on the first page load, once', () => {
    localStorage.clear();
    const { unmount } = render(<App />);
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeTruthy();
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByTestId('briefing-next'));
    expect(screen.getByText('Pick your look')).toBeTruthy();
    fireEvent.click(screen.getByTestId('briefing-next'));
    expect(screen.queryByRole('dialog', { name: 'How to play' })).toBeNull();
    unmount();
    render(<App />);
    expect(screen.queryByRole('dialog', { name: 'How to play' })).toBeNull();
    localStorage.clear();
    document.body.innerHTML = '';
  });

  it('plays a practice game from the home screen to the end screen', async () => {
    render(<App />);
    localStorage.setItem('burnrate:briefed', '1');
    fireEvent.click(screen.getByTestId('mode-easy'));
    fireEvent.click(screen.getByTestId('practice-options'));
    fireEvent.click(screen.getByTestId('play-practice'));
    await screen.findByTestId('end-month', {}, { timeout: 10_000 });
    for (let guard = 0; guard < 400; guard++) {
      if (screen.queryByTestId('end-screen')) break;
      const click = (id: string) => {
        const el = screen.queryByTestId(id);
        if (el) {
          fireEvent.click(el);
          return true;
        }
        return false;
      };
      if (click('continue')) continue;
      if (click('ask-send') || click('sheet-sign') || click('sheet-continue')) continue;
      if (click('exit-decline')) continue;
      if (click('event-A') || click('event-ok')) continue;
      // Pick the first offered move, then end the month.
      const cards = screen.queryAllByRole('button', { pressed: false }).filter((b) => b.getAttribute('data-testid')?.startsWith('move-'));
      if (cards[0] && screen.queryAllByRole('button', { pressed: true }).filter((b) => b.getAttribute('data-testid')?.startsWith('move-')).length === 0) fireEvent.click(cards[0]);
      await act(async () => {
        fireEvent.click(screen.getByTestId('end-month'));
      });
    }
    await screen.findByTestId('end-screen');
    expect(screen.getByTestId('outcome').textContent).toMatch(/Out of cash|Acquired|Zombie|You made it|Fired/);
    expect(screen.getByTestId('share-text').textContent).toContain('Burn Rate');
  }, 60_000);
});

describe('campaign', () => {
  it('opens the map, plays level 1 to the end and shows stars', async () => {
    localStorage.clear();
    localStorage.setItem('burnrate:briefed', '1');
    document.body.innerHTML = '';
    window.location.hash = '/';
    render(<App />);
    fireEvent.click(screen.getByTestId('open-campaign'));
    await screen.findByTestId('campaign', {}, { timeout: 10_000 });
    expect(screen.getByTestId('level-title').textContent).toBe('Garage days');
    expect(screen.getByTestId('level-first_hundred').getAttribute('aria-label')).toContain('locked');
    fireEvent.click(screen.getByTestId('start-level'));
    await screen.findByTestId('goal-bar', {}, { timeout: 10_000 });
    expect(screen.getByTestId('month').textContent).toBe('Month 1 of 12');
    for (let guard = 0; guard < 200; guard++) {
      if (screen.queryByTestId('end-screen')) break;
      const click = (id: string) => {
        const el = screen.queryByTestId(id);
        if (el) { fireEvent.click(el); return true; }
        return false;
      };
      if (click('continue')) continue;
      if (click('ask-send') || click('sheet-sign') || click('sheet-continue')) continue;
      if (click('exit-decline')) continue;
      if (click('event-A') || click('event-ok')) continue;
      await act(async () => { fireEvent.click(screen.getByTestId('end-month')); });
    }
    await screen.findByTestId('end-screen');
    expect(screen.getByTestId('level-outcome').textContent).toMatch(/Level cleared|Perfect run|Goal missed/);
    const stars = JSON.parse(localStorage.getItem('burnrate:progress') ?? '{}').levels?.garage ?? 0;
    expect(screen.getByTestId('level-stars').textContent).toContain('★');
    // Doing nothing on Easy for 12 months keeps the lights on.
    expect(stars).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('next-level').textContent).toContain('First hundred');
  }, 60_000);
});
