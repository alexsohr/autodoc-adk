import type { Page, Locator } from '@playwright/test';

export class DocsTab {
  constructor(private readonly page: Page) {}

  // ── Sidebar — scope selector + tree ───────────────────────────────────────
  readonly scopeSelector: Locator = this.page.getByTestId('docs-scope-selector');
  readonly docTree:       Locator = this.page.getByTestId('docs-tree');

  /**
   * All folder/section header buttons inside the doc tree. The implementation
   * renders each section as a <button> at the top of every tree node
   * (DocsTab.tsx:181-215). Used to assert "hierarchical sections with folder
   * and page nodes".
   */
  readonly treeFolderButtons: Locator = this.docTree.locator('button');

  /**
   * All page links inside the doc tree. Each page is a React Router <Link>
   * (rendered as <a>) pointing at /repos/.../docs/<page-key>.
   */
  readonly treePageLinks: Locator = this.docTree.locator('a');

  /** A page link in the tree, looked up by the visible title text. */
  treePageLink(title: string | RegExp): Locator {
    return this.docTree.getByRole('link', { name: title });
  }

  // ── Document viewer (right column) ────────────────────────────────────────

  /** The page-content card; scopes inner queries away from layout chrome. */
  readonly viewer: Locator = this.page.locator('main').filter({ has: this.page.getByTestId('docs-quality-pill') });

  /** The breadcrumb nav at the top of the page-content card. */
  readonly viewerBreadcrumb: Locator = this.viewer.locator('nav').first();

  /** The Quality pill (existing testid). */
  readonly qualityPill: Locator = this.page.getByTestId('docs-quality-pill');

  /**
   * The importance badge — rendered as a `<span class="autodoc-badge">` whose
   * textContent is the importance string (one of "critical" | "high" |
   * "medium" | "low"). Scoped to the viewer to avoid matching status badges
   * elsewhere on the page.
   */
  readonly importanceBadge: Locator = this.viewer
    .locator('span.autodoc-badge')
    .filter({ hasText: /^(critical|high|medium|low)$/ });

  /** Source-files indicator: "{N} source file(s)" in the metadata bar. */
  readonly sourceFilesIndicator: Locator = this.viewer
    .locator('span', { hasText: /^\d+\s+source\s+files?$/ });

  // ── Markdown content checks ──────────────────────────────────────────────

  /** The rendered markdown wrapper (set by MarkdownRenderer in DocsTab.tsx). */
  readonly prose: Locator = this.viewer.locator('.autodoc-prose');

  readonly proseHeading: Locator = this.prose.locator('h1, h2, h3');
  readonly proseParagraph: Locator = this.prose.locator('p');
  readonly proseList: Locator = this.prose.locator('ul, ol');
  readonly proseTable: Locator = this.prose.locator('table');
  /** Any code element in the markdown body (covers both inline + block). */
  readonly proseCode: Locator = this.prose.locator('code');

  /** Mermaid block (existing testid). */
  readonly mermaid: Locator = this.page.getByTestId('docs-mermaid');

  // ── Prev / Next nav ──────────────────────────────────────────────────────
  readonly prevButton: Locator = this.page.getByTestId('docs-nav-prev');
  readonly nextButton: Locator = this.page.getByTestId('docs-nav-next');

  // ── Convenience helpers ──────────────────────────────────────────────────

  /**
   * Promise that resolves once the URL contains `/docs/<page-key>`. Used to
   * assert auto-navigation to the first page after the Docs tab loads.
   */
  async waitForPageInUrl(pageKey: string): Promise<void> {
    const escaped = pageKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await this.page.waitForURL(new RegExp(`/docs/${escaped}(\\?|$)`));
  }
}
