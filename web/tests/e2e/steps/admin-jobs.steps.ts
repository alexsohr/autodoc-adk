import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { Then, When } from './bdd';
import { AllJobsPage } from '../pages/admin/AllJobsPage';
import { REPOS } from '../support/seed-data';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-3.2 — All Jobs full page with filtering
//
// Two known gaps from docs/ui/00-index.md § Known Gaps are referenced inline
// in the .feature file:
//   - "All Jobs CANCELLED filter — Status tracked in counts but absent from
//     filter chips" (00-index.md:143)
//   - "All Jobs pagination — No cursor pagination, only first 20 jobs shown"
//     (00-index.md:142)
//
// Per the @known-gap convention (PTS-3.4 precedent), we assert the *presence
// and structure* the spec calls for and avoid pinning behaviours the gaps
// document as broken (no CANCELLED chip; pagination text format from
// DataTable's footer rather than a cursor-aware paginator).
//
// The deterministic seed inserts 21 jobs but their `error_message` is null,
// so the row-detail panel's Error block would not render and we couldn't
// assert all five spec'd fields ("Job ID, Commit, Mode, Updated, and Error
// message"). We stub `/api/jobs` (and the status-filtered variant) inline so
// at least one Failed row carries an error_message — patterned after PTS-3.1's
// inline shim. The shim only affects the All Jobs page; other tests don't
// route through this URL pattern.
// ─────────────────────────────────────────────────────────────────────────────

type FilterPillName = 'All' | 'Running' | 'Completed' | 'Failed' | 'Pending';
type StatusName     = 'Running' | 'Completed' | 'Failed' | 'Pending' | 'Cancelled';
type ColumnName     = 'Repository' | 'Mode' | 'Branch' | 'Status' | 'Stage' | 'Updated' | 'Created';

function isFilterPill(s: string): s is FilterPillName {
  return s === 'All' || s === 'Running' || s === 'Completed' || s === 'Failed' || s === 'Pending';
}
function isStatus(s: string): s is StatusName {
  return s === 'Running' || s === 'Completed' || s === 'Failed' || s === 'Pending' || s === 'Cancelled';
}
function isColumn(s: string): s is ColumnName {
  return (
    s === 'Repository' || s === 'Mode' || s === 'Branch' || s === 'Status' ||
    s === 'Stage' || s === 'Updated' || s === 'Created'
  );
}

// Build a fixture jobs list — mirrors PaginatedJobResponse shape consumed by
// useAllJobs (`{ items: Job[] }`). One Failed row carries an error_message so
// the row-detail "Error" block renders; the rest distribute across statuses
// to satisfy the per-status filter-pill counts.
function buildJobsFixture(): { items: unknown[] } {
  const repoId = REPOS.digitalClock.id;
  const base = {
    repository_id: repoId,
    mode: 'full',
    branch: 'main',
    commit_sha: 'abc123def4567890',
    force: false,
    dry_run: false,
    quality_report: null,
    token_usage: null,
    config_warnings: null,
    pull_request_url: null,
    created_at: '2026-04-01T12:00:00Z',
    updated_at: '2026-04-01T12:05:00Z',
  };
  const items = [
    {
      ...base,
      id: '11111111-1111-1111-1111-111111111111',
      status: 'FAILED',
      error_message: 'Stub error for E2E row-detail panel',
    },
    {
      ...base,
      id: '22222222-2222-2222-2222-222222222222',
      status: 'FAILED',
      error_message: null,
    },
    {
      ...base,
      id: '33333333-3333-3333-3333-333333333333',
      status: 'COMPLETED',
      error_message: null,
    },
    {
      ...base,
      id: '44444444-4444-4444-4444-444444444444',
      status: 'PENDING',
      error_message: null,
    },
    {
      ...base,
      id: '55555555-5555-5555-5555-555555555555',
      status: 'RUNNING',
      error_message: null,
    },
    {
      ...base,
      id: '66666666-6666-6666-6666-666666666666',
      status: 'CANCELLED',
      error_message: null,
    },
  ];
  return { items };
}

// Stub /api/jobs (with or without ?status=...). The frontend's useAllJobs
// passes `params.status` only when a non-`all` filter is active, and filters
// client-side anyway — so we can return the full fixture every call.
async function stubAllJobs(page: Page): Promise<void> {
  const fixture = buildJobsFixture();
  await page.route(/\/api\/jobs(\?.*)?$/, route => {
    const req = route.request();
    if (req.method() !== 'GET') return route.continue();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(fixture),
    });
  });
}

async function gotoAllJobsWithStubs(page: Page): Promise<void> {
  await stubAllJobs(page);
  const all = new AllJobsPage(page);
  await all.goto();
}

// ─────────────────────────────────────────────────────────────────────────────
// PTS-3.2 — Steps
// ─────────────────────────────────────────────────────────────────────────────

When('I open the All Jobs page', async ({ page }) => {
  await gotoAllJobsWithStubs(page);
});

Then('the All Jobs heading is visible', async ({ page }) => {
  const all = new AllJobsPage(page);
  await expect(all.heading).toBeVisible();
});

Then('the All Jobs subtitle is visible', async ({ page }) => {
  const all = new AllJobsPage(page);
  await expect(all.subtitle).toBeVisible();
});

Then(
  'the All Jobs filter pill {string} shows a count',
  async ({ page }, name: string) => {
    if (!isFilterPill(name)) {
      throw new Error(
        `Unknown filter pill "${name}". Known: All, Running, Completed, Failed, Pending`,
      );
    }
    // FilterBar renders the count as " (N)" inside the button's text content.
    // We assert presence via a regex match on the pill's full text.
    const all = new AllJobsPage(page);
    await expect(all.filterPill(name)).toBeVisible();
    await expect(all.filterPill(name)).toHaveText(/\(\d+\)/);
  },
);

When(
  'I click the All Jobs filter pill {string}',
  async ({ page }, name: string) => {
    if (!isFilterPill(name)) {
      throw new Error(`Unknown filter pill "${name}".`);
    }
    const all = new AllJobsPage(page);
    await all.filterPill(name).click();
  },
);

Then(
  'the All Jobs filter pill {string} is marked active',
  async ({ page }, name: string) => {
    if (!isFilterPill(name)) {
      throw new Error(`Unknown filter pill "${name}".`);
    }
    const all = new AllJobsPage(page);
    // Active state is encoded in the inline `style` attribute as
    // `background: var(--autodoc-primary)` (FilterBar.tsx). PO method reads
    // the style attribute directly to avoid tying the test to a resolved
    // computed color value.
    expect(await all.isFilterPillActive(name), `pill "${name}" was not active`).toBe(true);
  },
);

Then(
  'the All Jobs table only shows rows with status {string}',
  async ({ page }, status: string) => {
    if (!isStatus(status)) {
      throw new Error(`Unknown status "${status}".`);
    }
    const all = new AllJobsPage(page);
    const totalRows = await all.dataRows.count();
    expect(totalRows, 'expected at least one filtered row').toBeGreaterThan(0);
    const matchingBadges = await all.badgesForStatus(status).count();
    expect(matchingBadges).toBe(totalRows);
  },
);

Then(
  'the All Jobs table column header {string} is visible',
  async ({ page }, header: string) => {
    if (!isColumn(header)) {
      throw new Error(
        `Unknown column "${header}". Known: Repository, Mode, Branch, Status, Stage, Updated, Created`,
      );
    }
    const all = new AllJobsPage(page);
    await expect(all.columnHeader(header)).toBeVisible();
  },
);

Then('the All Jobs search field is visible', async ({ page }) => {
  const all = new AllJobsPage(page);
  await expect(all.searchInput).toBeVisible();
});

When('I click a non-link cell of the first All Jobs row', async ({ page }) => {
  // Per 00-index.md PTS-3.2 observation, clicking the row's first cell hits
  // the Repository link instead of the row click handler. We click the Status
  // cell (4th column) which contains only a StatusBadge span — no Link.
  const all = new AllJobsPage(page);
  await all.firstRowStatusCell().click();
});

Then(
  'the All Jobs row detail panel shows Job ID, Commit, Mode, Updated, and Error message',
  async ({ page }) => {
    // @known-gap: feature file references gaps but the row-detail structure
    // itself is fully implemented. We assert presence of each labelled field.
    // The fixture row clicked above carries error_message="Stub error for E2E
    // row-detail panel", so the conditional Error block also renders.
    const all = new AllJobsPage(page);
    await expect(all.expandedDetailPanel).toBeVisible();
    await expect(all.detailFieldLabel('Job ID')).toBeVisible();
    await expect(all.detailFieldLabel('Commit')).toBeVisible();
    await expect(all.detailFieldLabel('Mode')).toBeVisible();
    await expect(all.detailFieldLabel('Updated')).toBeVisible();
    await expect(all.detailFieldLabel('Error')).toBeVisible();
  },
);

Then(
  'the All Jobs pagination footer shows {string} with Previous and Next buttons',
  async ({ page }, _format: string) => {
    // @known-gap: 00-index.md:142 — cursor pagination not implemented. The
    // DataTable's client-side pagination still renders a "Showing X-Y of Z"
    // footer with Previous/Next buttons, which matches the feature step
    // wording. We assert the footer's structural shape (matches /Showing
    // \d+.\d+ of \d+/) and the two button labels — the literal _format
    // arg is informational.
    const all = new AllJobsPage(page);
    await expect(all.paginationFooter).toBeVisible();
    await expect(all.paginationFooter).toHaveText(/Showing\s+\d+.\d+\s+of\s+\d+/);
    await expect(all.paginationFooter.getByRole('button', { name: 'Previous' })).toBeVisible();
    await expect(all.paginationFooter.getByRole('button', { name: 'Next' })).toBeVisible();
  },
);
