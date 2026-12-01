import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** The confirmation page for deleting an agency in any register, such as a court or hospital */
export default class DeleteAgencyPage extends AbstractPage {
  readonly agencyDetails: Locator

  readonly deleteButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, agencyName: string) {
    super(page, `Delete ${agencyName}`)
    this.agencyDetails = page.getByTestId('agency-details-section')
    this.deleteButton = page.getByTestId('delete-agency-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, agencyName: string): Promise<DeleteAgencyPage> {
    const deletePage = new DeleteAgencyPage(page, agencyName)
    await deletePage.checkOnPage()
    return deletePage
  }
}
