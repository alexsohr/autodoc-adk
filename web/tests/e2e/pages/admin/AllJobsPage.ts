import type { Page, Locator } from '@playwright/test';

type FilterPill   = 'All' | 'Running' | 'Completed' | 'Failed' | 'Pending';
type StatusLabel  = 'Running' | 'Completed' | 'Failed' | 'Pending' | 'Cancelled';
type ColumnHeader = 'Repository' | 'Mode' | 'Branch' | 'Status' | 'Stage' | 'Updated' | 'Created';

const PILL_VALUE: Record<FilterPill, string> = {
  'All':       'all',
  'Running':   'running',
  'Completed': 'completed',
  'Failed':    'failed',
  'Pending':   'pending',
};

// DataTable renders `data-testid="datatable-header-${col.key}"`. Column keys
// mirror those in src/pages/admin/AllJobsPage.tsx `columns` definition.
const COLUMN_KEY: Record<ColumnHeader, string> = {
  'Repository': 'repository_id',
  'Mode':       'mode',
  'Branch':     'branch',
  'Status':     'status',
  'Stage':      'stage',
  'Updated':    'updated_at',
  'Created':    'created_at',
};

// StatusBadge (src/components/shared/StatusBadge.tsx) maps each status to a
// CSS variant class: success/warning/error/info/neutral. We use the variant
// class to count rows whose Status column shows a particular label without
// fighting strict-mode collisions on the badge text.
const STATUS_VARIANT_CLASS: Record<StatusLabel, string> = {
  'Running':   'autodoc-badge--warning',
  'Completed': 'autodoc-badge--success',
  'Failed':    'autodoc-badge--error',
  'Pending':   'autodoc-badge--info',
  'Cancelled': 'autodoc-badge--neutral',
};

export class AllJobsPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/admin/jobs');
    await this.heading.waitFor();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Header
  // ───────────────────────────────────────────────────────────────────────────
  readonly heading:  Locator = this.page.getByRole('heading', { name: /^All Jobs$/ });
  // Subtitle has no testid; match the literal copy from
  // src/pages/admin/AllJobsPage.tsx ("Cross-repository job monitoring …").
  readonly subtitle: Locator = this.page.getByText(/Cross-repository job monitoring/i);

  // ───────────────────────────────────────────────────────────────────────────
  // Filter pills (FilterBar)
  //
  // Active state is conveyed via inline `background: var(--autodoc-primary)`;
  // FilterBar emits no aria-pressed or class hook. The simplest stable signal
  // is the literal substring "var(--autodoc-primary)" in the rendered `style`
  // attribute of the button (React serialises inline styles verbatim).
  // ───────────────────────────────────────────────────────────────────────────
  filterPill(name: FilterPill): Locator {
    return this.page.getByTestId(`filter-tab-${PILL_VALUE[name]}`);
  }

  async isFilterPillActive(name: FilterPill): Promise<boolean> {
    const style = (await this.filterPill(name).getAttribute('style')) ?? '';
    return style.includes('var(--autodoc-primary)');
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Table + search
  // ───────────────────────────────────────────────────────────────────────────
  readonly jobsTable:   Locator = this.page.getByTestId('all-jobs-table');
  readonly searchInput: Locator = this.page.getByTestId('all-jobs-search');

  columnHeader(name: ColumnHeader): Locator {
    return this.jobsTable.getByTestId(`datatable-header-${COLUMN_KEY[name]}`);
  }

  // All non-expand body rows. The DataTable interleaves a sibling `<tr>` for
  // the expand panel — that one has a single `<td>` with colSpan and is not a
  // data row. We restrict via `:has(td:not([colspan]))` so the locator only
  // matches data rows.
  get dataRows(): Locator {
    return this.jobsTable.locator('tbody tr:has(td:not([colspan]))');
  }

  // The first data row's status badge. Used to guard "row click" on a non-link
  // cell — clicking the row's <tr> is enough to trigger expand because clicking
  // the StatusBadge cell does NOT navigate (no Link inside).
  firstRowStatusCell(): Locator {
    return this.dataRows.first().locator('td').nth(3);
  }

  // The expand panel `<tr>` is a sibling of the clicked data row and its <td>
  // carries colSpan. There is at most one expanded panel at a time.
  get expandedDetailPanel(): Locator {
    return this.jobsTable.locator('tbody tr td[colspan]');
  }

  // Each detail field renders as `<span>LABEL</span><p>value</p>`. We find the
  // label inside the expanded panel and assert it's visible.
  detailFieldLabel(label: string): Locator {
    return this.expandedDetailPanel.locator('span', { hasText: new RegExp(`^${label}$`, 'i') });
  }

  // Pagination footer for the All Jobs table — DataTable component emits this
  // testid. Scope to the page (DataTable also renders inside the row-detail
  // panel hypothetically, but here only the outer table has pagination).
  readonly paginationFooter: Locator = this.page.getByTestId('datatable-pagination');

  // Rows whose Status badge matches a given variant. Used by "the table only
  // shows rows with status X" — we compare the count of variant-matching badges
  // against the total data-row count.
  badgesForStatus(status: StatusLabel): Locator {
    return this.dataRows.locator(`.${STATUS_VARIANT_CLASS[status]}`);
  }
}
