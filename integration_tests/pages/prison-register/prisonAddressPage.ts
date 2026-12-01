import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export type AddressEntry = {
  addressLine1?: string
  addressLine2?: string
  town?: string
  county?: string
  postcode?: string
  country?: string
}

/**
 * The address form, which is the same when adding a new prison, adding an address to a prison and amending one.
 * Only the heading and the button differ.
 */
export default class PrisonAddressPage extends AbstractPage {
  readonly addressLine1: Locator

  readonly addressLine2: Locator

  readonly town: Locator

  readonly county: Locator

  readonly postcode: Locator

  readonly errorSummary: Locator

  /** 'Save' when adding to or amending an existing prison */
  readonly saveButton: Locator

  /** 'Continue' when adding a new prison */
  readonly continueButton: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.addressLine1 = page.locator('#addressline1')
    this.addressLine2 = page.locator('#addressline2')
    this.town = page.locator('#addresstown')
    this.county = page.locator('#addresscounty')
    this.postcode = page.locator('#addresspostcode')
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByRole('button', { name: 'Save', exact: true })
    this.continueButton = page.getByRole('button', { name: 'Continue', exact: true })
  }

  static async verifyOnPage(page: Page, title: string): Promise<PrisonAddressPage> {
    const addressPage = new PrisonAddressPage(page, title)
    await addressPage.checkOnPage()
    return addressPage
  }

  /** The country radio, for example 'England' */
  country(name: string): Locator {
    return this.page.locator(`input[name="addresscountry"][value="${name}"]`)
  }

  /** Fills in the fields given, leaving the others as they are */
  async enterAddress(address: AddressEntry): Promise<void> {
    if (address.addressLine1 !== undefined) await this.addressLine1.fill(address.addressLine1)
    if (address.addressLine2 !== undefined) await this.addressLine2.fill(address.addressLine2)
    if (address.town !== undefined) await this.town.fill(address.town)
    if (address.county !== undefined) await this.county.fill(address.county)
    if (address.postcode !== undefined) await this.postcode.fill(address.postcode)
    if (address.country !== undefined) await this.country(address.country).check()
  }
}
