import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export default class UpdatePrisonDetailPage extends AbstractPage {
  readonly name: Locator

  readonly description: Locator

  readonly welshName: Locator

  readonly maleCheckbox: Locator

  readonly femaleCheckbox: Locator

  readonly hmpCheckbox: Locator

  readonly yoiCheckbox: Locator

  readonly stcCheckbox: Locator

  readonly contractedYes: Locator

  readonly contractedNo: Locator

  readonly operatorSection: Locator

  readonly lthseYes: Locator

  readonly lthseNo: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.name = page.locator('#name')
    this.description = page.locator('#description')
    this.welshName = page.locator('#prisonNameInWelsh')
    this.maleCheckbox = page.locator('input[value="male"]')
    this.femaleCheckbox = page.locator('input[value="female"]')
    this.hmpCheckbox = page.locator('input[value="HMP"]')
    this.yoiCheckbox = page.locator('input[value="YOI"]')
    this.stcCheckbox = page.locator('input[value="STC"]')
    this.contractedYes = page.locator('input[name="contracted"][value="yes"]')
    this.contractedNo = page.locator('input[name="contracted"][value="no"]')
    this.operatorSection = page.locator('#conditional-contracted')
    this.lthseYes = page.locator('input[name="lthse"][value="yes"]')
    this.lthseNo = page.locator('input[name="lthse"][value="no"]')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, title: string): Promise<UpdatePrisonDetailPage> {
    const updatePage = new UpdatePrisonDetailPage(page, title)
    await updatePage.checkOnPage()
    return updatePage
  }

  operatorRadio(operatorId: number): Locator {
    return this.page.locator(`input[name="operator"][value="${operatorId}"]`)
  }
}
