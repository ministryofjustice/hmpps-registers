import { type Locator, type Page } from '@playwright/test'
import AbstractPage from '../../abstractPage'

/** A field chosen from a list of radio buttons, such as court type or accessible access */
export type ChoiceField = {
  /** the radio buttons' name, for example 'courtType' */
  name: string
  /** how the field is named in the page heading, for example 'court type' */
  label: string
}

/** The update page for a field chosen from a list of radio buttons. The pages share one layout. */
export default class UpdateAgencyChoicePage extends AbstractPage {
  readonly caption: Locator

  readonly options: Locator

  readonly checkedOptions: Locator

  readonly error: Locator

  readonly errorSummary: Locator

  readonly saveButton: Locator

  readonly cancelLink: Locator

  private constructor(page: Page, field: ChoiceField, agencyName: string) {
    super(page, `Update ${field.label} for ${agencyName}`)
    this.caption = page.locator('.govuk-caption-l')
    this.options = page.locator(`input[name=${field.name}]`)
    this.checkedOptions = page.locator(`input[name=${field.name}]:checked`)
    this.error = page.locator(`#${field.name}-error`)
    this.errorSummary = page.locator('[data-qa-errors]')
    this.saveButton = page.getByTestId('continue-button')
    this.cancelLink = page.getByTestId('cancel-button')
  }

  static async verifyOnPage(page: Page, field: ChoiceField, agencyName: string): Promise<UpdateAgencyChoicePage> {
    const updatePage = new UpdateAgencyChoicePage(page, field, agencyName)
    await updatePage.checkOnPage()
    return updatePage
  }

  option(value: string): Locator {
    return this.options.and(this.page.locator(`[value="${value}"]`))
  }

  optionLabel(value: string): Locator {
    return this.page.locator('.govuk-radios__item', { has: this.option(value) }).locator('label')
  }

  /** Changes an option's value to one that is not in the list, as someone tampering with the form might */
  async tamperWithOption(value: string, newValue: string): Promise<void> {
    await this.option(value).evaluate((input, replacement) => input.setAttribute('value', replacement), newValue)
  }

  /** Clears the selection, which a user cannot do once an option is chosen */
  async clearSelection(): Promise<void> {
    await this.options.evaluateAll(inputs =>
      inputs.forEach(input => {
        const radio = input as HTMLInputElement
        radio.checked = false
      }),
    )
  }
}
