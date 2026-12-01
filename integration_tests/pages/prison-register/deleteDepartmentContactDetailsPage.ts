import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export default class DeleteDepartmentContactDetailsPage extends AbstractPage {
  readonly details: Locator

  readonly deleteButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.details = page.getByTestId('department-details-section')
    this.deleteButton = page.getByTestId('delete-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, title: string): Promise<DeleteDepartmentContactDetailsPage> {
    const deletePage = new DeleteDepartmentContactDetailsPage(page, title)
    await deletePage.checkOnPage()
    return deletePage
  }
}
