import type { TestRunnerConfig } from '@storybook/test-runner';

import { waitForPageReady } from '@storybook/test-runner';
import { checkA11y, injectAxe } from 'axe-playwright';

const config: TestRunnerConfig = {
  async preVisit(page) {
    await injectAxe(page);
  },
  async postVisit(page) {
    await waitForPageReady(page);
    // Wait for story content to be rendered (SB 11 root).
    await page
      .locator('#storybook-root')
      .first()
      .waitFor({ state: 'attached', timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(100);

    const root = page.locator('#storybook-root');
    const hasContent = (await root.locator('*').count()) > 0;
    if (!hasContent) {
      return;
    }

    await checkA11y(page, '#storybook-root', {
      detailedReport: true,
      detailedReportOptions: {
        html: true,
      },
    });
  },
};

export default config;
