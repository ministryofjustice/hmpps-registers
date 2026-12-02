import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

export type AddAgencyReferenceField = 'area' | 'region' | 'geographicalArea' | 'localAuthority' | 'payrollRegion'

/** The headings of the steps that every register's add journey shares */
export const sharedStepTitles = {
  cjitCode: 'Enter CJIT code',
  accessibleAccess: 'Select accessible access',
  area: 'Select area',
  region: 'Select region',
  geographicalArea: 'Select geographical area',
  localAuthority: 'Select local authority',
  payrollRegion: 'Select payroll region',
}

/**
 * A step of a register's add journey before check answers, for any register other than prisons and courts. Each
 * register uses one template for all its steps, so one page object covers them all and takes the step's heading.
 */
export default class AddAgencyStepPage extends AbstractPage {
  readonly backLink: Locator

  readonly continueButton: Locator

  readonly cancelLink: Locator

  readonly errorSummary: Locator

  private constructor(page: Page, title: string) {
    super(page, title)
    this.backLink = page.getByTestId('back-link')
    this.continueButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
    this.errorSummary = page.locator('.govuk-error-summary')
  }

  static async verifyOnPage(page: Page, title: string): Promise<AddAgencyStepPage> {
    const stepPage = new AddAgencyStepPage(page, title)
    await stepPage.checkOnPage()
    return stepPage
  }

  /** A text input by its ID, for example 'hospitalName' */
  input(id: string): Locator {
    return this.page.locator(`#${id}`)
  }

  /** The error message for a field, for example 'hospitalName' */
  error(id: string): Locator {
    return this.page.locator(`#${id}-error`)
  }

  /** A radio button, for example option('highSecurity', 'true') */
  option(name: string, value: string): Locator {
    return this.page.locator(`input[name=${name}][value="${value}"]`)
  }

  /**
   * The autocomplete on a reference data step, such as area or local authority. The page's script replaces the
   * server's plain input with the autocomplete once the page has loaded, so the input is found by its combobox role.
   */
  reference(field: AddAgencyReferenceField) {
    return {
      input: this.page.locator(`input#${field}[role=combobox]`),
      code: this.page.locator(`#${field}Code`),
      error: this.page.locator(`#${field}-error`),
      suggestion: (description: string) =>
        this.page.locator(`#${field}__listbox`).getByRole('option', { name: description, exact: true }),
    }
  }
}
