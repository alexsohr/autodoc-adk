import { expect } from '@playwright/test';
import { Given, Then, When } from './bdd';
import { WorkspacePage, type TabName } from '../pages/WorkspacePage';
import { resolveSeedRepo } from '../support/seed-data';

type MetricCardName = 'Doc Pages' | 'Avg Quality' | 'Scopes' | 'Last Generated';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-2.1 — Implemented steps
// ─────────────────────────────────────────────────────────────────────────────

Given(
  'I open the {string} repository workspace',
  async ({ page }, symbolic: string) => {
    const seed = resolveSeedRepo(symbolic);
    const ws = new WorkspacePage(page);
    await ws.goto(seed.id);
  },
);

Then('the URL path matches the repository workspace pattern', async ({ page }) => {
  // /repos/{uuid} — accept any non-empty path segment after /repos/.
  await expect(page).toHaveURL(/\/repos\/[^/]+\/?$/);
});

Then(
  'the breadcrumb shows {string} and the {string} repository name',
  async ({ page }, prefix: string, symbolic: string) => {
    const seed = resolveSeedRepo(symbolic);
    const ws = new WorkspacePage(page);
    await expect(ws.breadcrumb).toContainText(prefix);
    await expect(ws.breadcrumb).toContainText(seed.name);
  },
);

Then(
  'the {string} overview metric card is visible',
  async ({ page }, name: string) => {
    const ws = new WorkspacePage(page);
    await expect(ws.metricCard(name as MetricCardName)).toBeVisible();
  },
);

Then('the {string} button is visible', async ({ page }, label: string) => {
  // Currently only used for the "Run Full Generation" workspace header CTA.
  // If a future scenario needs other named buttons, broaden the lookup
  // (e.g. via a switch on `label`) rather than overload this step.
  if (label !== 'Run Full Generation') {
    throw new Error(
      `Step "the {string} button is visible" only supports "Run Full Generation" today; got "${label}".`,
    );
  }
  const ws = new WorkspacePage(page);
  await expect(ws.runFullGenButton).toBeVisible();
});

Then('the Overview Current Job card is visible', async ({ page }) => {
  const ws = new WorkspacePage(page);
  await expect(ws.currentJobCard).toBeVisible();
});

Then('the Overview Repository Info panel is visible', async ({ page }) => {
  const ws = new WorkspacePage(page);
  await expect(ws.repoInfoPanel).toBeVisible();
});

Then('the Overview Recent Activity panel is visible', async ({ page }) => {
  const ws = new WorkspacePage(page);
  await expect(ws.recentActivityPanel).toBeVisible();
});

Then('the Overview Scope Breakdown table is visible', async ({ page }) => {
  const ws = new WorkspacePage(page);
  await expect(ws.scopeBreakdownTable).toBeVisible();
});

Then('the workspace {string} tab is visible', async ({ page }, name: string) => {
  const ws = new WorkspacePage(page);
  await expect(ws.tab(name as TabName)).toBeVisible();
});

// ─────────────────────────────────────────────────────────────────────────────
// PTS-2.2 — Tab navigation preserves repo context
// ─────────────────────────────────────────────────────────────────────────────

When('I click the workspace {string} tab', async ({ page }, name: string) => {
  const ws = new WorkspacePage(page);
  await ws.clickTab(name as TabName);
});

Then(
  'the URL path corresponds to the {string} workspace tab',
  async ({ page }, name: string) => {
    const ws = new WorkspacePage(page);
    await expect(page).toHaveURL(ws.urlPattern(name as TabName));
  },
);

Then(
  'the workspace {string} tab is marked active',
  async ({ page }, name: string) => {
    const ws = new WorkspacePage(page);
    // React Router NavLink sets aria-current="page" on the active link.
    await expect(ws.tab(name as TabName)).toHaveAttribute('aria-current', 'page');
  },
);

Then('the {string} tab content is rendered', async ({ page }, name: string) => {
  const ws = new WorkspacePage(page);
  await expect(ws.tabContent(name as TabName)).toBeVisible();
});

Then(
  'the breadcrumb still shows the {string} repository name',
  async ({ page }, symbolic: string) => {
    const seed = resolveSeedRepo(symbolic);
    const ws = new WorkspacePage(page);
    await expect(ws.breadcrumb).toContainText(seed.name);
  },
);

Then('the {string} button is still visible', async ({ page }, label: string) => {
  if (label !== 'Run Full Generation') {
    throw new Error(
      `Step "the {string} button is still visible" only supports "Run Full Generation" today; got "${label}".`,
    );
  }
  const ws = new WorkspacePage(page);
  await expect(ws.runFullGenButton).toBeVisible();
});

Then(
  'the workspace header still shows the {string} repository name and status',
  async ({ page }, symbolic: string) => {
    const seed = resolveSeedRepo(symbolic);
    const ws = new WorkspacePage(page);
    await expect(ws.header).toContainText(seed.name);
    await expect(ws.headerStatusBadge).toBeVisible();
  },
);
