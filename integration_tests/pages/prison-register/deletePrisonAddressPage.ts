import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

/** Confirms deleting an address, or only its Welsh version. Only the heading differs. */
export default class DeletePrisonAddressPage extends AbstractPage {
  /** the address to be deleted: the English one on the address page, the Welsh one on the Welsh address page */
  readonly address: Locator

  readonly deleteButton: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.address = page.locator('.address-details').first()
    this.deleteButton = page.getByRole('button', { name: 'Delete address' })
  }

  static async verifyOnPage(page: Page, title: string): Promise<DeletePrisonAddressPage> {
    const deletePage = new DeletePrisonAddressPage(page, title)
    await deletePage.checkOnPage()
    return deletePage
  }
}
