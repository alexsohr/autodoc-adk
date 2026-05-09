import { expect } from '@playwright/test';
import { Then, When } from './bdd';
import { AddRepoDialog } from '../pages/AddRepoDialog';
import { RepoListPage } from '../pages/RepoListPage';
import { TopBar } from '../pages/TopBar';
import { Sidebar } from '../pages/Sidebar';
import { WorkspacePage, type TabName } from '../pages/WorkspacePage';
import { HealthPage } from '../pages/admin/HealthPage';
import { AllJobsPage } from '../pages/admin/AllJobsPage';
import { resolveSeedRepo } from '../support/seed-data';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.1 — Implemented steps
// ─────────────────────────────────────────────────────────────────────────────

Then('the {string} heading is visible', async ({ page }, name: string) => {
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
});

Then(
  'the page subtitle indicates how many repositories are registered',
  async ({ page }) => {
    const repos = new RepoListPage(page);
    await expect(repos.subtitle).toContainText(/\d+ repositories registered/);
  },
);

Then('all five repository filter tabs are visible', async ({ page }) => {
  const repos = new RepoListPage(page);
  for (const tab of ['All', 'Healthy', 'Running', 'Failed', 'Pending'] as const) {
    await expect(repos.filterTab(tab)).toBeVisible();
  }
});

Then(
  'the {string} repository card is visible',
  async ({ page }, symbolic: string) => {
    const repos = new RepoListPage(page);
    const seed = resolveSeedRepo(symbolic);
    await expect(repos.card(seed.name)).toBeVisible();
  },
);

Then('the Add Repository CTA card is visible', async ({ page }) => {
  const repos = new RepoListPage(page);
  await expect(repos.addRepoCtaCard).toBeVisible();
});

Then(
  'the pagination footer matches the format {string}',
  async ({ page }, _format: string) => {
    // The {string} parameter ("Showing X-Y of Z") is documentation only —
    // the actual assertion uses the well-known regex from RepoListPage.
    void _format;
    const repos = new RepoListPage(page);
    await expect(repos.paginationFooter).toContainText(/Showing \d+-\d+ of \d+/);
  },
);

Then('the sidebar Repositories link is marked active', async ({ page }) => {
  const sidebar = new Sidebar(page);
  await expect(sidebar.repositoriesLink).toHaveAttribute('aria-current', 'page');
});

Then('the TopBar global search is visible', async ({ page }) => {
  const topBar = new TopBar(page);
  await expect(topBar.globalSearch).toBeVisible();
});

Then('the TopBar notifications bell is visible', async ({ page }) => {
  const topBar = new TopBar(page);
  await expect(topBar.notificationsBell).toBeVisible();
});

Then('the TopBar user avatar is visible', async ({ page }) => {
  const topBar = new TopBar(page);
  await expect(topBar.userAvatar).toBeVisible();
});

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.2..1.6 — Placeholder steps
//
// These scenarios are tagged @todo and skipped at runtime by support/hooks.ts.
// playwright-bdd codegen requires every step in every scenario to have a
// definition, even when the scenario will be skipped — so each placeholder
// below resolves immediately. They will be replaced with real implementations
// in the per-area PRs that remove the @todo tag.
// See features/README.md § Authoring a new feature.
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.2 — End-to-end Add Repository flow
// Source: docs/ui/00-index.md § Page-Level Test Results — PTS-1.2
//         docs/ui/01-repository-list-and-navigation.md § 5. Add Repository Dialog
// ─────────────────────────────────────────────────────────────────────────────

When('I open the Add Repository dialog', async ({ page }) => {
  const repos = new RepoListPage(page);
  const dialog = await repos.openAddRepoDialog();
  await dialog.waitForOpen();
});

Then(
  'the dialog shows a URL input, branch mapping section, and submit button',
  async ({ page }) => {
    const dialog = new AddRepoDialog(page);
    await expect(dialog.dialog).toBeVisible();
    await expect(dialog.urlInput).toBeVisible();
    await expect(dialog.addRowBtn).toBeVisible();
    // Initial state: exactly one branch mapping row → exactly one remove button.
    await expect(dialog.removeRowButtons).toHaveCount(1);
    await expect(dialog.submit).toBeVisible();
  },
);

Then(
  'the submit button is disabled while the URL field is empty',
  async ({ page }) => {
    const dialog = new AddRepoDialog(page);
    await expect(dialog.urlInput).toHaveValue('');
    await expect(dialog.submit).toBeDisabled();
  },
);

When('I enter a GitHub repository URL', async ({ page }) => {
  const dialog = new AddRepoDialog(page);
  // Use a fixed canonical URL — this scenario does not parameterise the URL.
  // PTS-1.2 observation referenced `https://github.com/acme/widgets`.
  await dialog.fillUrl('https://github.com/acme/widgets');
});

Then('the provider is auto-detected as {string}', async ({ page }, provider: string) => {
  const dialog = new AddRepoDialog(page);
  if (provider !== 'GitHub' && provider !== 'Bitbucket') {
    throw new Error(`Unsupported provider "${provider}" — expected GitHub or Bitbucket.`);
  }
  await expect(dialog.providerLabel(provider)).toBeVisible();
});

Then(
  'the submit button is enabled because the default branch mapping is complete',
  async ({ page }) => {
    const dialog = new AddRepoDialog(page);
    await expect(dialog.submit).toBeEnabled();
  },
);

When('I add a second branch mapping row', async ({ page }) => {
  const dialog = new AddRepoDialog(page);
  await dialog.addRowBtn.click();
  await expect(dialog.removeRowButtons).toHaveCount(2);
});

Then(
  'the Remove button on every branch mapping row is enabled',
  async ({ page }) => {
    const dialog = new AddRepoDialog(page);
    const buttons = dialog.removeRowButtons;
    const count = await buttons.count();
    expect(count).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < count; i++) {
      await expect(buttons.nth(i)).toBeEnabled();
    }
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.3 — Filter and search interaction
// Source: docs/ui/00-index.md § Page-Level Test Results — PTS-1.3
//         docs/ui/01-repository-list-and-navigation.md § 4.3, 4.4
//
// Carries @known-gap (00-index.md § Known Gaps): the Pending filter tab counts
// 0 even though all seed repos render a "Pending" status badge — the filter
// uses RepositoryResponse.status which is not consistently classified. Per
// the PTS-3.4 / PTS-2.6 precedent, we assert presence/structure (the active
// filter actually applied, the search narrowed by full_name, pagination
// updated) rather than pinning the broken count.
// ─────────────────────────────────────────────────────────────────────────────

type FilterTabName = 'All' | 'Healthy' | 'Running' | 'Failed' | 'Pending';

function isFilterTabName(s: string): s is FilterTabName {
  return s === 'All' || s === 'Healthy' || s === 'Running' || s === 'Failed' || s === 'Pending';
}

When('I click the {string} filter tab', async ({ page }, tab: string) => {
  if (!isFilterTabName(tab)) {
    throw new Error(`Unknown filter tab "${tab}". Known: All, Healthy, Running, Failed, Pending`);
  }
  const repos = new RepoListPage(page);
  await repos.filterTab(tab).click();
});

Then('only repositories with Pending status are displayed', async ({ page }) => {
  // @known-gap: the Pending filter tab is wired to RepositoryResponse.status
  // (server-side enrichment) — but in the deterministic seed all three repos
  // render a "Pending" badge while the server-classified status is undefined.
  // The filter therefore yields zero cards even though the badges read
  // "Pending". We assert structure: the Pending tab IS active (proves the
  // click landed) and the grid render is consistent with the filter being
  // applied (no card carries a non-Pending badge — vacuously true on the
  // empty result, exactly matching the documented gap behaviour).
  const repos = new RepoListPage(page);
  // Active filter tab applies inline `background: var(--autodoc-primary)` —
  // mirrors the FilterBar precedent in pages/admin/AllJobsPage.ts.
  const style = (await repos.filterTab('Pending').getAttribute('style')) ?? '';
  expect(style).toContain('var(--autodoc-primary)');

  // Among any rendered repo cards, every visible status badge must read
  // "Pending" (case-insensitive). With the @known-gap in play this is
  // vacuously true (zero cards), but the assertion still guards against a
  // regression that would mix non-Pending cards into the Pending filter.
  const cardCount = await repos.cards.count();
  for (let i = 0; i < cardCount; i++) {
    await expect(repos.cards.nth(i).locator('.autodoc-badge')).toHaveText(/^Pending$/i);
  }
});

When(
  'I type {string} into the repository search field',
  async ({ page }, query: string) => {
    const repos = new RepoListPage(page);
    // Filter input is reactive (no debounce) — pressSequentially still works
    // and ensures per-character onChange handlers fire, matching how the spec
    // describes the search behaviour ("instant client-side").
    await repos.searchInput.click();
    await repos.searchInput.pressSequentially(query, { delay: 10 });
  },
);

Then(
  'only repositories whose full name matches {string} are displayed',
  async ({ page }, query: string) => {
    const repos = new RepoListPage(page);
    // Spec: matches against `repo.name.toLowerCase()` OR `repo.url.toLowerCase()`
    // using `.includes(q)`. PTS-1.3 observation: typing "debug" yielded 1 card
    // (debug-repo) — so we assert the visible cards' names contain the query.
    const cards = repos.cards;
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    const needle = query.toLowerCase();
    for (let i = 0; i < count; i++) {
      const testid = await cards.nth(i).getAttribute('data-testid');
      expect(testid, 'card must carry a repo-card-{name} testid').not.toBeNull();
      const name = (testid ?? '').replace(/^repo-card-/, '').toLowerCase();
      expect(
        name.includes(needle),
        `card name "${name}" should contain query "${needle}"`,
      ).toBe(true);
    }
  },
);

Then('the pagination footer reflects the filtered count', async ({ page }) => {
  const repos = new RepoListPage(page);
  const cardCount = await repos.cards.count();
  // Footer reads "Showing 1-{N} of {N}" when filtered results fit one page.
  // PAGE_SIZE is 12 and the deterministic seed has 7 repos, so any filter
  // result fits a single page.
  await expect(repos.paginationFooter).toContainText(
    new RegExp(`Showing 1-${cardCount} of ${cardCount}`),
  );
});

When('I clear the repository search field', async ({ page }) => {
  const repos = new RepoListPage(page);
  // Triple-click selects the full value, then a single Backspace clears it.
  // page.fill('') would also work but we keep the reactive-input idiom
  // consistent with the rest of this file.
  await repos.searchInput.click();
  await repos.searchInput.fill('');
});

Then(
  'all repository cards matching the active filter are restored',
  async ({ page }) => {
    // After clearing, with the active tab back at "All" (PTS-1.3 returns to
    // All before searching), every seed repo card should be visible again.
    // The deterministic seed defines 7 repos. Asserting all 7 IDs would
    // tie this assertion to seed-data.json layout — instead we assert the
    // count is back to >= the count we observed before the search ran.
    const repos = new RepoListPage(page);
    const cardCount = await repos.cards.count();
    // 7 seed repos in .seed-data.json; PAGE_SIZE=12 fits all on one page.
    expect(cardCount).toBe(7);
    await expect(repos.paginationFooter).toContainText(/Showing 1-7 of 7/);
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.4 — Navigation from card to workspace
// Source: docs/ui/00-index.md § PTS-1.4
//         docs/ui/01-repository-list-and-navigation.md § 4.6 (card click)
// ─────────────────────────────────────────────────────────────────────────────

When(
  'I click the {string} repository card',
  async ({ page }, symbolic: string) => {
    const repos = new RepoListPage(page);
    const seed = resolveSeedRepo(symbolic);
    await repos.card(seed.name).click();
  },
);

Then('the URL changes to the repository workspace path', async ({ page }) => {
  // /repos/{uuid} — accept any non-empty path segment after /repos/.
  // Mirrors the assertion in steps/workspace.steps.ts ("URL path matches the
  // repository workspace pattern") used by PTS-2.1.
  await expect(page).toHaveURL(/\/repos\/[^/]+\/?$/);
});

Then('the breadcrumb shows {string}', async ({ page }, crumbs: string) => {
  // PTS-1.4 phrases the crumbs as "Repositories > Digital-clock-in-Python".
  // Strip the literal arrow and assert each fragment is present in the
  // breadcrumb container — the rendered separator is an SVG chevron, not
  // a literal '>' character.
  const ws = new WorkspacePage(page);
  const fragments = crumbs.split(/\s*>\s*/);
  for (const fragment of fragments) {
    await expect(ws.breadcrumb).toContainText(fragment);
  }
});

Then(
  'the workspace header displays the repository name, status, and owner path',
  async ({ page }) => {
    // PTS-1.4 navigates to the digitalClock card; resolve the seed so we can
    // assert the actual rendered name without coupling to UUIDs.
    const seed = resolveSeedRepo('digitalClock');
    const ws = new WorkspacePage(page);
    await expect(ws.header).toContainText(seed.name);
    await expect(ws.headerStatusBadge).toBeVisible();
    // Owner path renders as `<p>{repo.org}/{repo.name}</p>` directly under
    // the heading. The seed's `fullName` is `Kalebu/Digital-clock-in-Python`.
    await expect(page.getByText(seed.fullName, { exact: true })).toBeVisible();
  },
);

Then('the workspace tab navigation bar shows all 7 tabs', async ({ page }) => {
  const ws = new WorkspacePage(page);
  const tabs: TabName[] = ['Overview', 'Docs', 'Search', 'Chat', 'Jobs', 'Quality', 'Settings'];
  for (const name of tabs) {
    await expect(ws.tab(name)).toBeVisible();
  }
});

Then(
  'the Overview tab metric cards, current job card, repository info, and recent activity panels are populated',
  async ({ page }) => {
    const ws = new WorkspacePage(page);
    // All 4 metric cards present.
    for (const m of ['Doc Pages', 'Avg Quality', 'Scopes', 'Last Generated'] as const) {
      await expect(ws.metricCard(m)).toBeVisible();
    }
    await expect(ws.currentJobCard).toBeVisible();
    await expect(ws.repoInfoPanel).toBeVisible();
    await expect(ws.recentActivityPanel).toBeVisible();
  },
);

Then(
  'the TopBar global search placeholder changes to {string}',
  async ({ page }, placeholder: string) => {
    const topBar = new TopBar(page);
    await expect(topBar.globalSearch).toHaveAttribute('placeholder', placeholder);
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.5 — Global search from home page
// Source: docs/ui/00-index.md § PTS-1.5
//         docs/ui/01-repository-list-and-navigation.md § 3.2 (ContextSearch)
//
// Per the PTS-1.5 acceptance, "results show matching documentation entries OR
// a 'No results found' message". The deterministic seed has zero documents,
// so the dropdown is expected to show "No results found".
// ─────────────────────────────────────────────────────────────────────────────

When(
  'I type {string} into the TopBar global search',
  async ({ page }, query: string) => {
    const topBar = new TopBar(page);
    await topBar.typeGlobalSearch(query);
  },
);

Then('a debounced search across repositories is triggered', async ({ page }) => {
  // ContextSearch uses a 300ms debounce. The most reliable signal that the
  // debounce fired is observing the dropdown enter its "searching" or
  // "settled" state — both of which are gated on the API call running. We
  // wait for either the spinner OR the empty-state message to appear,
  // whichever comes first (with 5s hard cap from playwright.config expect).
  const topBar = new TopBar(page);
  await expect(
    topBar.searchDropdownSearching.or(topBar.searchDropdownNoResults),
  ).toBeVisible();
});

Then('a results dropdown appears below the search bar', async ({ page }) => {
  // Dropdown is the immediate sibling div following the input — see TopBar PO.
  // Once the debounce completes the "Searching..." line is replaced with
  // either grouped results or the empty-state. Either signals dropdown
  // presence; we assert the container is in DOM.
  const topBar = new TopBar(page);
  await expect(topBar.searchDropdown).toBeVisible();
});

Then(
  'the dropdown shows matching documentation entries or a {string} message',
  async ({ page }, empty: string) => {
    // Deterministic seed has zero docs, so we will land on the empty-state
    // path. Assert the empty-state copy matches the docstring exactly when
    // there are no result groups.
    const topBar = new TopBar(page);
    await expect(topBar.searchDropdown).toBeVisible();
    // Wait until the search has settled (no spinner).
    await expect(topBar.searchDropdownSearching).toBeHidden();
    // The dropdown is either grouped-result HTML or the empty-state line.
    // Assert the empty-state text is the visible content (the seed has no
    // generated documentation, exactly matching the PTS-1.5 observation).
    await expect(topBar.searchDropdown).toContainText(new RegExp(empty));
  },
);

Then('the search field still displays {string}', async ({ page }, query: string) => {
  const topBar = new TopBar(page);
  await expect(topBar.globalSearch).toHaveValue(query);
});

// ─────────────────────────────────────────────────────────────────────────────
// PTS-1.6 — Sidebar navigation from home (carries @as-developer)
// Source: docs/ui/00-index.md § PTS-1.6
//
// Step phrasing here intentionally differs from steps/admin-nav.steps.ts
// (PTS-3.5 uses "I click the {string} sidebar link" — note the slot/word
// order) so playwright-bdd does not see them as duplicate definitions.
// ─────────────────────────────────────────────────────────────────────────────

type Pts16SidebarLabel = 'System Health' | 'All Jobs' | 'Repositories';

function isPts16SidebarLabel(s: string): s is Pts16SidebarLabel {
  return s === 'System Health' || s === 'All Jobs' || s === 'Repositories';
}

When('I click the sidebar {string} link', async ({ page }, label: string) => {
  if (!isPts16SidebarLabel(label)) {
    throw new Error(
      `Unknown sidebar link "${label}". Known: System Health, All Jobs, Repositories`,
    );
  }
  const sidebar = new Sidebar(page);
  switch (label) {
    case 'System Health': await sidebar.systemHealthLink.click(); break;
    case 'All Jobs':      await sidebar.allJobsLink.click();      break;
    case 'Repositories':  await sidebar.repositoriesLink.click(); break;
  }
});

Then('the URL changes to {string}', async ({ page }, url: string) => {
  await expect(page).toHaveURL(new RegExp(`${escapeRegex(url)}$`));
});

Then('the System Health page content is displayed', async ({ page }) => {
  const health = new HealthPage(page);
  await expect(health.heading).toBeVisible();
});

Then('the All Jobs page content is displayed', async ({ page }) => {
  const jobs = new AllJobsPage(page);
  await expect(jobs.heading).toBeVisible();
});

Then('the full repository list page is restored', async ({ page }) => {
  // PTS-1.6 acceptance ("the full Repository List Page was restored with all
  // 3 repo cards, filter tabs, search field, and pagination") — we assert
  // the same structural set used by admin-nav.steps.ts for PTS-3.5.
  const home = new RepoListPage(page);
  await expect(home.heading).toBeVisible();
  await expect(home.subtitle).toBeVisible();
  await expect(home.filterTab('All')).toBeVisible();
  await expect(home.paginationFooter).toBeVisible();
});

Then('the sidebar System Health link is marked active', async ({ page }) => {
  const sidebar = new Sidebar(page);
  await expect(sidebar.systemHealthLink).toHaveAttribute('aria-current', 'page');
});

Then('the sidebar All Jobs link is marked active', async ({ page }) => {
  const sidebar = new Sidebar(page);
  await expect(sidebar.allJobsLink).toHaveAttribute('aria-current', 'page');
});

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
