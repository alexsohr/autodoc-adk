import type { Page, Locator } from '@playwright/test';

export class TopBar {
  constructor(private readonly page: Page) {}
  readonly logoLink:          Locator = this.page.getByRole('link', { name: /AutoDoc/i });
  readonly globalSearch:      Locator = this.page.getByTestId('topbar-global-search');
  readonly notificationsBell: Locator = this.page.getByRole('button', { name: /notifications/i });
  readonly userAvatar:        Locator = this.page.getByTestId('topbar-user');

  // ContextSearch dropdown: only visible when the search input is focused AND
  // a query has been entered AND a search has run (or is in progress). The
  // dropdown is a sibling div of the input inside `.context-search` — locate
  // it via the "No results found" / "Searching..." messages OR the result
  // group headings. Since fixture repos have no doc content, the deterministic
  // outcome under PTS-1.5 is "No results found".
  readonly searchDropdownNoResults: Locator = this.page.getByText(/^No results found$/);
  readonly searchDropdownSearching: Locator = this.page.getByText(/^Searching\.\.\.$/);

  // The dropdown container is the LAST direct child of the `.context-search`
  // wrapper when `showDropdown === true` — `{ position: 'absolute',
  // top: 'calc(100% + 0.5rem)', zIndex: 1000 }`. The wrapper's other
  // children are SearchIcon, the input, and the `<kbd>` shortcut hint —
  // none of which carry that absolute-positioned style. We pin the lookup
  // to the input's parent `.context-search` and then to a child div with
  // that inline z-index, which is unique to the dropdown.
  readonly searchDropdown: Locator = this.page
    .locator('.context-search > div[style*="z-index: 1000"]');

  // Type into the global search using pressSequentially so the React onChange
  // fires per character and the 300ms debounce timer runs to completion. The
  // input must be focused first (the dropdown only renders when isFocused).
  async typeGlobalSearch(query: string): Promise<void> {
    await this.globalSearch.click();
    await this.globalSearch.pressSequentially(query, { delay: 30 });
  }
}
