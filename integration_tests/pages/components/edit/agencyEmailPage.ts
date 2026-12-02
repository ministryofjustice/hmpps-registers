import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** The email address form for any register, used both to add an email address and to update one */
export default class AgencyEmailPage extends AbstractPage {
  readonly caption: Locator

  readonly emailAddress: Locator

  readonly emailAddressError: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, action: 'Add' | 'Update', agencyName: string) {
    super(page, `${action} email address for ${agencyName}`)
    this.caption = page.locator('.govuk-caption-l')
    this.emailAddress = page.locator('#emailAddress')
    this.emailAddressError = page.locator('#emailAddress-error')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, action: 'Add' | 'Update', agencyName: string): Promise<AgencyEmailPage> {
    const emailPage = new AgencyEmailPage(page, action, agencyName)
    await emailPage.checkOnPage()
    return emailPage
  }
}
