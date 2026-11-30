import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

export default class UpdateAgencyCjitCodePage extends AbstractPage {
  readonly cjitCode: Locator

  readonly error: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, agencyName: string) {
    super(page, `Update CJIT code for ${agencyName}`)
    this.cjitCode = page.locator('#cjitCode')
    this.error = page.locator('#cjitCode-error')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, agencyName: string): Promise<UpdateAgencyCjitCodePage> {
    const updatePage = new UpdateAgencyCjitCodePage(page, agencyName)
    await updatePage.checkOnPage()
    return updatePage
  }
}
