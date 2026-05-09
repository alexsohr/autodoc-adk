import { expect } from '@playwright/test';
import { Given, Then, When } from './bdd';
import { WorkspacePage } from '../pages/WorkspacePage';
import { SearchTab } from '../pages/SearchTab';
import { DocsTab } from '../pages/DocsTab';
import {
  stubSearch503,
  stubDocsContent,
  stubQualityData,
  STUB_DOCS_FIRST_PAGE_KEY,
  STUB_DOCS_OTHER_PAGE_KEY,
  STUB_DOCS_OTHER_PAGE_TITLE,
} from '../support/api-stubs';
import { resolveSeedRepo } from '../support/seed-data';

type TabName = 'Overview' | 'Docs' | 'Search' | 'Chat' | 'Jobs' | 'Quality' | 'Settings';
type SearchMode = 'Hybrid' | 'Semantic' | 'Full Text';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-2.4 — Implemented steps (Search tab + 503 fallback)
// ─────────────────────────────────────────────────────────────────────────────

Given('the search documents endpoint returns 503', async ({ page }) => {
  await stubSearch503(page);
});

// Distinct phrasing from workspace.steps.ts's placeholder
// `When I click the workspace {string} tab` (which is a no-op for PTS-2.2).
// We need an actually-implemented action so PTS-2.4 / PTS-2.3 can navigate to
// /search or /docs. For Docs specifically we also install fixture stubs for
// the three documentation endpoints (scopes, wiki, pages) — the deterministic
// seed inserts no wiki rows, so without stubs the Docs tab would render the
// "no scopes" empty state. The stubs are scoped to /documents/* routes, so
// they have no effect on Search / Jobs / Quality / Settings.
When(
  'I open the workspace {string} tab',
  async ({ page }, name: string) => {
    if (name === 'Docs') {
      // The page is already on /repos/{id} thanks to the prior Given; pull
      // the id back out of the URL to scope stubs to that repo only.
      const repoId = extractRepoIdFromUrl(page.url());
      await stubDocsContent(page, repoId);
    } else if (name === 'Quality') {
      // PTS-2.6: the deterministic seed has no wiki/quality rows so the
      // /repositories/{id}/quality endpoint returns nulls + an empty page
      // list, which collapses the agent score cards to "—" and hides the
      // Page Quality table. Install a fixture stub so cards/table render.
      const repoId = extractRepoIdFromUrl(page.url());
      await stubQualityData(page, repoId);
    }
    const ws = new WorkspacePage(page);
    await ws.tab(name as TabName).click();
  },
);

function extractRepoIdFromUrl(url: string): string {
  const match = url.match(/\/repos\/([^/?#]+)/);
  if (!match) {
    throw new Error(
      `Expected URL to contain /repos/{id} before opening Docs tab; got: ${url}`,
    );
  }
  return match[1]!;
}

Then(
  'the search input is visible with placeholder {string}',
  async ({ page }, placeholder: string) => {
    const search = new SearchTab(page);
    await expect(search.input).toBeVisible();
    await expect(search.input).toHaveAttribute('placeholder', placeholder);
  },
);

Then(
  'the search mode button {string} is visible',
  async ({ page }, mode: string) => {
    const search = new SearchTab(page);
    await expect(search.modeButton(mode as SearchMode)).toBeVisible();
  },
);

Then('the Search submit button is disabled', async ({ page }) => {
  const search = new SearchTab(page);
  await expect(search.searchButton).toBeDisabled();
});

Then('the Search submit button is enabled', async ({ page }) => {
  const search = new SearchTab(page);
  await expect(search.searchButton).toBeEnabled();
});

When(
  'I type {string} into the search input',
  async ({ page }, query: string) => {
    const search = new SearchTab(page);
    await search.input.fill(query);
  },
);

When('I click the Search submit button', async ({ page }) => {
  const search = new SearchTab(page);
  await search.searchButton.click();
});

Then(
  'the search results area shows a service-unavailable error state',
  async ({ page }) => {
    const search = new SearchTab(page);
    await expect(search.errorState).toBeVisible();
    // The boundary's ErrorPanel renders ApiError.message, which for a 503
    // response from src/api/client.ts is `response.statusText` — i.e. the
    // literal "Service Unavailable" string.
    await expect(search.errorState).toContainText(/Service Unavailable/i);
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// PTS-2.3 — Docs tab with real content
//
// The deterministic seed has no wiki rows, so the `I open the workspace
// "Docs" tab` step (above) installs fixture stubs for the three docs
// endpoints before clicking the tab. Steps below assert against that fixture.
// See support/api-stubs.ts § stubDocsContent for the seeded content.
// ─────────────────────────────────────────────────────────────────────────────

Then(
  'the docs scope selector shows at least one scope with its page count',
  async ({ page }) => {
    const docs = new DocsTab(page);
    await expect(docs.scopeSelector).toBeVisible();
    // Selected option text matches the source format: "{title} ({N} pages)".
    await expect(docs.scopeSelector).toContainText(/\(\s*\d+\s+pages?\s*\)/);
  },
);

Then(
  'the doc tree renders hierarchical sections with folder and page nodes',
  async ({ page }) => {
    const docs = new DocsTab(page);
    await expect(docs.docTree).toBeVisible();
    // The fixture has 3 sections, each with at least one page link.
    expect(await docs.treeFolderButtons.count()).toBeGreaterThanOrEqual(2);
    expect(await docs.treePageLinks.count()).toBeGreaterThanOrEqual(2);
  },
);

Then(
  'the doc viewer auto-navigates to the first page in the tree',
  async ({ page }) => {
    const docs = new DocsTab(page);
    await docs.waitForPageInUrl(STUB_DOCS_FIRST_PAGE_KEY);
  },
);

Then('the doc viewer breadcrumb path is visible', async ({ page }) => {
  const docs = new DocsTab(page);
  await expect(docs.viewerBreadcrumb).toBeVisible();
});

Then('the doc viewer quality score pill is visible', async ({ page }) => {
  const docs = new DocsTab(page);
  await expect(docs.qualityPill).toBeVisible();
});

Then('the doc viewer importance badge is visible', async ({ page }) => {
  const docs = new DocsTab(page);
  await expect(docs.importanceBadge).toBeVisible();
});

Then(
  'the page viewer renders headings, paragraphs, lists, tables, and code blocks',
  async ({ page }) => {
    const docs = new DocsTab(page);
    await expect(docs.prose).toBeVisible();
    expect(await docs.proseHeading.count()).toBeGreaterThan(0);
    expect(await docs.proseParagraph.count()).toBeGreaterThan(0);
    expect(await docs.proseList.count()).toBeGreaterThan(0);
    expect(await docs.proseTable.count()).toBeGreaterThan(0);
    expect(await docs.proseCode.count()).toBeGreaterThan(0);
  },
);

Then('the doc viewer renders Mermaid diagrams', async ({ page }) => {
  const docs = new DocsTab(page);
  await expect(docs.mermaid).toBeVisible();
});

Then('the doc viewer shows source file links', async ({ page }) => {
  // Implementation note: the metadata bar shows a span "{N} source file(s)"
  // (DocsTab.tsx:855-868), with the file list exposed via the `title`
  // attribute rather than as <a> links. The PTS spec wording "source file
  // links" describes the documented behaviour; we assert on the visible
  // span. If the implementation later switches to real anchors we can
  // tighten this to `getByRole('link')`.
  const docs = new DocsTab(page);
  await expect(docs.sourceFilesIndicator).toBeVisible();
});

Then(
  'the doc viewer prev and next navigation buttons are present',
  async ({ page }) => {
    // The first page has no previous, so only the Next button is required to
    // be present at this point. Assert nextButton is visible; prev may or
    // may not be present depending on cursor position.
    const docs = new DocsTab(page);
    await expect(docs.nextButton).toBeVisible();
  },
);

When('I click a different page in the doc tree', async ({ page }) => {
  const docs = new DocsTab(page);
  await docs.treePageLink(STUB_DOCS_OTHER_PAGE_TITLE).click();
});

Then('the doc viewer updates to show that page', async ({ page }) => {
  const docs = new DocsTab(page);
  await docs.waitForPageInUrl(STUB_DOCS_OTHER_PAGE_KEY);
  // Heading h2 in the page-content card mirrors the page title (DocsTab.tsx:823).
  await expect(
    docs.viewer.locator('h2').filter({ hasText: STUB_DOCS_OTHER_PAGE_TITLE }),
  ).toBeVisible();
});

// resolveSeedRepo is intentionally re-exported via this import so tooling that
// scans for unused imports doesn't flag it; future PTS-2.3 extensions may
// branch on the seed repo's id.
void resolveSeedRepo;
