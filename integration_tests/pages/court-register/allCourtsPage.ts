import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import HomePage from '../homePage'

export default class AllCourtsPage extends AbstractPage {
  readonly mojFilter: Locator

  readonly showFilterButton: Locator

  readonly hideFilterButton: Locator

  readonly applyFilterButton: Locator

  readonly allFilter: Locator

  readonly activeFilter: Locator

  readonly inactiveFilter: Locator

  readonly textSearchFilter: Locator

  readonly crownCourtFilter: Locator

  readonly magistratesFilter: Locator

  readonly addCourtLink: Locator

  private constructor(page: Page) {
    super(page, 'Court Register')
    this.mojFilter = page.locator('div.moj-filter')
    this.showFilterButton = page.getByRole('button', { name: 'Show filter' })
    this.hideFilterButton = page.getByRole('button', { name: 'Hide filter' })
    this.applyFilterButton = page.getByRole('button', { name: 'Apply filters' })
    this.allFilter = page.getByLabel('All', { exact: true })
    this.activeFilter = page.getByLabel('Active', { exact: true })
    this.inactiveFilter = page.getByLabel('Inactive', { exact: true })
    this.textSearchFilter = page.locator('#textSearch')
    this.crownCourtFilter = page.locator('input[value="CC"]')
    this.magistratesFilter = page.locator('input[value="MC"]')
    this.addCourtLink = page.getByTestId('add-court-link')
  }

  static async verifyOnPage(page: Page): Promise<AllCourtsPage> {
    const allCourtsPage = new AllCourtsPage(page)
    await allCourtsPage.checkOnPage()
    return allCourtsPage
  }

  /** Follows the court register link from the home page */
  static async openFromHomePage(page: Page): Promise<AllCourtsPage> {
    const homePage = await HomePage.verifyOnPage(page)
    await homePage.courtRegisterLink.click()
    return AllCourtsPage.verifyOnPage(page)
  }

  court(rowNumber: number) {
    const cell = (column: number) =>
      this.page.getByTestId('courts').locator('tbody tr').nth(rowNumber).locator('td').nth(column)
    return { id: cell(0), name: cell(1), active: cell(2), type: cell(3) }
  }

  viewCourtLink(courtId: string): Locator {
    return this.page.locator(`[href="/court-register/details?id=${courtId}"]`).first()
  }

  /** The tag that removes a selected filter, for example 'Active', 'CC' or the search text */
  removeFilterTag(text: string): Locator {
    return this.page.locator('.moj-filter-tags').getByRole('link', { name: `Remove this filter ${text}`, exact: true })
  }
}
