import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi, { sheffieldPecsAgency } from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { otherAgencyRegister } from '../pages/components/agencyListPage'

test.describe('Other agency register - other agency list navigation', () => {
  let list: AgencyListPage

  test.beforeEach(async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetOtherAgencies([sheffieldPecsAgency])
    await signIn(page)
    list = await AgencyListPage.openFromHomePage(page, otherAgencyRegister)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  /** Applies the filter, then shows it again so the next step can read or change it */
  const applyAndReopenFilter = async () => {
    await list.applyFilterButton.click()
    await list.showFilterButton.click()
  }

  const typeFilter = (type: 'PECS' | 'AIRPORT') => list.page.locator(`input[value="${type}"]`)

  test('Will display a page of other agencies', async () => {
    await expect(list.tableHeaders).toHaveText(['Code', 'Name', 'Active', 'Type'])
    await expect(list.row(0)).toHaveText([
      sheffieldPecsAgency.agencyId,
      sheffieldPecsAgency.agencyName,
      'Active',
      'Prisoner Escort Custody Service',
    ])
  })

  test('Will display filter', async () => {
    await list.showFilterButton.click()
    await expect(list.mojFilter).toBeVisible()
    await list.hideFilterButton.click()
    await expect(list.mojFilter).toBeHidden()
  })

  test('Will change the active filter', async ({ page }) => {
    // Check the filter defaults to all other agencies
    await list.showFilterButton.click()
    await expect(list.allFilter).toHaveAttribute('type', 'radio')
    await expect(list.allFilter).toBeChecked()
    await expect(list.activeFilter).toHaveAttribute('type', 'radio')
    await expect(list.activeFilter).not.toBeChecked()
    await expect(list.inactiveFilter).toHaveAttribute('type', 'radio')
    await expect(list.inactiveFilter).not.toBeChecked()
    await list.activeFilter.click()
    await applyAndReopenFilter()
    // Check the active other agencies filter has been applied
    await expect(list.allFilter).not.toBeChecked()
    await expect(list.activeFilter).toBeChecked()
    await expect(page).toHaveURL(/active=true/)
  })

  test('Will remove the active filter when cancelling via the tag', async ({ page }) => {
    // Filter on active other agencies
    await list.showFilterButton.click()
    await list.activeFilter.click()
    await applyAndReopenFilter()
    await expect(list.activeFilter).toBeChecked()
    // Cancel the active other agencies by clicking on the filter tag
    await list.removeFilterTag('Active').click()
    await list.showFilterButton.click()
    // Check that the filter is no longer applied
    await expect(list.removeFilterTag('Active')).toHaveCount(0)
    await expect(list.activeFilter).not.toBeChecked()
    await expect(list.allFilter).toBeChecked()
    await expect(page).not.toHaveURL(/active=true/)
  })

  test('Will change the text search filter', async ({ page }) => {
    // Check there is no filter on text search by default
    await list.showFilterButton.click()
    await expect(list.textSearchFilter).toHaveValue('')
    // Filter on search text
    await list.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(list.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).toHaveURL(/textSearch=Sheffield/)
  })

  test('Will remove the text search filter when cancelling via the tag', async ({ page }) => {
    // Filter on text search
    await list.showFilterButton.click()
    await list.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter()
    // Cancel the text search filter by clicking on the filter tag
    await list.removeFilterTag('Sheffield').click()
    await list.showFilterButton.click()
    // Check we are not filtering on text
    await expect(list.removeFilterTag('Sheffield')).toHaveCount(0)
    await expect(list.textSearchFilter).toHaveValue('')
    await expect(page).not.toHaveURL(/textSearch=Sheffield/)
  })

  test('Will change the other agency type filter', async ({ page }) => {
    // Check there is no filter on other agency type by default
    await list.showFilterButton.click()
    await expect(typeFilter('PECS')).toHaveAttribute('type', 'checkbox')
    await expect(typeFilter('PECS')).not.toBeChecked()
    await expect(typeFilter('AIRPORT')).toHaveAttribute('type', 'checkbox')
    await expect(typeFilter('AIRPORT')).not.toBeChecked()
    // Filter on PECS and airport agencies only
    await typeFilter('PECS').check()
    await typeFilter('AIRPORT').check()
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(typeFilter('PECS')).toBeChecked()
    await expect(typeFilter('AIRPORT')).toBeChecked()
    await expect(page).toHaveURL(/otherAgencyTypeCodes=PECS/)
    await expect(page).toHaveURL(/otherAgencyTypeCodes=AIRPORT/)
  })

  test('Will remove the other agency type filter when cancelling via the tag', async ({ page }) => {
    // Filter on PECS
    await list.showFilterButton.click()
    await typeFilter('PECS').check()
    await applyAndReopenFilter()
    await expect(typeFilter('PECS')).toBeChecked()
    // Cancel the type filter by clicking on the filter tag
    await list.removeFilterTag('PECS').click()
    await list.showFilterButton.click()
    // Check we are not filtering on type
    await expect(list.removeFilterTag('PECS')).toHaveCount(0)
    await expect(typeFilter('PECS')).not.toBeChecked()
    await expect(page).not.toHaveURL(/otherAgencyTypeCodes=PECS/)
  })

  test('Will remove one from a combination of filter tags', async ({ page }) => {
    // Filter on active other agencies, named Sheffield
    await list.showFilterButton.click()
    await list.activeFilter.click()
    await list.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(list.activeFilter).toBeChecked()
    await expect(list.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Sheffield/)
    // Cancel the active other agency filter by clicking on the filter tag
    await list.removeFilterTag('Active').click()
    await list.showFilterButton.click()
    // Check we are now only filtered on Sheffield
    await expect(list.activeFilter).not.toBeChecked()
    await expect(list.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).not.toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Sheffield/)
  })
})
