import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** A reference data field chosen with an autocomplete, such as area or local authority */
export type ReferenceField = {
  /** the id of the autocomplete input, for example 'localAuthority' */
  id: string
  /** how the field is named in page headings and messages, for example 'local authority' */
  label: string
}

/**
 * The update page for any reference data field (area, region, geographical area, local authority and payroll
 * region). They share one layout, with element ids taken from the field.
 */
export default class UpdateAgencyReferencePage extends AbstractPage {
  /**
   * The autocomplete text input. The page's script replaces the server's plain input with this once the page has
   * loaded, so it is found by its combobox role to avoid typing into the plain input just before it is removed.
   */
  readonly input: Locator

  /** the hidden input holding the selected code */
  readonly code: Locator

  readonly suggestionList: Locator

  readonly error: Locator

  readonly searchStatus: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, field: ReferenceField, agencyName: string) {
    super(page, `Update ${field.label} for ${agencyName}`)
    this.input = page.locator(`input#${field.id}[role=combobox]`)
    this.code = page.locator(`#${field.id}Code`)
    this.suggestionList = page.locator(`#${field.id}__listbox`)
    this.error = page.locator(`#${field.id}-error`)
    this.searchStatus = page.locator(`#${field.id}-search-status`)
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, field: ReferenceField, agencyName: string): Promise<UpdateAgencyReferencePage> {
    const updatePage = new UpdateAgencyReferencePage(page, field, agencyName)
    await updatePage.checkOnPage()
    return updatePage
  }

  suggestion(description: string): Locator {
    return this.suggestionList.getByRole('option', { name: description, exact: true })
  }
}
