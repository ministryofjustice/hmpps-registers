import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** The page for updating an agency's contact, such as the person or desk to ask for */
export default class UpdateAgencyContactPage extends AbstractPage {
  readonly contact: Locator

  readonly error: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, agencyName: string) {
    super(page, `Update contact for ${agencyName}`)
    this.contact = page.locator('#contact')
    this.error = page.locator('#contact-error')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, agencyName: string): Promise<UpdateAgencyContactPage> {
    const updatePage = new UpdateAgencyContactPage(page, agencyName)
    await updatePage.checkOnPage()
    return updatePage
  }
}
