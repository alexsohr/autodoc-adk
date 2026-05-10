import type { Page, Locator } from '@playwright/test';

export class AddRepoDialog {
  constructor(private readonly page: Page) {}
  readonly dialog:     Locator = this.page.getByRole('dialog', { name: /Add Repository/i });
  readonly urlInput:   Locator = this.dialog.getByLabel(/URL/i);
  // Submit button label is "Add Repository" (idle) or "Adding..." (pending).
  readonly submit:     Locator = this.dialog.getByRole('button', { name: /^(Add Repository|Adding\.\.\.)$/ });
  readonly cancel:     Locator = this.dialog.getByRole('button', { name: /^Cancel$/ });
  readonly addRowBtn:  Locator = this.dialog.getByRole('button', { name: /\+\s*Add row/i });
  // Remove-row buttons render as `<button title="Remove row">` with an SVG icon.
  // No accessible name is set, so locate them via the title attribute.
  readonly removeRowButtons: Locator = this.dialog.locator('button[title="Remove row"]');

  // Wait for the dialog to be visible after opening.
  async waitForOpen(): Promise<void> {
    await this.dialog.waitFor({ state: 'visible' });
  }

  // Type a URL into the URL input. Use pressSequentially so per-character
  // change handlers (provider auto-detect) fire.
  async fillUrl(url: string): Promise<void> {
    await this.urlInput.click();
    await this.urlInput.pressSequentially(url, { delay: 10 });
  }

  // Provider badge: a div that renders "<Name> (auto-detected)". The provider
  // name is a direct text node; "(auto-detected)" is a child span. Match the
  // combined text content via getByText with a regex.
  providerLabel(name: 'GitHub' | 'Bitbucket'): Locator {
    return this.dialog
      .getByText(new RegExp(`${name}\\s*\\(auto-detected\\)`))
      .first();
  }
}
