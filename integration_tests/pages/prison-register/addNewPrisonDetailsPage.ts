import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export default class AddNewPrisonDetailsPage extends AbstractPage {
  readonly id: Locator

  readonly name: Locator

  readonly welshName: Locator

  readonly contractedYes: Locator

  readonly lthseYes: Locator

  readonly errorSummary: Locator

  readonly continueButton: Locator

  private constructor(page: Page) {
    super(page, 'Add a new prison - main details')
    this.id = page.locator('#id')
    this.name = page.locator('#name')
    this.welshName = page.getByTestId('prison-name-in-welsh')
    this.contractedYes = page.locator('input[name="contracted"][value="yes"]')
    this.lthseYes = page.locator('input[name="lthse"][value="yes"]')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.continueButton = page.getByRole('button', { name: 'Continue', exact: true })
  }

  static async verifyOnPage(page: Page): Promise<AddNewPrisonDetailsPage> {
    const detailsPage = new AddNewPrisonDetailsPage(page)
    await detailsPage.checkOnPage()
    return detailsPage
  }

  /** The gender checkbox, 'male' or 'female' */
  gender(gender: string): Locator {
    return this.page.locator(`input[name="gender"][value="${gender}"]`)
  }

  /** The prison type checkbox, for example 'HMP' or 'STC' */
  prisonType(code: string): Locator {
    return this.page.locator(`input[name="prisonTypes"][value="${code}"]`)
  }

  operatorRadio(operatorId: number): Locator {
    return this.page.locator(`input[name="operator"][value="${operatorId}"]`)
  }
}
