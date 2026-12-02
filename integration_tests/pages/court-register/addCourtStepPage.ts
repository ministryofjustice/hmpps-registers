import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../abstractPage'

export type AddCourtReferenceField = 'area' | 'region' | 'geographicalArea' | 'localAuthority' | 'payrollRegion'

const stepTitles = {
  details: 'Enter court details',
  courtType: 'Select court type',
  accessibleAccess: 'Select accessible access',
  cjitCode: 'Enter CJIT code',
  area: 'Select area',
  region: 'Select region',
  geographicalArea: 'Select geographical area',
  localAuthority: 'Select local authority',
  payrollRegion: 'Select payroll region',
}

export type AddCourtStep = keyof typeof stepTitles

/**
 * A step of the add court journey before check answers. Every step uses the same template, so one page object covers
 * them all and takes the step to check the heading.
 */
export default class AddCourtStepPage extends AbstractPage {
  readonly backLink: Locator

  readonly continueButton: Locator

  readonly cancelLink: Locator

  readonly errorSummary: Locator

  readonly courtId: Locator

  readonly courtIdError: Locator

  readonly courtName: Locator

  readonly courtNameError: Locator

  readonly description: Locator

  readonly descriptionError: Locator

  readonly courtTypeOptions: Locator

  readonly courtTypeError: Locator

  readonly accessibleAccessOptions: Locator

  readonly accessibleAccessError: Locator

  readonly cjitCode: Locator

  readonly cjitCodeError: Locator

  private constructor(page: Page, step: AddCourtStep) {
    super(page, stepTitles[step])
    this.backLink = page.getByTestId('back-link')
    this.continueButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
    this.errorSummary = page.locator('.govuk-error-summary')
    this.courtId = page.locator('#courtId')
    this.courtIdError = page.locator('#courtId-error')
    this.courtName = page.locator('#courtName')
    this.courtNameError = page.locator('#courtName-error')
    this.description = page.locator('#description')
    this.descriptionError = page.locator('#description-error')
    this.courtTypeOptions = page.locator('input[name=courtType]')
    this.courtTypeError = page.locator('#courtType-error')
    this.accessibleAccessOptions = page.locator('input[name=accessibleAccess]')
    this.accessibleAccessError = page.locator('#accessibleAccess-error')
    this.cjitCode = page.locator('#cjitCode')
    this.cjitCodeError = page.locator('#cjitCode-error')
  }

  static async verifyOnPage(page: Page, step: AddCourtStep): Promise<AddCourtStepPage> {
    const stepPage = new AddCourtStepPage(page, step)
    await stepPage.checkOnPage()
    return stepPage
  }

  courtType(code: string): Locator {
    return this.page.locator(`input[name=courtType][value="${code}"]`)
  }

  accessibleAccess(value: string): Locator {
    return this.page.locator(`input[name=accessibleAccess][value="${value}"]`)
  }

  /**
   * The autocomplete on a reference data step, such as area or local authority. The page's script replaces the
   * server's plain input with the autocomplete once the page has loaded, so the input is found by its combobox role.
   */
  reference(field: AddCourtReferenceField) {
    return {
      input: this.page.locator(`input#${field}[role=combobox]`),
      code: this.page.locator(`#${field}Code`),
      error: this.page.locator(`#${field}-error`),
      suggestion: (description: string) =>
        this.page.locator(`#${field}__listbox`).getByRole('option', { name: description, exact: true }),
    }
  }
}
