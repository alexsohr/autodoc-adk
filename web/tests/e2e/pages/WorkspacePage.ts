import type { Page, Locator } from '@playwright/test';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';

export type TabName = 'Overview' | 'Docs' | 'Search' | 'Chat' | 'Jobs' | 'Quality' | 'Settings';
type MetricCardName = 'Doc Pages' | 'Avg Quality' | 'Scopes' | 'Last Generated';

// Each tab exposes a stable element we can use to assert "tab content rendered".
// Chat is a placeholder screen with no testid yet, so we fall back to its heading.
type TabContentLocator =
  | { kind: 'testid'; testid: string }
  | { kind: 'heading'; text: string };

const TAB_CONTENT: Record<TabName, TabContentLocator> = {
  Overview: { kind: 'testid', testid: 'overview-current-job-card' },
  Docs:     { kind: 'testid', testid: 'docs-scope-selector' },
  Search:   { kind: 'testid', testid: 'search-tab-input' },
  Chat:     { kind: 'heading', text: 'Chat with your documentation' },
  Jobs:     { kind: 'testid', testid: 'jobs-full-generation-button' },
  Quality:  { kind: 'testid', testid: 'quality-page-table' },
  Settings: { kind: 'testid', testid: 'settings-section-general' },
};

// URL regex per tab. Overview matches /repos/{id} with no trailing segment;
// every other tab matches /repos/{id}/<slug>(/...)? to allow nested routes
// like /repos/{id}/docs/project-summary or /repos/{id}/jobs/{jobId}.
const TAB_URL_PATTERN: Record<TabName, RegExp> = {
  Overview: /\/repos\/[^/]+\/?$/,
  Docs:     /\/repos\/[^/]+\/docs(\/.*)?$/,
  Search:   /\/repos\/[^/]+\/search(\?.*)?$/,
  Chat:     /\/repos\/[^/]+\/chat(\/.*)?$/,
  Jobs:     /\/repos\/[^/]+\/jobs(\/.*)?$/,
  Quality:  /\/repos\/[^/]+\/quality(\/.*)?$/,
  Settings: /\/repos\/[^/]+\/settings(\/.*)?$/,
};

export class WorkspacePage {
  readonly topBar: TopBar;
  readonly sidebar: Sidebar;

  constructor(private readonly page: Page) {
    this.topBar = new TopBar(page);
    this.sidebar = new Sidebar(page);
  }

  async goto(repoId: string): Promise<void> {
    await this.page.goto(`/repos/${repoId}`);
    await this.breadcrumb.waitFor();
  }

  readonly breadcrumb:          Locator = this.page.getByTestId('repo-breadcrumb');
  readonly runFullGenButton:    Locator = this.page.getByTestId('workspace-run-full-generation');
  readonly currentJobCard:      Locator = this.page.getByTestId('overview-current-job-card');
  readonly repoInfoPanel:       Locator = this.page.getByTestId('overview-repo-info-panel');
  readonly recentActivityPanel: Locator = this.page.getByTestId('overview-recent-activity');
  readonly scopeBreakdownTable: Locator = this.page.getByTestId('overview-scope-breakdown-table');

  // Header is the repo title row that lives next to the breadcrumb. The repo
  // name renders as an <h2> at heading level 2; the StatusBadge renders as a
  // sibling <span class="autodoc-badge ...">. Scope to the heading + its
  // adjacent badge so we can assert both name and status without grabbing
  // unrelated badges from elsewhere on the page.
  readonly header: Locator = this.page.locator('h2', { hasText: /\S/ }).first();

  // Status badge that sits in the workspace header (next to the repo name).
  // We look up the heading's parent row, then the badge inside it.
  readonly headerStatusBadge: Locator = this.page
    .locator('h2')
    .first()
    .locator('xpath=following-sibling::*[contains(concat(" ", normalize-space(@class), " "), " autodoc-badge ")][1]');

  metricCard(name: MetricCardName): Locator {
    const slug = name.toLowerCase().replace(/\s+/g, '-');
    return this.page.getByTestId(`overview-metric-card-${slug}`);
  }

  tab(name: TabName): Locator {
    return this.page.getByTestId(`workspace-tab-${name.toLowerCase().replace(/\s+/g, '-')}`);
  }

  async clickTab(name: TabName): Promise<void> {
    await this.tab(name).click();
  }

  /**
   * Locator for an element guaranteed to be in the DOM only when the named
   * tab's content has rendered. Used to verify "Tab X content is rendered"
   * acceptance criteria without coupling to layout details.
   */
  tabContent(name: TabName): Locator {
    const cfg = TAB_CONTENT[name];
    if (cfg.kind === 'testid') {
      return this.page.getByTestId(cfg.testid);
    }
    return this.page.getByRole('heading', { name: cfg.text });
  }

  /** RegExp the URL must match while the named tab is active. */
  urlPattern(name: TabName): RegExp {
    return TAB_URL_PATTERN[name];
  }
}
