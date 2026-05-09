import type { Page, Locator } from '@playwright/test';

type AgentName = 'Structure Extractor' | 'Page Generator' | 'README Distiller';

// Column keys mirror the `key` field on the Column<T> records returned in
// QualityTabContent (web/src/pages/tabs/QualityTab.tsx) — the DataTable emits
// `data-testid="datatable-header-${col.key}"` for each header cell.
type ColumnKey =
  | 'title'
  | 'scope_path'
  | 'score'
  | 'attempts'
  | 'tokens';

const AGENT_SLUG: Record<AgentName, string> = {
  'Structure Extractor': 'structure-extractor',
  'Page Generator':      'page-generator',
  'README Distiller':    'readme-distiller',
};

const COLUMN_KEY_BY_HEADER: Record<string, ColumnKey> = {
  Page:     'title',
  Scope:    'scope_path',
  Score:    'score',
  Attempts: 'attempts',
  Tokens:   'tokens',
};

export class QualityTab {
  constructor(private readonly page: Page) {}
  agentCard(name: AgentName): Locator {
    return this.page.getByTestId(`quality-agent-card-${AGENT_SLUG[name]}`);
  }

  /**
   * The current score number rendered in an agent card (the large 2rem span).
   * Source renders it as the first inner span containing the numeric/dash
   * value next to the agent label. We anchor on the card testid + the span
   * style — but the span has no testid, so we take the first <span> inside
   * the card whose text content looks like a score (digit or em-dash).
   *
   * Pattern used: scope to card, take the first span matching /^[0-9.——-]+$/.
   */
  agentCardScore(name: AgentName): Locator {
    return this.agentCard(name).locator('span', { hasText: /^[0-9.——-]+$/ }).first();
  }

  /**
   * The TrendDots row inside an agent card. Source renders it as a flex row
   * of <div> dots immediately after the score. We match the dot container by
   * its role-less <div> with multiple direct child <div> siblings whose
   * `title` attribute starts with "Run ". Each dot has `title="Run N: …"` so
   * counting visible dots = run history length.
   */
  agentCardTrendDot(name: AgentName): Locator {
    return this.agentCard(name).locator('div[title^="Run "]');
  }

  /**
   * Scope filter buttons live in a horizontal pill row directly after the
   * agent score cards. Source renders them as <button> elements with text
   * matching the scope label. The first option is always "All scopes".
   * We scope by role + name to keep the locator stable without a testid.
   */
  readonly scopeFilterAllButton: Locator = this.page.getByRole('button', {
    name: /^All scopes$/,
  });

  /**
   * Container for any rendered scope filter button. Used for a "buttons are
   * visible" assertion when the exact set of scope labels is not pinned by
   * the seed.
   */
  readonly scopeFilterButtons: Locator = this.scopeFilterAllButton;

  readonly pageQualityTable: Locator = this.page.getByTestId('quality-page-table');

  /**
   * Column header inside the Page Quality DataTable. The DataTable emits
   * `data-testid="datatable-header-${col.key}"` for every header cell, scoped
   * via the `quality-page-table` wrapper.
   */
  pageQualityColumnHeader(label: string): Locator {
    const key = COLUMN_KEY_BY_HEADER[label];
    if (!key) {
      throw new Error(
        `Unknown Page Quality column header "${label}". Known: ${Object.keys(COLUMN_KEY_BY_HEADER).join(', ')}`,
      );
    }
    return this.pageQualityTable.getByTestId(`datatable-header-${key}`);
  }

  /**
   * First clickable page-title link in the Page Quality table body. Source
   * renders each title cell as a <Link to={`/repos/${id}/docs/${pageKey}`}>,
   * so we match the first <a> inside the table whose href contains `/docs/`.
   */
  readonly firstPageTitleLink: Locator = this.pageQualityTable
    .locator('a[href*="/docs/"]')
    .first();
}
