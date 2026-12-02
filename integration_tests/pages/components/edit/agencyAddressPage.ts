import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

export type AgencyAddressFields = {
  addressLine1?: string
  addressLine2?: string
  town?: string
  county?: string
  postcode?: string
  country?: string
}

/**
 * The address form for any register, used both to add an address and to update one. Town and county are autocompletes
 * that search as you type.
 */
export default class AgencyAddressPage extends AbstractPage {
  readonly caption: Locator

  readonly addressId: Locator

  readonly addressLine1: Locator

  readonly addressLine2: Locator

  readonly town: Locator

  readonly townSuggestions: Locator

  readonly county: Locator

  readonly countySuggestions: Locator

  readonly postcode: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, action: 'Add' | 'Update', agencyName: string) {
    super(page, `${action} address for ${agencyName}`)
    this.caption = page.locator('.govuk-caption-l')
    this.addressId = page.locator('input[type=hidden][name=addressId]')
    this.addressLine1 = page.locator('#addressline1')
    this.addressLine2 = page.locator('#addressline2')
    this.town = page.locator('input#addresstown')
    this.townSuggestions = page.locator('#addresstown__listbox .autocomplete__option')
    this.county = page.locator('input#addresscounty')
    this.countySuggestions = page.locator('#addresscounty__listbox .autocomplete__option')
    this.postcode = page.locator('#addresspostcode')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, action: 'Add' | 'Update', agencyName: string): Promise<AgencyAddressPage> {
    const addressPage = new AgencyAddressPage(page, action, agencyName)
    await addressPage.checkOnPage()
    return addressPage
  }

  country(name: string): Locator {
    return this.page.locator(`input[name=addresscountry][value="${name}"]`)
  }

  townSuggestion(description: string): Locator {
    return this.page.locator('#addresstown__listbox').getByRole('option', { name: description, exact: true })
  }

  countySuggestion(description: string): Locator {
    return this.page.locator('#addresscounty__listbox').getByRole('option', { name: description, exact: true })
  }

  /** The error message for a field, for example 'addresstown' */
  error(field: string): Locator {
    return this.page.locator(`#${field}-error`)
  }

  /** Fills in the fields given, leaving the others as they are */
  async enterAddress(address: AgencyAddressFields): Promise<void> {
    if (address.addressLine1 !== undefined) await this.addressLine1.fill(address.addressLine1)
    if (address.addressLine2 !== undefined) await this.addressLine2.fill(address.addressLine2)
    if (address.town !== undefined) await this.town.fill(address.town)
    if (address.county !== undefined) await this.county.fill(address.county)
    if (address.postcode !== undefined) await this.postcode.fill(address.postcode)
    if (address.country !== undefined) await this.country(address.country).check()
  }
}
