import type { Page, Locator } from '@playwright/test';

type SubTab = 'General' | 'Branches' | 'Webhooks' | 'AutoDoc Config' | 'Danger Zone';

const SUBTAB_SLUG: Record<SubTab, string> = {
  'General':        'general',
  'Branches':       'branches',
  'Webhooks':       'webhooks',
  'AutoDoc Config': 'autodoc-config',
  'Danger Zone':    'danger-zone',
};

export class SettingsTab {
  constructor(private readonly page: Page) {}
  subTab(name: SubTab): Locator {
    return this.page.getByTestId(`settings-subtab-${SUBTAB_SLUG[name]}`);
  }

  /**
   * Locator for the content panel that is mounted only when the named
   * sub-tab is active. SettingsTabContent in
   * web/src/pages/tabs/SettingsTab.tsx renders one of five sub-components
   * gated by `activeTab`, so panel-presence is the user-visible signal that
   * a sub-tab has been selected.
   *
   * General + Danger Zone already have testids (settings-section-general,
   * settings-section-danger-zone). The other three panels have no testid,
   * so we anchor on stable headings/text that only appear under their
   * respective sub-tab:
   *   - Branches:       the "Source Branch" + "Wiki Branch" form-field labels.
   *   - Webhooks:       the literal "Webhook Configuration" h3.
   *   - AutoDoc Config: the literal "AutoDoc Configuration" h3.
   * We hand back a region-scoped Locator that callers can `.toBeVisible()`.
   */
  subTabPanel(name: SubTab): Locator {
    switch (name) {
      case 'General':
        return this.generalSection;
      case 'Branches':
        return this.branchesPanel;
      case 'Webhooks':
        return this.webhooksPanel;
      case 'AutoDoc Config':
        return this.autodocConfigPanel;
      case 'Danger Zone':
        return this.dangerZone;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Sub-tab content panels
  // ───────────────────────────────────────────────────────────────────────────

  readonly generalSection: Locator = this.page.getByTestId('settings-section-general');
  readonly dangerZone:     Locator = this.page.getByTestId('settings-section-danger-zone');

  // The Branches panel renders no wrapper testid, but it always shows the
  // two FormFieldLabel texts ("Source Branch", "Wiki Branch") inside an
  // "Add new branch" card. We use the "Source Branch" label as the panel
  // anchor — it does not appear under any other sub-tab.
  readonly branchesPanel: Locator = this.page
    .getByText(/^Source Branch$/i)
    .first();

  // Webhooks panel anchor: the section title h3.
  readonly webhooksPanel: Locator = this.page.getByRole('heading', {
    name: /Webhook Configuration/i,
  });

  // AutoDoc Config panel anchor: the section title h3.
  readonly autodocConfigPanel: Locator = this.page.getByRole('heading', {
    name: /AutoDoc Configuration/i,
  });

  // ───────────────────────────────────────────────────────────────────────────
  // General — repo info + schedule toggle
  // ───────────────────────────────────────────────────────────────────────────

  // The "Repository Info" section heading inside the General panel.
  readonly generalRepoInfoHeading: Locator = this.generalSection.getByRole('heading', {
    name: /Repository Info/i,
  });

  // Read-only Repository URL form field inside General.
  readonly generalRepositoryUrlLabel: Locator = this.generalSection.getByText(
    /^Repository URL$/i,
  );

  // The schedule toggle ("Enable scheduled generation" checkbox).
  readonly generalScheduleToggle: Locator = this.generalSection.getByRole('checkbox', {
    name: /Enable scheduled generation/i,
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Branches — mapping table (or empty-state add form)
  // ───────────────────────────────────────────────────────────────────────────

  // The branch mapping DataTable renders the column-header testids
  // `datatable-header-source_branch` and `datatable-header-wiki_branch` when
  // the repo has at least one mapping. With zero mappings (the seeded state
  // for the digitalClock fixture), DataTable renders only the empty-state
  // text "No branch mappings configured." instead. We surface both states
  // through `branchesMappingArea`: the FormFieldLabel text "Source Branch"
  // appears in BOTH the populated table column (as <th>) AND the always-
  // present "Add new branch" form field below the table, so it remains a
  // stable single-anchor signal that the Branches sub-tab is rendered.
  readonly branchesSourceBranchLabel: Locator = this.page
    .getByText(/^Source Branch$/i)
    .first();
  readonly branchesWikiBranchLabel: Locator = this.page
    .getByText(/^Wiki Branch$/i)
    .first();
  readonly branchesEmptyState: Locator = this.page.getByText(
    /No branch mappings configured/i,
  );
  readonly branchesAddButton: Locator = this.page.getByRole('button', {
    name: /^Add$/i,
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Webhooks — URL + secret fields
  // ───────────────────────────────────────────────────────────────────────────

  readonly webhookUrlLabel: Locator = this.page.getByText(/^Webhook URL$/i);
  readonly webhookSecretLabel: Locator = this.page.getByText(/^Secret$/i);

  // ───────────────────────────────────────────────────────────────────────────
  // AutoDoc Config — YAML editor textarea
  // ───────────────────────────────────────────────────────────────────────────

  // Salt MultilineInput renders a real <textarea>. The pre-populated content
  // ("# .autodoc.yaml") is unique to this sub-tab.
  readonly autodocYamlEditor: Locator = this.page.locator('textarea').first();

  // ───────────────────────────────────────────────────────────────────────────
  // Danger Zone — destructive actions
  // ───────────────────────────────────────────────────────────────────────────

  readonly dangerDeleteDocsButton: Locator = this.dangerZone.getByRole('button', {
    name: /Delete Docs/i,
  });
  readonly dangerUnregisterButton: Locator = this.dangerZone.getByRole('button', {
    name: /^Unregister$/i,
  });
}
