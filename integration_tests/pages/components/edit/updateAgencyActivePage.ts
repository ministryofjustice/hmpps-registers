import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** The page for marking an agency active or inactive, with the date it was deactivated */
export default class UpdateAgencyActivePage extends AbstractPage {
  readonly active: Locator

  readonly inactive: Locator

  /** the deactivation date fields, shown only when inactive is selected */
  readonly date: Locator

  readonly day: Locator

  readonly month: Locator

  readonly year: Locator

  readonly dateError: Locator

  readonly statusError: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, agencyName: string) {
    super(page, `Update active status for ${agencyName}`)
    this.active = page.locator('input[name=active][value=true]')
    this.inactive = page.locator('input[name=active][value=false]')
    this.date = page.locator('#inactiveDate')
    this.day = page.locator('input[name=inactiveDay]')
    this.month = page.locator('input[name=inactiveMonth]')
    this.year = page.locator('input[name=inactiveYear]')
    this.dateError = page.locator('#inactiveDate-error')
    this.statusError = page.locator('#active-error')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, agencyName: string): Promise<UpdateAgencyActivePage> {
    const updatePage = new UpdateAgencyActivePage(page, agencyName)
    await updatePage.checkOnPage()
    return updatePage
  }

  async enterDate(day: string, month: string, year: string): Promise<void> {
    await this.day.fill(day)
    await this.month.fill(month)
    await this.year.fill(year)
  }
}
