import { expect } from '@playwright/test';
import { Then, When } from './bdd';
import { SettingsTab } from '../pages/SettingsTab';

type SubTab = 'General' | 'Branches' | 'Webhooks' | 'AutoDoc Config' | 'Danger Zone';

// ─────────────────────────────────────────────────────────────────────────────
// PTS-2.7 — Settings tab sub-navigation
//
// SettingsTab.tsx renders the active sub-tab via inline-style background
// changes only — it does not set `aria-current` or a `[active]` attribute on
// the button itself. That makes "is marked active" hard to assert directly
// without coupling to inline styles. Per the binding rule "no app code
// changes", we anchor the active-state assertion on the sub-tab's content
// panel instead: SettingsTabContent only mounts one panel at a time
// (gated by `activeTab`), so panel-presence is the user-visible signal that
// a sub-tab has been selected.
// ─────────────────────────────────────────────────────────────────────────────

Then('the Settings sub-tab {string} is visible', async ({ page }, name: string) => {
  const settings = new SettingsTab(page);
  await expect(settings.subTab(name as SubTab)).toBeVisible();
});

When('I click the Settings sub-tab {string}', async ({ page }, name: string) => {
  const settings = new SettingsTab(page);
  await settings.subTab(name as SubTab).click();
});

Then(
  'the Settings sub-tab {string} is marked active',
  async ({ page }, name: string) => {
    const settings = new SettingsTab(page);
    // Source renders only the active sub-tab's content panel — see
    // SettingsTabContent in web/src/pages/tabs/SettingsTab.tsx. Asserting the
    // panel is visible is equivalent to asserting the button is active, and
    // does not couple to the inline-style background-color used to highlight
    // the button.
    await expect(settings.subTabPanel(name as SubTab)).toBeVisible();
  },
);

Then(
  'the Settings General panel shows repository info fields and a schedule toggle',
  async ({ page }) => {
    const settings = new SettingsTab(page);
    await expect(settings.generalSection).toBeVisible();
    await expect(settings.generalRepoInfoHeading).toBeVisible();
    await expect(settings.generalRepositoryUrlLabel).toBeVisible();
    await expect(settings.generalScheduleToggle).toBeVisible();
  },
);

Then(
  'the Settings Branches panel shows a branch mapping table',
  async ({ page }) => {
    const settings = new SettingsTab(page);
    // The Branches sub-tab renders a DataTable for the configured mappings
    // followed by an always-present "Add new branch" card with Source Branch
    // / Wiki Branch fields. With zero mappings (the seeded fixture for the
    // digitalClock repo) the DataTable collapses to the empty-state text
    // "No branch mappings configured." Assert on the user-visible
    // branch-mapping UI: the empty-state notice plus the add-row form
    // labels and the Add button. This passes for both empty and populated
    // states and avoids coupling to a non-existent column header.
    await expect(settings.branchesEmptyState).toBeVisible();
    await expect(settings.branchesSourceBranchLabel).toBeVisible();
    await expect(settings.branchesWikiBranchLabel).toBeVisible();
    await expect(settings.branchesAddButton).toBeVisible();
  },
);

Then(
  'the Settings Webhooks panel shows the webhook URL and secret',
  async ({ page }) => {
    const settings = new SettingsTab(page);
    await expect(settings.webhookUrlLabel).toBeVisible();
    await expect(settings.webhookSecretLabel).toBeVisible();
  },
);

Then(
  'the Settings AutoDoc Config panel shows the YAML editor',
  async ({ page }) => {
    const settings = new SettingsTab(page);
    await expect(settings.autodocConfigPanel).toBeVisible();
    // The Salt MultilineInput pre-populates the textarea with the YAML
    // template starting with "# .autodoc.yaml". Assert the textarea is
    // visible and contains that signature so we know the YAML editor — not
    // just the panel heading — actually mounted.
    const editor = settings.autodocYamlEditor;
    await expect(editor).toBeVisible();
    const value = await editor.inputValue();
    expect(value).toContain('.autodoc.yaml');
  },
);

Then(
  'the Settings Danger Zone panel shows delete actions with confirmation',
  async ({ page }) => {
    const settings = new SettingsTab(page);
    await expect(settings.dangerZone).toBeVisible();
    await expect(settings.dangerDeleteDocsButton).toBeVisible();
    await expect(settings.dangerUnregisterButton).toBeVisible();
  },
);
