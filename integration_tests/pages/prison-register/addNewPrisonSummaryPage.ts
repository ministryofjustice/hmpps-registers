import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export default class AddNewPrisonSummaryPage extends AbstractPage {
  readonly prisonDetails: Locator

  readonly addressDetails: Locator

  readonly changePrisonDetailsLink: Locator

  readonly changeAddressDetailsLink: Locator

  readonly saveButton: Locator

  private constructor(page: Page) {
    super(page, 'Add a new prison - check details')
    this.prisonDetails = page.locator('.prison-details')
    this.addressDetails = page.locator('.address-details')
    this.changePrisonDetailsLink = page.getByTestId('change-prison-details-link')
    this.changeAddressDetailsLink = page.getByTestId('change-address-details-link')
    this.saveButton = page.getByRole('button', { name: 'Save and continue' })
  }

  static async verifyOnPage(page: Page): Promise<AddNewPrisonSummaryPage> {
    const summaryPage = new AddNewPrisonSummaryPage(page)
    await summaryPage.checkOnPage()
    return summaryPage
  }
}
