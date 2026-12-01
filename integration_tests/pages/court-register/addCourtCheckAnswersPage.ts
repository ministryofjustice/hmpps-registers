import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import { type AddCourtReferenceField } from './addCourtStepPage'

export type AddCourtAnswer =
  'courtId' | 'courtName' | 'description' | 'courtType' | 'accessibleAccess' | 'cjitCode' | AddCourtReferenceField

export default class AddCourtCheckAnswersPage extends AbstractPage {
  readonly backLink: Locator

  readonly cancelLink: Locator

  readonly createCourtButton: Locator

  private constructor(page: Page) {
    super(page, 'Check your answers before adding a court')
    this.backLink = page.getByTestId('back-link')
    this.cancelLink = page.getByTestId('cancel-button')
    this.createCourtButton = page.getByTestId('create-court-button')
  }

  static async verifyOnPage(page: Page): Promise<AddCourtCheckAnswersPage> {
    const checkAnswersPage = new AddCourtCheckAnswersPage(page)
    await checkAnswersPage.checkOnPage()
    return checkAnswersPage
  }

  changeLink(answer: AddCourtAnswer): Locator {
    return this.page.getByTestId(`change-${answer}-link`)
  }

  value(answer: AddCourtAnswer): Locator {
    return this.page
      .locator('.govuk-summary-list__row', { has: this.changeLink(answer) })
      .locator('.govuk-summary-list__value')
  }
}
