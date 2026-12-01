import { expect, type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import AllCourtsPage from './allCourtsPage'

export default class CourtDetailsPage extends AbstractPage {
  readonly deleteCourtButton: Locator

  readonly addAddressLink: Locator

  readonly addPhoneNumberLink: Locator

  readonly addEmailAddressLink: Locator

  readonly courtCreatedConfirmationBlock: Locator

  readonly courtUpdatedConfirmationBlock: Locator

  private constructor(page: Page, courtName: string) {
    super(page, `Court details for ${courtName}`)
    this.deleteCourtButton = page.getByTestId('delete-court-button')
    this.addAddressLink = page.getByTestId('add-address-link')
    this.addPhoneNumberLink = page.getByTestId('add-phone-number-link')
    this.addEmailAddressLink = page.getByTestId('add-email-address-link')
    this.courtCreatedConfirmationBlock = page.getByTestId('confirm-created')
    this.courtUpdatedConfirmationBlock = page.getByTestId('confirm-updated')
  }

  static async verifyOnPage(page: Page, courtName: string): Promise<CourtDetailsPage> {
    const detailsPage = new CourtDetailsPage(page, courtName)
    await detailsPage.checkOnPage()
    return detailsPage
  }

  /** Opens the court from the court list, checking that its link shows the court's name */
  static async openFromHomePage(page: Page, court: { courtId: string; courtName: string }): Promise<CourtDetailsPage> {
    const allCourts = await AllCourtsPage.openFromHomePage(page)
    const link = allCourts.viewCourtLink(court.courtId)
    await expect(link).toContainText(court.courtName)
    await link.click()
    return CourtDetailsPage.verifyOnPage(page, court.courtName)
  }

  /**
   * The values shown against a summary list key, for example 'Name' or 'Email'. Keys that repeat, such as 'Email'
   * when a court has several email addresses, give one value for each row.
   */
  value(key: string): Locator {
    return this.page
      .locator('.govuk-summary-list__row', { has: this.page.locator(`dt:text-is("${key}")`) })
      .locator('dd.govuk-summary-list__value')
  }
}
