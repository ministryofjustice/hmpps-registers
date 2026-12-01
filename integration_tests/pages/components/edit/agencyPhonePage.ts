import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** The phone number form for any register, used both to add a phone number and to update one */
export default class AgencyPhonePage extends AbstractPage {
  readonly caption: Locator

  readonly phoneId: Locator

  readonly phoneNumber: Locator

  readonly phoneNumberError: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, action: 'Add' | 'Update', agencyName: string) {
    super(page, `${action} phone number for ${agencyName}`)
    this.caption = page.locator('.govuk-caption-l')
    this.phoneId = page.locator('input[name=phoneId]')
    this.phoneNumber = page.locator('#phoneNumber')
    this.phoneNumberError = page.locator('#phoneNumber-error')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, action: 'Add' | 'Update', agencyName: string): Promise<AgencyPhonePage> {
    const phonePage = new AgencyPhonePage(page, action, agencyName)
    await phonePage.checkOnPage()
    return phonePage
  }
}
