import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

const contacts = {
  address: {
    title: 'Delete address',
    section: 'address-details-section',
    idField: 'addressId',
    button: 'Delete address',
  },
  email: {
    title: 'Delete email address',
    section: 'email-details-section',
    idField: 'emailId',
    button: 'Delete email',
  },
  phone: {
    title: 'Delete phone number',
    section: 'phone-details-section',
    idField: 'phoneId',
    button: 'Delete phone number',
  },
}

export type AgencyContact = keyof typeof contacts

/** The confirmation page for deleting an address, email address or phone number in any register */
export default class DeleteAgencyContactPage extends AbstractPage {
  readonly caption: Locator

  /** the address, email address or phone number being deleted */
  readonly details: Locator

  /** the hidden field holding the ID of what is being deleted */
  readonly contactId: Locator

  readonly deleteButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, contact: AgencyContact, agencyName: string) {
    super(page, `${contacts[contact].title} for ${agencyName}`)
    this.caption = page.locator('.govuk-caption-l')
    this.details = page.getByTestId(contacts[contact].section)
    this.contactId = page.locator(`input[name=${contacts[contact].idField}]`)
    this.deleteButton = page.getByRole('button', { name: contacts[contact].button, exact: true })
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, contact: AgencyContact, agencyName: string): Promise<DeleteAgencyContactPage> {
    const deletePage = new DeleteAgencyContactPage(page, contact, agencyName)
    await deletePage.checkOnPage()
    return deletePage
  }
}
