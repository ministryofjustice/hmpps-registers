import { expect, type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import AgencyListPage, { type Register } from './agencyListPage'

/** The details page of an agency in a register other than prisons and courts. Its heading is the agency's name. */
export default class AgencyDetailsPage extends AbstractPage {
  readonly createdConfirmation: Locator

  readonly updatedConfirmation: Locator

  private constructor(page: Page, agencyName: string) {
    super(page, agencyName)
    this.createdConfirmation = page.getByTestId('confirm-created')
    this.updatedConfirmation = page.getByTestId('confirm-updated')
  }

  /**
   * Checks the whole heading, because the update pages' headings also contain the agency's name, such as
   * 'Update contact for <name>'.
   */
  static async verifyOnPage(page: Page, agencyName: string): Promise<AgencyDetailsPage> {
    const detailsPage = new AgencyDetailsPage(page, agencyName)
    await detailsPage.checkOnPage()
    await expect(detailsPage.heading).toHaveText(agencyName)
    return detailsPage
  }

  /** Opens the agency from the register's list, checking that its link shows the agency's name */
  static async openFromHomePage(
    page: Page,
    register: Register,
    agency: { id: string; name: string },
  ): Promise<AgencyDetailsPage> {
    const list = await AgencyListPage.openFromHomePage(page, register)
    await expect(list.viewLink(agency.id)).toContainText(agency.name)
    await list.viewLink(agency.id).click()
    return AgencyDetailsPage.verifyOnPage(page, agency.name)
  }

  /** A link or button by its test ID, for example 'update-name-link' or 'delete-hospital-button' */
  link(testId: string): Locator {
    return this.page.getByTestId(testId)
  }

  /** The values shown against a summary list key, for example 'Name'. Repeated keys give one value for each row. */
  value(key: string): Locator {
    return this.rows(key).locator('dd.govuk-summary-list__value')
  }

  /** The summary list rows with this key, including their update and delete links */
  rows(key: string): Locator {
    return this.page.locator('.govuk-summary-list__row', { has: this.page.locator(`dt:text-is("${key}")`) })
  }
}
