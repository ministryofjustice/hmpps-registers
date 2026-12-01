import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

/** The Welsh address form, which is the same when adding and amending. Only the heading differs. */
export default class WelshPrisonAddressPage extends AbstractPage {
  readonly addressLine1: Locator

  readonly addressLine2: Locator

  readonly town: Locator

  readonly county: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.addressLine1 = page.locator('#addressline1inwelsh')
    this.addressLine2 = page.locator('#addressline2inwelsh')
    this.town = page.locator('#addresstowninwelsh')
    this.county = page.locator('#addresscountyinwelsh')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByRole('button', { name: 'Save', exact: true })
  }

  static async verifyOnPage(page: Page, title: string): Promise<WelshPrisonAddressPage> {
    const addressPage = new WelshPrisonAddressPage(page, title)
    await addressPage.checkOnPage()
    return addressPage
  }
}
