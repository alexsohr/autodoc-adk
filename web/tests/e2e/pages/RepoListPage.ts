import type { Page, Locator } from '@playwright/test';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { AddRepoDialog } from './AddRepoDialog';

type FilterTabName = 'All' | 'Healthy' | 'Running' | 'Failed' | 'Pending';

export class RepoListPage {
  readonly topBar: TopBar;
  readonly sidebar: Sidebar;

  constructor(private readonly page: Page) {
    this.topBar = new TopBar(page);
    this.sidebar = new Sidebar(page);
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.heading.waitFor();
  }

  readonly heading:          Locator = this.page.getByRole('heading', { name: 'Repositories', exact: true });
  readonly subtitle:         Locator = this.page.getByText(/repositories registered/);
  readonly addRepoButton:    Locator = this.page.getByRole('button', { name: /Add Repo$/ });
  readonly addRepoCtaCard:   Locator = this.page.getByRole('button', { name: /Add Repository/i });
  readonly paginationFooter: Locator = this.page.getByText(/Showing \d+-\d+ of \d+/);

  // The repo-list filter-bar search input has no testid. Both the TopBar
  // ContextSearch input AND the filter-bar input share the placeholder
  // "Search repositories..." on the home page. Disambiguate by scoping to
  // <main> — the filter bar lives inside the page content area while the
  // TopBar input lives in the <header>/<banner> landmark.
  readonly searchInput:      Locator = this.page
    .getByRole('main')
    .getByPlaceholder('Search repositories...');

  filterTab(name: FilterTabName): Locator {
    return this.page.getByTestId(`filter-tab-${name.toLowerCase()}`);
  }

  card(repoName: string): Locator {
    return this.page.getByTestId(`repo-card-${repoName}`);
  }

  // All visible repo cards (the AddRepoCard CTA renders as a button with
  // accessible name "Add Repository" and is NOT a `repo-card-*` testid).
  readonly cards: Locator = this.page.locator('[data-testid^="repo-card-"]');

  async openAddRepoDialog(): Promise<AddRepoDialog> {
    await this.addRepoButton.click();
    const dialog = new AddRepoDialog(this.page);
    await dialog.dialog.waitFor();
    return dialog;
  }
}
