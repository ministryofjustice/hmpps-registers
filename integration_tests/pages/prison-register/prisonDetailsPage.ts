import { expect, type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'
import AllPrisonsPage from './allPrisonsPage'

export default class PrisonDetailsPage extends AbstractPage {
  readonly prisonDetailsSection: Locator

  readonly departmentsSection: Locator

  readonly addDepartmentLink: Locator

  readonly updateNameLink: Locator

  readonly updateDescriptionLink: Locator

  readonly updateWelshNameLink: Locator

  readonly updateGenderLink: Locator

  readonly updatePrisonTypesLink: Locator

  readonly updateContractedLink: Locator

  readonly updateOperatorLink: Locator

  readonly updateLthseLink: Locator

  readonly updateCjitCodeLink: Locator

  readonly updateAreaLink: Locator

  readonly updateRegionLink: Locator

  readonly updateGeographicalAreaLink: Locator

  readonly updateLocalAuthorityLink: Locator

  readonly updatePayrollRegionLink: Locator

  readonly prisonUpdatedConfirmationBlock: Locator

  readonly activatedConfirmationBlock: Locator

  readonly deactivatedConfirmationBlock: Locator

  private constructor(page: Page, prisonName: string) {
    super(page, prisonName)
    this.prisonDetailsSection = page.getByTestId('prison-summary-section')
    this.departmentsSection = page.getByTestId('departments-section')
    this.addDepartmentLink = page.getByTestId('add-department-link')
    this.updateNameLink = page.getByTestId('update-name-link')
    this.updateDescriptionLink = page.getByTestId('update-description-link')
    this.updateWelshNameLink = page.getByTestId('update-welsh-name-link')
    this.updateGenderLink = page.getByTestId('update-gender-link')
    this.updatePrisonTypesLink = page.getByTestId('update-prison-types-link')
    this.updateContractedLink = page.getByTestId('update-contracted-link')
    this.updateOperatorLink = page.getByTestId('update-operator-link')
    this.updateLthseLink = page.getByTestId('update-lthse-link')
    this.updateCjitCodeLink = page.getByTestId('update-cjit-code-link')
    this.updateAreaLink = page.getByTestId('update-area-link')
    this.updateRegionLink = page.getByTestId('update-region-link')
    this.updateGeographicalAreaLink = page.getByTestId('update-geographical-area-link')
    this.updateLocalAuthorityLink = page.getByTestId('update-local-authority-link')
    this.updatePayrollRegionLink = page.getByTestId('update-payroll-region-link')
    this.prisonUpdatedConfirmationBlock = page.getByTestId('confirm-updated')
    this.activatedConfirmationBlock = page.getByTestId('confirm-prison-activation')
    this.deactivatedConfirmationBlock = page.getByTestId('confirm-prison-deactivation')
  }

  /**
   * Checks the summary section as well as the heading, because the update pages' headings also contain the
   * prison name.
   */
  static async verifyOnPage(page: Page, prisonName: string): Promise<PrisonDetailsPage> {
    const detailsPage = new PrisonDetailsPage(page, prisonName)
    await detailsPage.checkOnPage()
    await expect(detailsPage.prisonDetailsSection).toBeVisible()
    return detailsPage
  }

  /** Opens the prison from the prison list, checking that its link shows the prison's name */
  static async openFromHomePage(
    page: Page,
    prison: { prisonId: string; prisonName: string },
  ): Promise<PrisonDetailsPage> {
    const allPrisons = await AllPrisonsPage.openFromHomePage(page)
    const link = allPrisons.viewPrisonLink(prison.prisonId)
    await expect(link).toContainText(prison.prisonName)
    await link.click()
    return PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
  }

  addressDetailsSection(addressId: string): Locator {
    return this.page.getByTestId(`address-details-section-${addressId}`)
  }

  updateDepartmentLink(type: string): Locator {
    return this.page.getByTestId(`update-department-link-${type}`)
  }

  deleteDepartmentLink(type: string): Locator {
    return this.page.getByTestId(`delete-department-link-${type}`)
  }

  markAsInactiveButton(prisonId: string): Locator {
    return this.page.getByTestId(`mark-as-inactive-${prisonId}`)
  }

  markAsActiveButton(prisonId: string): Locator {
    return this.page.getByTestId(`mark-as-active-${prisonId}`)
  }

  addWelshAddressLink(addressId: string): Locator {
    return this.page.getByTestId(`add-welsh-address-link-${addressId}`)
  }

  addPrisonAddressLink(prisonId: string): Locator {
    return this.page.getByTestId(`add-prison-address-link-${prisonId}`)
  }

  deletePrisonAddressLink(addressId: string): Locator {
    return this.page.getByTestId(`delete-address-details-link-${addressId}`)
  }

  amendAddressDetailsLink(addressId: string): Locator {
    return this.page.getByTestId(`amend-address-details-link-${addressId}`)
  }

  amendWelshAddressDetailsLink(addressId: string): Locator {
    return this.page.getByTestId(`amend-welsh-address-details-link-${addressId}`)
  }

  deleteWelshAddressDetailsLink(addressId: string): Locator {
    return this.page.getByTestId(`delete-welsh-address-details-link-${addressId}`)
  }
}
