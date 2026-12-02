import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** The check answers page at the end of a register's add journey, for any register other than prisons and courts */
export default class AddAgencyCheckAnswersPage extends AbstractPage {
  readonly backLink: Locator

  readonly cancelLink: Locator

  readonly errorSummary: Locator

  readonly createButton: Locator

  private constructor(page: Page, title: string, createButtonTestId: string) {
    super(page, title)
    this.backLink = page.getByTestId('back-link')
    this.cancelLink = page.getByTestId('cancel-button')
    this.errorSummary = page.locator('.govuk-error-summary')
    this.createButton = page.getByTestId(createButtonTestId)
  }

  /**
   * title is the page's heading, for example 'Check your answers before adding a hospital'. createButtonTestId is the
   * test ID of the button that adds the agency, for example 'create-hospital-button'.
   */
  static async verifyOnPage(page: Page, title: string, createButtonTestId: string): Promise<AddAgencyCheckAnswersPage> {
    const checkAnswersPage = new AddAgencyCheckAnswersPage(page, title, createButtonTestId)
    await checkAnswersPage.checkOnPage()
    return checkAnswersPage
  }

  /** The link to change an answer, for example 'hospitalName' or 'area' */
  changeLink(answer: string): Locator {
    return this.page.getByTestId(`change-${answer}-link`)
  }

  value(answer: string): Locator {
    return this.page
      .locator('.govuk-summary-list__row', { has: this.changeLink(answer) })
      .locator('.govuk-summary-list__value')
  }
}
