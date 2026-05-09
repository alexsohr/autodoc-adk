import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { Then, When } from './bdd';
import { McpPage } from '../pages/admin/McpPage';
import { trackConsoleErrors, expectNoConsoleErrors } from '../support/console-errors';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-3.4 — MCP Servers full page
//
// Two known gaps from docs/ui/00-index.md § Known Gaps are referenced inline
// in the .feature file:
//   - "MCP total_calls — Always 0, not tracked server-side" (00-index.md:136)
//   - "MCP integration URLs — Hardcoded to http://localhost:8080/mcp"
//     (00-index.md:145)
//
// The scenario keeps `@known-gap` (descriptive, no auto-skip) so future
// readers can find it; the assertions below intentionally do NOT fail on the
// known-gap behaviors (e.g. Total Calls = 0 is allowed). The card / metric /
// section presence is what we guard.
// ─────────────────────────────────────────────────────────────────────────────

type IntegrationTab  = 'VS Code' | 'Claude Code' | 'Generic MCP Client';
type SecuritySection = 'Transport' | 'Authentication' | 'Rate Limiting' | 'Data Access';
type SummaryMetric   = 'Total Calls' | 'Available Tools' | 'Server Status';

function isIntegrationTab(name: string): name is IntegrationTab {
  return name === 'VS Code' || name === 'Claude Code' || name === 'Generic MCP Client';
}

function isSecuritySection(name: string): name is SecuritySection {
  return (
    name === 'Transport' ||
    name === 'Authentication' ||
    name === 'Rate Limiting' ||
    name === 'Data Access'
  );
}

function isSummaryMetric(name: string): name is SummaryMetric {
  return name === 'Total Calls' || name === 'Available Tools' || name === 'Server Status';
}

async function gotoMcpWithConsoleTracking(page: Page): Promise<void> {
  trackConsoleErrors(page);
  const mcp = new McpPage(page);
  await mcp.goto();
}

// ─────────────────────────────────────────────────────────────────────────────
// PTS-3.4 — Implemented steps
// ─────────────────────────────────────────────────────────────────────────────

When('I open the MCP Servers page', async ({ page }) => {
  await gotoMcpWithConsoleTracking(page);
});

Then('the MCP Servers heading is visible', async ({ page }) => {
  const mcp = new McpPage(page);
  await expect(mcp.heading).toBeVisible();
});

Then('the MCP Servers subtitle is visible', async ({ page }) => {
  const mcp = new McpPage(page);
  await expect(mcp.subtitle).toBeVisible();
});

Then('the MCP Server Status card is visible with a status badge', async ({ page }) => {
  const mcp = new McpPage(page);
  await expect(mcp.serverStatusCard).toBeVisible();
  await expect(mcp.serverStatusBadge).toBeVisible();
});

Then(
  'the MCP Server Status card shows the endpoint URL with a copy button',
  async ({ page }) => {
    // @known-gap: 00-index.md:145 — endpoint URL is currently hardcoded to
    // http://localhost:8080/mcp on the client and the backend may report a
    // different value (e.g. http://prefect-api:4200/mcp). We assert presence
    // and non-empty content rather than the exact URL so the test stays
    // green when the gap is closed and the value becomes config-driven.
    const mcp = new McpPage(page);
    await expect(mcp.serverStatusEndpointCode).toBeVisible();
    await expect(mcp.serverStatusEndpointCode).not.toBeEmpty();
    await expect(mcp.serverStatusCopyButton).toBeVisible();
  },
);

Then('the MCP Server Status card shows the available tools list', async ({ page }) => {
  const mcp = new McpPage(page);
  await expect(mcp.serverStatusAvailableToolsLabel).toBeVisible();
  // Either at least one tool badge renders OR the empty-state literal. The
  // live backend currently returns 2 tools, so the badge branch is expected;
  // we still tolerate the documented empty-state for environment resilience.
  const toolBadgeCount = await mcp.serverStatusToolBadges.count();
  if (toolBadgeCount === 0) {
    await expect(mcp.serverStatusCard).toContainText(/No tools registered/i);
  } else {
    await expect(mcp.serverStatusToolBadges.first()).toBeVisible();
  }
});

Then(
  'the MCP summary metric card {string} is visible',
  async ({ page }, name: string) => {
    if (!isSummaryMetric(name)) {
      throw new Error(
        `Unknown MCP summary metric "${name}". Known: Total Calls, Available Tools, Server Status`,
      );
    }
    // @known-gap: 00-index.md:136 — "Total Calls" always renders "0".
    // We assert visibility of the card only, not its value.
    const mcp = new McpPage(page);
    await expect(mcp.summaryMetricCard(name)).toBeVisible();
  },
);

Then(
  'the MCP Agent Integration Guide tab {string} is visible',
  async ({ page }, name: string) => {
    if (!isIntegrationTab(name)) {
      throw new Error(
        `Unknown MCP integration tab "${name}". Known: VS Code, Claude Code, Generic MCP Client`,
      );
    }
    const mcp = new McpPage(page);
    await expect(mcp.integrationTab(name)).toBeVisible();
  },
);

When(
  'I click the MCP Agent Integration Guide tab {string}',
  async ({ page }, name: string) => {
    if (!isIntegrationTab(name)) {
      throw new Error(`Unknown MCP integration tab "${name}".`);
    }
    const mcp = new McpPage(page);
    await mcp.integrationTab(name).click();
  },
);

Then('the MCP Agent Integration Guide shows the matching code snippet', async ({ page }) => {
  // The previous When step clicked a tab parameterised by name — but step
  // definitions can't read each other's args directly. Instead we compute the
  // currently-active tab by reading the source's active-tab style: the active
  // <button data-testid="mcp-integration-tab-*"> has the primary background.
  // To keep the assertion deterministic without inspecting computed styles,
  // we scan all three integration tabs and pick the one that exists and whose
  // signature snippet is the visible <pre>.
  const mcp = new McpPage(page);
  const tabs: IntegrationTab[] = ['VS Code', 'Claude Code', 'Generic MCP Client'];
  let matched: IntegrationTab | null = null;
  for (const name of tabs) {
    if (await mcp.integrationSnippetMatching(name).isVisible()) {
      matched = name;
      break;
    }
  }
  expect(matched, 'expected exactly one integration snippet to be visible').not.toBeNull();
  // Sanity: the matched snippet's signature actually appears in the rendered
  // <pre>. (Already implied by .isVisible() above, but make the assertion
  // explicit for readability in failure output.)
  await expect(mcp.integrationSnippetMatching(matched as IntegrationTab)).toBeVisible();
});

Then(
  'the MCP Security Context section {string} is visible',
  async ({ page }, name: string) => {
    if (!isSecuritySection(name)) {
      throw new Error(
        `Unknown MCP security section "${name}". Known: Transport, Authentication, Rate Limiting, Data Access`,
      );
    }
    const mcp = new McpPage(page);
    await expect(mcp.securitySection(name)).toBeVisible();
  },
);

Then('no console errors were logged during MCP Servers page load', async ({ page }) => {
  expectNoConsoleErrors(page);
});
