import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

export default class UpdateAgencyNameDescriptionPage extends AbstractPage {
  readonly caption: Locator

  readonly name: Locator

  readonly nameError: Locator

  readonly description: Locator

  readonly descriptionError: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, agencyName: string) {
    super(page, `Update name and description for ${agencyName}`)
    this.caption = page.locator('.govuk-caption-l')
    this.name = page.locator('#name')
    this.nameError = page.locator('#name-error')
    this.description = page.locator('#description')
    this.descriptionError = page.locator('#description-error')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, agencyName: string): Promise<UpdateAgencyNameDescriptionPage> {
    const updatePage = new UpdateAgencyNameDescriptionPage(page, agencyName)
    await updatePage.checkOnPage()
    return updatePage
  }
}
