import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import HomePage from '../homePage'

export default class AllPrisonsPage extends AbstractPage {
  readonly mojFilter: Locator

  readonly showFilterButton: Locator

  readonly hideFilterButton: Locator

  readonly applyFilterButton: Locator

  readonly allFilter: Locator

  readonly activeFilter: Locator

  readonly inactiveFilter: Locator

  readonly lthseFilter: Locator

  readonly textSearchFilter: Locator

  readonly maleFilter: Locator

  readonly femaleFilter: Locator

  readonly hmpFilter: Locator

  readonly yoiFilter: Locator

  readonly addNewPrisonButton: Locator

  private constructor(page: Page) {
    super(page, 'Prison Register')
    this.mojFilter = page.locator('div.moj-filter')
    this.showFilterButton = page.getByRole('button', { name: 'Show filter' })
    this.hideFilterButton = page.getByRole('button', { name: 'Hide filter' })
    this.applyFilterButton = page.getByRole('button', { name: 'Apply filters' })
    this.allFilter = page.getByLabel('All', { exact: true })
    this.activeFilter = page.getByLabel('Active', { exact: true })
    this.inactiveFilter = page.getByLabel('Inactive', { exact: true })
    this.lthseFilter = page.getByLabel('LTHSE', { exact: true })
    this.textSearchFilter = page.locator('#textSearch')
    this.maleFilter = page.locator('input[value="MALE"]')
    this.femaleFilter = page.locator('input[value="FEMALE"]')
    this.hmpFilter = page.locator('input[value="HMP"]')
    this.yoiFilter = page.locator('input[value="YOI"]')
    this.addNewPrisonButton = page.getByRole('button', { name: 'Add a new prison' })
  }

  static async verifyOnPage(page: Page): Promise<AllPrisonsPage> {
    const allPrisonsPage = new AllPrisonsPage(page)
    await allPrisonsPage.checkOnPage()
    return allPrisonsPage
  }

  /** Follows the prison register link from the home page */
  static async openFromHomePage(page: Page): Promise<AllPrisonsPage> {
    const homePage = await HomePage.verifyOnPage(page)
    await homePage.prisonRegisterLink.click()
    return AllPrisonsPage.verifyOnPage(page)
  }

  prison(rowNumber: number) {
    const cell = (column: number) =>
      this.page.getByTestId('prisons').locator('tbody tr').nth(rowNumber).locator('td').nth(column)
    return { id: cell(0), name: cell(1), active: cell(2), types: cell(3) }
  }

  viewPrisonLink(prisonId: string): Locator {
    return this.page.locator(`[href="/prison-register/details?id=${prisonId}"]`).first()
  }

  /** The tag that removes a selected filter, for example 'Active', 'Female' or 'HMP' */
  removeFilterTag(text: string): Locator {
    return this.page.locator('.moj-filter-tags').getByRole('link', { name: `Remove this filter ${text}`, exact: true })
  }
}
