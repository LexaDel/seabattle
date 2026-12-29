import type { TestRunnerConfig } from '@storybook/test-runner';

import { getStoryContext } from '@storybook/test-runner';
import { checkA11y, injectAxe } from 'axe-playwright';

interface ViewportSize {
  width: number;
  height: number;
}

interface ViewportOptionEntry {
  styles?: { width?: string; height?: string };
}

const DEFAULT_VIEWPORT: ViewportSize = { width: 1280, height: 720 };
const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';

function extractViewportKey(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.length > 0) {
    return raw;
  }

  if (typeof raw === 'object' && raw !== null && 'value' in raw) {
    const value = (raw as { value?: unknown }).value;
    if (typeof value === 'string' && value.length > 0) {
      return value;
    }
  }

  return null;
}

function parseDimension(value: string | undefined): number {
  if (value === undefined) {
    return Number.NaN;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : Number.NaN;
}

function resolveViewportSize(storyContext: Awaited<ReturnType<typeof getStoryContext>>): ViewportSize {
  const viewportParam = storyContext.parameters?.viewport as Record<string, unknown> | undefined;
  const storyGlobals = (storyContext as { storyGlobals?: Record<string, unknown> }).storyGlobals;
  const globals = (storyContext as { globals?: Record<string, unknown> }).globals;

  const key =
    extractViewportKey(storyGlobals?.viewport) ??
    extractViewportKey(globals?.viewport) ??
    extractViewportKey(viewportParam?.value) ??
    extractViewportKey(viewportParam?.defaultViewport);

  if (key === null) {
    return DEFAULT_VIEWPORT;
  }

  const options = viewportParam?.options as Record<string, ViewportOptionEntry> | undefined;
  const styles = options?.[key]?.styles;
  const optionWidth = parseDimension(styles?.width);
  const optionHeight = parseDimension(styles?.height);
  if (!Number.isNaN(optionWidth) && !Number.isNaN(optionHeight)) {
    return { width: optionWidth, height: optionHeight };
  }

  const match = /^(\d+)(?:px)?-(\d+)(?:px)?$/.exec(key);
  if (match) {
    const width = parseDimension(match[1]);
    const height = parseDimension(match[2]);
    if (!Number.isNaN(width) && !Number.isNaN(height)) {
      return { width, height };
    }
  }

  return DEFAULT_VIEWPORT;
}

const config: TestRunnerConfig = {
  async preVisit(page, context) {
    const storyContext = await getStoryContext(page, context);
    await page.setViewportSize(resolveViewportSize(storyContext));
    await injectAxe(page);
  },
  async postVisit(page) {
    // Story render and play have already completed before postVisit; only settle layout frames and fonts.
    await page
      .locator('#storybook-root')
      .first()
      .waitFor({ state: 'attached', timeout: 10000 })
      .catch(() => {});
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    await page.evaluate(() => document.fonts.ready);

    // Modals portal to document.body, leaving #storybook-root empty — check open dialogs explicitly.
    if ((await page.locator(DIALOG_SELECTOR).count()) > 0) {
      await checkA11y(page, DIALOG_SELECTOR, {
        detailedReport: true,
        detailedReportOptions: {
          html: true,
        },
      });
      return;
    }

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
