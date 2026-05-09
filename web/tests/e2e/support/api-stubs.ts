import type { Page } from '@playwright/test';

/** Force /documents/{id}/search to return 503 (matches the PTS-2.4 environment-limited observation). */
export async function stubSearch503(page: Page): Promise<void> {
  await page.route('**/documents/*/search**', route =>
    route.fulfill({ status: 503, body: JSON.stringify({ detail: 'Service Unavailable' }) }),
  );
}

/** Force /admin/health to a degraded response. */
export async function stubHealthDegraded(page: Page): Promise<void> {
  await page.route('**/admin/health', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'degraded', services: [] }),
    }),
  );
}

// ---------------------------------------------------------------------------
// PTS-2.3 — Docs tab fixture stubs
// ---------------------------------------------------------------------------
// The deterministic seed (tests/e2e_seed/seed_playwright.py) inserts repository
// rows but no wiki rows, so /documents/{id}/scopes returns []. PTS-2.3 needs a
// repo with real-looking documentation (multi-section tree, GFM markdown,
// Mermaid, importance badge, source files, prev/next). We stub the three
// docs endpoints with synthetic content rich enough to satisfy every Then
// step in the PTS-2.3 scenario.

const DOCS_FIXTURE = {
  scopes: [
    {
      scope_path: '.',
      title: 'Digital Clock in Python',
      description: 'Tkinter-based desktop clock application.',
      page_count: 3,
    },
  ],
  wiki: {
    scope_path: '.',
    sections: [
      {
        title: '1. Overview',
        description: 'Project introduction.',
        pages: [
          { page_key: 'project-summary', title: 'Project Summary', importance: 'high' },
        ],
        subsections: [],
      },
      {
        title: '2. Quickstart',
        description: 'Getting up and running.',
        pages: [
          { page_key: 'getting-started', title: 'Getting Started', importance: 'high' },
        ],
        subsections: [],
      },
      {
        title: '3. Repository Tour',
        description: 'Walk through the repo layout.',
        pages: [
          { page_key: 'clock-update-mechanism', title: 'Clock Update Mechanism', importance: 'medium' },
        ],
        subsections: [],
      },
    ],
  },
  pages: {
    'project-summary': {
      page_key: 'project-summary',
      title: 'Project Summary',
      scope_path: '.',
      section_path: ['1. Overview'],
      importance: 'high',
      quality_score: 0.75,
      source_files: ['README.md', 'app.py'],
      generated_at: '2026-04-01T12:00:00Z',
      content: [
        '# Project Summary',
        '',
        'A small Tkinter-based **desktop clock** that updates each second.',
        '',
        '## Highlights',
        '',
        '- Cross-platform via Tkinter',
        '- Time module integration',
        '- Minimal dependencies',
        '',
        '### Components',
        '',
        '| Component | Purpose | Location |',
        '| --- | --- | --- |',
        '| Window | Tkinter root | `app.py` |',
        '| Clock label | Displays time | `app.py` |',
        '| Updater | Re-renders each second | `app.py` |',
        '',
        'Inline `code` is rendered too.',
        '',
        '```python',
        'import tkinter as tk',
        'root = tk.Tk()',
        'root.mainloop()',
        '```',
        '',
        '```mermaid',
        'flowchart TD',
        '  A[Start Application] --> B[Initialize Tkinter Window]',
        '  B --> C[Render Clock Label]',
        '  C --> D[Start Tkinter Event Loop]',
        '```',
        '',
        'See [README](README.md:1-25) for more.',
      ].join('\n'),
    },
    'getting-started': {
      page_key: 'getting-started',
      title: 'Getting Started',
      scope_path: '.',
      section_path: ['2. Quickstart'],
      importance: 'high',
      quality_score: 0.8,
      source_files: ['README.md'],
      generated_at: '2026-04-01T12:00:00Z',
      content: '# Getting Started\n\nRun `python app.py` to launch the clock.\n',
    },
    'clock-update-mechanism': {
      page_key: 'clock-update-mechanism',
      title: 'Clock Update Mechanism',
      scope_path: '.',
      section_path: ['3. Repository Tour'],
      importance: 'medium',
      quality_score: 0.82,
      source_files: ['app.py'],
      generated_at: '2026-04-01T12:00:00Z',
      content: '# Clock Update Mechanism\n\nThe `after()` call schedules the next refresh.\n',
    },
  } as Record<string, unknown>,
};

/**
 * Stub the three docs endpoints (`/scopes`, `/wiki`, `/pages/{key}`) for a
 * repository so the Docs tab renders rich fixture content. Used by PTS-2.3.
 *
 * Routes are scoped to the given `repoId` so unrelated repos still hit the
 * real backend. Falls through to a 404 for any unknown page key.
 */
export async function stubDocsContent(page: Page, repoId: string): Promise<void> {
  const escapedId = repoId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  await page.route(new RegExp(`/documents/${escapedId}/scopes(\\?.*)?$`), route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ scopes: DOCS_FIXTURE.scopes }),
    }),
  );

  await page.route(new RegExp(`/documents/${escapedId}/wiki(\\?.*)?$`), route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(DOCS_FIXTURE.wiki),
    }),
  );

  await page.route(new RegExp(`/documents/${escapedId}/pages/([^?]+)(\\?.*)?$`), route => {
    const url = new URL(route.request().url());
    const match = url.pathname.match(/\/pages\/([^/?]+)/);
    const key = match ? decodeURIComponent(match[1]!) : '';
    const body = DOCS_FIXTURE.pages[key];
    if (body) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    } else {
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Not Found' }),
      });
    }
  });
}

/**
 * Page key of the first page in the stubbed wiki structure (depth-first,
 * pages-before-subsections). Used by PTS-2.3 to assert auto-navigation.
 */
export const STUB_DOCS_FIRST_PAGE_KEY = 'project-summary';

/** A different-from-first page key used to assert tree-click navigation. */
export const STUB_DOCS_OTHER_PAGE_KEY = 'clock-update-mechanism';
export const STUB_DOCS_OTHER_PAGE_TITLE = 'Clock Update Mechanism';

// ---------------------------------------------------------------------------
// PTS-2.6 — Quality tab fixture stubs
// ---------------------------------------------------------------------------
// The deterministic seed inserts repository rows but no wiki/quality rows, so
// /repositories/{id}/quality returns null agent_scores and an empty page_scores
// list. In that state QualityTab renders the agent cards with a "—" score and
// no trend dots, and the Page Quality table is empty — which makes the PTS-2.6
// "score, trend, and run history" + "page titles are clickable links to Docs"
// acceptance bullets unverifiable.
//
// PTS-2.6 carries the @known-gap tag because the score-card values are
// computed client-side with fixed offsets from the page average (00-index.md
// § Known Gaps row "Quality charts"). Per the PTS-3.4 precedent for
// @known-gap scenarios, we assert *presence* and *structure* (cards mount,
// trend dots render, table has rows + linkable titles) and avoid pinning the
// exact values that the gap documents as fabricated.

const QUALITY_FIXTURE = {
  scopes: [
    {
      scope_path: '.',
      title: 'Digital Clock in Python',
      description: 'Tkinter-based desktop clock application.',
      page_count: 3,
    },
  ],
  quality: {
    repository_id: '__placeholder__',
    agent_scores: [
      { agent: 'structure_extractor', current: 8.1, previous: 7.9, trend: [7.3, 7.5, 7.7, 7.8, 8.1] },
      { agent: 'page_generator',      current: 7.8, previous: 7.9, trend: [8.0, 7.9, 7.8, 7.7, 7.8] },
      { agent: 'readme_distiller',    current: 8.3, previous: 7.9, trend: [7.6, 7.8, 7.9, 8.1, 8.3] },
    ],
    page_scores: [
      { page_key: 'project-summary',        title: 'Project Summary',        scope: '.', score: 7.5, attempts: 1, tokens: 1500 },
      { page_key: 'getting-started',        title: 'Getting Started',        scope: '.', score: 8.0, attempts: 1, tokens: 1200 },
      { page_key: 'clock-update-mechanism', title: 'Clock Update Mechanism', scope: '.', score: 8.2, attempts: 1, tokens: 1700 },
    ],
    page_scores_total: 3,
    token_breakdown: [
      { agent: 'structure_extractor', input_tokens: 600,  output_tokens: 150,  total_tokens: 750,  calls: 1 },
      { agent: 'page_generator',      input_tokens: 2400, output_tokens: 600,  total_tokens: 3000, calls: 3 },
      { agent: 'readme_distiller',    input_tokens: 500,  output_tokens: 150,  total_tokens: 650,  calls: 1 },
    ],
  },
};

/**
 * Stub the Quality tab endpoints (`/repositories/{id}/quality` and
 * `/documents/{id}/scopes`) so the agent score cards, scope filter buttons,
 * and Page Quality table all render with deterministic fixture data. Used by
 * PTS-2.6.
 *
 * The scope endpoint is stubbed too because QualityTab only renders the
 * scope filter row when `scopeOptions.length > 1` — i.e. when at least one
 * real scope comes back from /scopes. The deterministic seed returns 404 for
 * /scopes on the seeded repos, so without this stub the filter row is hidden.
 */
export async function stubQualityData(page: Page, repoId: string): Promise<void> {
  const escapedId = repoId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  await page.route(new RegExp(`/repositories/${escapedId}/quality(\\?.*)?$`), route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...QUALITY_FIXTURE.quality, repository_id: repoId }),
    }),
  );

  await page.route(new RegExp(`/documents/${escapedId}/scopes(\\?.*)?$`), route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ scopes: QUALITY_FIXTURE.scopes }),
    }),
  );
}

/** Page key of the first row in the stubbed Page Quality table — the row that
 * the "first title link" assertion will land on. DataTable does no default
 * sort so rows render in fixture order; the first entry is "project-summary". */
export const STUB_QUALITY_FIRST_PAGE_KEY = 'project-summary';
