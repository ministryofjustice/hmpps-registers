import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export default class AddNewPrisonFinishedPage extends AbstractPage {
  readonly message: Locator

  private constructor(page: Page) {
    super(page, 'Add a new prison - finished')
    this.message = page.getByTestId('message')
  }

  static async verifyOnPage(page: Page): Promise<AddNewPrisonFinishedPage> {
    const finishedPage = new AddNewPrisonFinishedPage(page)
    await finishedPage.checkOnPage()
    return finishedPage
  }
}
