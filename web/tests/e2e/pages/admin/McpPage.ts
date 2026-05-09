import type { Page, Locator } from '@playwright/test';

type IntegrationTab  = 'VS Code' | 'Claude Code' | 'Generic MCP Client';
type SecuritySection = 'Transport' | 'Authentication' | 'Rate Limiting' | 'Data Access';
type SummaryMetric   = 'Total Calls' | 'Available Tools' | 'Server Status';

const INTEGRATION_SLUG: Record<IntegrationTab, string> = {
  'VS Code':            'vscode',
  'Claude Code':        'claude-code',
  'Generic MCP Client': 'generic',
};

const SECURITY_SLUG: Record<SecuritySection, string> = {
  'Transport':      'transport',
  'Authentication': 'authentication',
  'Rate Limiting':  'rate-limiting',
  'Data Access':    'data-access',
};

// Distinctive substrings that identify the active code-snippet for each
// integration tab. Mirrors CODE_SNIPPETS in src/pages/admin/McpServersPage.tsx
// — fragments are unique across snippets so a single visible <pre> match per
// tab is unambiguous.
const SNIPPET_SIGNATURE: Record<IntegrationTab, RegExp> = {
  'VS Code':            /\.vscode\/settings\.json/,
  'Claude Code':        /claude_desktop_config\.json/,
  'Generic MCP Client': /from mcp import ClientSession/,
};

export class McpPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/admin/mcp');
    await this.heading.waitFor();
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Header
  // ───────────────────────────────────────────────────────────────────────────
  readonly heading:  Locator = this.page.getByRole('heading', { name: /MCP Servers/i });
  // The subtitle is the descriptive paragraph rendered immediately under the
  // h1. Source has no testid, so we match by its distinctive copy from
  // McpServersPage.tsx ("Model Context Protocol server status, …").
  readonly subtitle: Locator = this.page.getByText(/Model Context Protocol server status/i);

  // ───────────────────────────────────────────────────────────────────────────
  // Server Status card
  // ───────────────────────────────────────────────────────────────────────────
  readonly serverStatusCard: Locator = this.page.getByTestId('mcp-server-status-card');

  // The card renders <StatusBadge status="healthy" | "failed" /> in the
  // header row, immediately followed by the tools-list section which also
  // emits `.autodoc-badge` spans (one per tool). The status badge is the
  // first `.autodoc-badge` in DOM order; restrict via .first() so the
  // selector is strict-mode safe regardless of how many tools the backend
  // reports.
  readonly serverStatusBadge: Locator = this.serverStatusCard
    .locator('.autodoc-badge')
    .first();

  // The endpoint is rendered as a <code> element next to a "Copy" button. We
  // scope to the card and use the literal "Endpoint" label container as anchor.
  readonly serverStatusEndpointCode: Locator = this.serverStatusCard.locator('code');

  // The CopyButton next to the endpoint code element. There is exactly one
  // button inside the Server Status card (no other buttons are rendered there).
  readonly serverStatusCopyButton: Locator = this.serverStatusCard.getByRole('button', {
    name: /Copy|Copied/,
  });

  // The "Available Tools (N)" label inside the Server Status card. The number
  // varies with the live backend, so we match the prefix only.
  readonly serverStatusAvailableToolsLabel: Locator = this.serverStatusCard.getByText(
    /^Available Tools/i,
  );

  // Container for the rendered tool badges. Either renders one or more
  // .autodoc-badge--neutral badges, or the literal "No tools registered" text
  // when the backend reports an empty list.
  readonly serverStatusToolBadges: Locator = this.serverStatusCard.locator(
    '.autodoc-badge--neutral',
  );

  // ───────────────────────────────────────────────────────────────────────────
  // Summary metric cards (right column)
  //
  // The page renders <MetricCard label="Total Calls" .../> etc. without a
  // `testid` prop, so we locate by Salt Card class scoped to the unique label.
  // Each MetricCard's label sits inside a `.autodoc-label-md` span.
  // ───────────────────────────────────────────────────────────────────────────
  summaryMetricCard(name: SummaryMetric): Locator {
    return this.page.locator('.saltCard', { hasText: name });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Agent Integration Guide
  // ───────────────────────────────────────────────────────────────────────────
  integrationTab(name: IntegrationTab): Locator {
    return this.page.getByTestId(`mcp-integration-tab-${INTEGRATION_SLUG[name]}`);
  }

  // The active code snippet is rendered as a single <pre><code> block on the
  // page. We scope to the <pre> and assert it contains the signature regex
  // unique to the requested tab.
  integrationSnippetMatching(name: IntegrationTab): Locator {
    return this.page.locator('pre', { hasText: SNIPPET_SIGNATURE[name] });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Security Context
  // ───────────────────────────────────────────────────────────────────────────
  securitySection(name: SecuritySection): Locator {
    return this.page.getByTestId(`mcp-security-${SECURITY_SLUG[name]}`);
  }
}
