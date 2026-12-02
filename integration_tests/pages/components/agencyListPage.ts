import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import HomePage from '../homePage'

/** What a register's list page needs to know about the register */
export type Register = {
  /** the list page's heading, for example 'Hospital Register' */
  title: string
  /** the register's path, for example '/hospital-register' */
  path: string
  /** the test ID of the table of agencies */
  tableTestId: string
  /** the test ID of the link to add an agency */
  addLinkTestId: string
  /** the test ID of the message shown when there are none */
  emptyTestId: string
}

export const approvedPremisesRegister: Register = {
  title: 'Approved Premises Register',
  path: '/approved-premises-register',
  tableTestId: 'approved-premises',
  addLinkTestId: 'add-approved-premises-link',
  emptyTestId: 'no-approved-premises',
}

export const hospitalRegister: Register = {
  title: 'Hospital Register',
  path: '/hospital-register',
  tableTestId: 'hospitals',
  addLinkTestId: 'add-hospital-link',
  emptyTestId: 'no-hospitals',
}

export const otherAgencyRegister: Register = {
  title: 'Other Agency Register',
  path: '/other-agency-register',
  tableTestId: 'other-agencies',
  addLinkTestId: 'add-other-agency-link',
  emptyTestId: 'no-other-agencies',
}

export const policeCustodySuiteRegister: Register = {
  title: 'Police Custody Suite Register',
  path: '/police-custody-suite-register',
  tableTestId: 'police-custody-suites',
  addLinkTestId: 'add-police-custody-suite-link',
  emptyTestId: 'no-police-custody-suites',
}

export const probationOfficeRegister: Register = {
  title: 'Probation Office Register',
  path: '/probation-office-register',
  tableTestId: 'probation-offices',
  addLinkTestId: 'add-probation-office-link',
  emptyTestId: 'no-probation-offices',
}

/**
 * The list page of a register other than prisons and courts. These registers share one layout: a table of agencies
 * with a filter on whether they are active and on their name, and sometimes other filters.
 */
export default class AgencyListPage extends AbstractPage {
  readonly register: Register

  readonly tableHeaders: Locator

  readonly noAgenciesMessage: Locator

  readonly mojFilter: Locator

  readonly showFilterButton: Locator

  readonly hideFilterButton: Locator

  readonly applyFilterButton: Locator

  readonly allFilter: Locator

  readonly activeFilter: Locator

  readonly inactiveFilter: Locator

  readonly textSearchFilter: Locator

  readonly addLink: Locator

  private constructor(page: Page, register: Register) {
    super(page, register.title)
    this.register = register
    this.tableHeaders = page.getByTestId(register.tableTestId).locator('thead th')
    this.noAgenciesMessage = page.getByTestId(register.emptyTestId)
    this.mojFilter = page.locator('div.moj-filter')
    this.showFilterButton = page.getByRole('button', { name: 'Show filter' })
    this.hideFilterButton = page.getByRole('button', { name: 'Hide filter' })
    this.applyFilterButton = page.getByRole('button', { name: 'Apply filters' })
    this.allFilter = page.locator('#active')
    this.activeFilter = page.locator('#active-2')
    this.inactiveFilter = page.locator('#active-3')
    this.textSearchFilter = page.locator('#textSearch')
    this.addLink = page.getByTestId(register.addLinkTestId)
  }

  static async verifyOnPage(page: Page, register: Register): Promise<AgencyListPage> {
    const listPage = new AgencyListPage(page, register)
    await listPage.checkOnPage()
    return listPage
  }

  /** Follows the register's link from the home page */
  static async openFromHomePage(page: Page, register: Register): Promise<AgencyListPage> {
    await HomePage.verifyOnPage(page)
    await page.locator(`[href="${register.path}"]`).click()
    return AgencyListPage.verifyOnPage(page, register)
  }

  /** The cells of a row of the table, in column order */
  row(rowNumber: number): Locator {
    return this.page.getByTestId(this.register.tableTestId).locator('tbody tr').nth(rowNumber).locator('td')
  }

  viewLink(agencyId: string): Locator {
    return this.page.locator(`[href="${this.register.path}/details?id=${agencyId}"]`).first()
  }

  /** The tag that removes a selected filter, for example 'Active' or the search text */
  removeFilterTag(text: string): Locator {
    return this.page.locator('.moj-filter-tags').getByRole('link', { name: `Remove this filter ${text}`, exact: true })
  }
}
