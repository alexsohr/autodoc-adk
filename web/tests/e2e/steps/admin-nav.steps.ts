import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { Then, When } from './bdd';
import { Sidebar } from '../pages/Sidebar';
import { RepoListPage } from '../pages/RepoListPage';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-3.5 — Cross-admin navigation
//
// Scenario carries `@as-developer` — the page fixture in support/auth.ts
// observes `$tags` and yields a developer-role browser context. Sidebar admin
// nav is rendered for both `admin` and `developer` roles
// (src/components/layout/Sidebar.tsx wraps the admin section in
// <RoleGate roles={['admin', 'developer']}>), so the developer fixture sees
// the same sidebar links as the default admin role.
//
// Step phrasings here intentionally differ from the PTS-1.6 placeholders in
// repo-list.steps.ts ("I click the sidebar {string} link" vs. "I click the
// {string} sidebar link") so playwright-bdd does not see them as duplicate
// definitions until both PTS pairs land.
// ─────────────────────────────────────────────────────────────────────────────

type SidebarLabel = 'System Health' | 'All Jobs' | 'Repositories';

function isSidebarLabel(s: string): s is SidebarLabel {
  return s === 'System Health' || s === 'All Jobs' || s === 'Repositories';
}

function sidebarLink(sidebar: Sidebar, label: SidebarLabel): Locator {
  switch (label) {
    case 'System Health': return sidebar.systemHealthLink;
    case 'All Jobs':      return sidebar.allJobsLink;
    case 'Repositories':  return sidebar.repositoriesLink;
  }
}

// Counter of full-page loads observed since this hook attached. Used by
// "navigation transitions are instant client-side routes" — a SPA router
// transition fires no `load` event on the main frame, only `framenavigated`
// from `history.pushState`. We attach once per page (idempotent: the page
// fixture is re-created per scenario) and read the count at the assertion.
//
// Stored on a WeakMap so the bookkeeping doesn't outlive the Page instance.
type PageLoadStats = { initialUrl: string; mainFrameLoads: number };
const PAGE_LOAD_STATS = new WeakMap<Page, PageLoadStats>();

function trackMainFrameLoads(page: Page): void {
  if (PAGE_LOAD_STATS.has(page)) return;
  const stats: PageLoadStats = { initialUrl: page.url(), mainFrameLoads: 0 };
  PAGE_LOAD_STATS.set(page, stats);
  // `load` fires on the page itself for full HTML loads. SPA route changes
  // don't trigger this. Note: the very first page.goto() before this hook
  // fires its own `load`, but we attach AFTER goto() — the count we observe
  // here is purely "loads after the initial navigation".
  page.on('load', () => {
    stats.mainFrameLoads += 1;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// PTS-3.5 — Steps
// ─────────────────────────────────────────────────────────────────────────────

When('I click the {string} sidebar link', async ({ page }, label: string) => {
  if (!isSidebarLabel(label)) {
    throw new Error(
      `Unknown sidebar link "${label}". Known: System Health, All Jobs, Repositories`,
    );
  }
  // Attach the load-count tracker on first sidebar click so subsequent clicks
  // are observed. The Given step (`I am on the AutoDoc dashboard home page`)
  // performs the initial goto(); we want only the deltas after that.
  trackMainFrameLoads(page);
  const sidebar = new Sidebar(page);
  await sidebarLink(sidebar, label).click();
});

Then('the URL becomes {string}', async ({ page }, url: string) => {
  // Match against `**${url}` so a baseURL-relative comparison works without
  // hardcoding `http://localhost:5173` here.
  await expect(page).toHaveURL(new RegExp(`${escapeRegex(url)}$`));
});

Then(
  'the {string} admin page heading is visible',
  async ({ page }, heading: string) => {
    // PTS-3.5 names the heading text directly in the scenario:
    //   - "Infrastructure Snapshot" (System Health)
    //   - "All Jobs" (All Jobs page)
    // The home page is asserted separately via `home page repository list is
    // fully restored` so we only handle the two admin headings here.
    await expect(
      page.getByRole('heading', { name: new RegExp(`^${escapeRegex(heading)}$`, 'i') }),
    ).toBeVisible();
  },
);

Then(
  'the {string} sidebar link is highlighted as active',
  async ({ page }, label: string) => {
    if (!isSidebarLabel(label)) {
      throw new Error(`Unknown sidebar link "${label}".`);
    }
    // React-Router NavLink applies aria-current="page" to the active link.
    // The Sidebar PO selectors target the same anchors.
    const sidebar = new Sidebar(page);
    await expect(sidebarLink(sidebar, label)).toHaveAttribute('aria-current', 'page');
  },
);

Then('the home page repository list is fully restored', async ({ page }) => {
  // After clicking back to Repositories, the home page should re-render with
  // its heading, subtitle (`X repositories registered ...`), and at least one
  // seed repo card. Per 00-index.md PTS-1.6 acceptance: "the full Repository
  // List Page was restored with all 3 repo cards, filter tabs, search field,
  // and pagination".
  const home = new RepoListPage(page);
  await expect(home.heading).toBeVisible();
  await expect(home.subtitle).toBeVisible();
  // Filter tab presence proves the FilterBar mounted; pagination footer
  // proves the cards grid populated (footer is conditional on totalItems > 0).
  await expect(home.filterTab('All')).toBeVisible();
  await expect(home.paginationFooter).toBeVisible();
});

Then('the navigation transitions are instant client-side routes', async ({ page }) => {
  // SPA route changes via React-Router never fire the page-level `load`
  // event. If any of the sidebar clicks had triggered a full page reload we
  // would have observed at least one increment. The hook attached on the
  // first sidebar click; subsequent sidebar transitions feed into this count.
  const stats = PAGE_LOAD_STATS.get(page);
  expect(stats, 'expected the load tracker to be attached').toBeDefined();
  expect(
    stats!.mainFrameLoads,
    `expected zero full-page loads during sidebar navigation, observed ${stats!.mainFrameLoads}`,
  ).toBe(0);
});

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
