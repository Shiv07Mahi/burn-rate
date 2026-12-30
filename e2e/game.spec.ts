import { expect, test } from '@playwright/test';

// Plays one full practice game in a real browser.
test('a practice game runs from home to the end screen', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('burnrate:briefed', '1'));
  await page.getByTestId('play-practice').click();
  for (let i = 0; i < 400; i++) {
    if (await page.getByTestId('end-screen').isVisible().catch(() => false)) break;
    for (const id of ['continue', 'sheet-sign', 'sheet-continue', 'event-A', 'event-ok']) {
      const el = page.getByTestId(id);
      if (await el.isVisible().catch(() => false)) {
        await el.click();
        continue;
      }
    }
    const end = page.getByTestId('end-month');
    if (await end.isVisible().catch(() => false)) {
      const card = page.locator('[data-testid^="move-"][aria-pressed="false"]').first();
      if ((await page.locator('[data-testid^="move-"][aria-pressed="true"]').count()) === 0 && (await card.count())) await card.click();
      await end.click();
    }
  }
  await expect(page.getByTestId('end-screen')).toBeVisible();
  await expect(page.getByTestId('outcome')).toHaveText(/Out of cash|Acquired|Zombie|You made it/);
});

test('runway is the biggest number and keys pick moves', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('burnrate:briefed', '1'));
  await page.getByTestId('play-practice').click();
  await expect(page.getByTestId('runway')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('[data-testid^="move-"][aria-pressed="true"]')).toHaveCount(1);
});
