import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

/** Adds or updates a department's contact details. Only adding offers a choice of department type. */
export default class DepartmentContactDetailsPage extends AbstractPage {
  readonly emailAddress: Locator

  readonly phoneNumber: Locator

  readonly webAddress: Locator

  /** the error message shown against each field */
  readonly error: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.emailAddress = page.getByTestId('emailAddress')
    this.phoneNumber = page.getByTestId('phoneNumber')
    this.webAddress = page.getByTestId('webAddress')
    this.error = page.locator('.govuk-error-message')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, title: string): Promise<DepartmentContactDetailsPage> {
    const contactPage = new DepartmentContactDetailsPage(page, title)
    await contactPage.checkOnPage()
    return contactPage
  }

  /** The department type radio, for example 'SOCIAL_VISIT' */
  departmentType(type: string): Locator {
    return this.page.locator(`input[name="departmentType"][value="${type}"]`)
  }
}
