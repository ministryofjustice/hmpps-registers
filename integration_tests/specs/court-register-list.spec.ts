import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi, { sheffieldCrownCourt } from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AllCourtsPage from '../pages/court-register/allCourtsPage'

test.describe('Court register - court list navigation', () => {
  let allCourts: AllCourtsPage

  test.beforeEach(async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourts([sheffieldCrownCourt])
    await signIn(page)
    allCourts = await AllCourtsPage.openFromHomePage(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  /** Applies the filter, then shows it again so the next step can read or change it */
  const applyAndReopenFilter = async () => {
    await allCourts.applyFilterButton.click()
    await allCourts.showFilterButton.click()
  }

  test('Will display a page of courts', async () => {
    const { id, name, active, type } = allCourts.court(0)
    await expect(id).toContainText(sheffieldCrownCourt.courtId)
    await expect(name).toContainText(sheffieldCrownCourt.courtName)
    await expect(active).toContainText('Active')
    await expect(type).toContainText('Crown Court')
  })

  test('Will display filter', async () => {
    await allCourts.showFilterButton.click()
    await expect(allCourts.mojFilter).toBeVisible()
    await allCourts.hideFilterButton.click()
    await expect(allCourts.mojFilter).toBeHidden()
  })

  test('Will change the active filter', async ({ page }) => {
    // Check the filter defaults to all courts
    await allCourts.showFilterButton.click()
    await expect(allCourts.allFilter).toHaveAttribute('type', 'radio')
    await expect(allCourts.allFilter).toBeChecked()
    await expect(allCourts.activeFilter).toHaveAttribute('type', 'radio')
    await expect(allCourts.activeFilter).not.toBeChecked()
    await expect(allCourts.inactiveFilter).toHaveAttribute('type', 'radio')
    await expect(allCourts.inactiveFilter).not.toBeChecked()
    await allCourts.activeFilter.click()
    await applyAndReopenFilter()
    // Check the active courts filter has been applied
    await expect(allCourts.allFilter).not.toBeChecked()
    await expect(allCourts.activeFilter).toBeChecked()
    await expect(page).toHaveURL(/active=true/)
  })

  test('Will remove the active filter when cancelling via the tag', async ({ page }) => {
    // Filter on active courts
    await allCourts.showFilterButton.click()
    await allCourts.activeFilter.click()
    await applyAndReopenFilter()
    await expect(allCourts.activeFilter).toBeChecked()
    // Cancel the active courts filter by clicking on the filter tag
    await allCourts.removeFilterTag('Active').click()
    await allCourts.showFilterButton.click()
    // Check that the filter is no longer applied
    await expect(allCourts.removeFilterTag('Active')).toHaveCount(0)
    await expect(allCourts.activeFilter).not.toBeChecked()
    await expect(allCourts.allFilter).toBeChecked()
    await expect(page).not.toHaveURL(/active=true/)
  })

  test('Will change the text search filter', async ({ page }) => {
    // Check there is no filter on text search by default
    await allCourts.showFilterButton.click()
    await expect(allCourts.textSearchFilter).toHaveValue('')
    // Filter on search text
    await allCourts.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(allCourts.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).toHaveURL(/textSearch=Sheffield/)
  })

  test('Will remove the text search filter when cancelling via the tag', async ({ page }) => {
    // Filter on text search
    await allCourts.showFilterButton.click()
    await allCourts.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter()
    // Cancel the text search filter by clicking on the filter tag
    await allCourts.removeFilterTag('Sheffield').click()
    await allCourts.showFilterButton.click()
    // Check we are not filtering on text
    await expect(allCourts.removeFilterTag('Sheffield')).toHaveCount(0)
    await expect(allCourts.textSearchFilter).toHaveValue('')
    await expect(page).not.toHaveURL(/textSearch=Sheffield/)
  })

  test('Will change the court type filter', async ({ page }) => {
    // Check there is no filter on court type by default
    await allCourts.showFilterButton.click()
    await expect(allCourts.crownCourtFilter).toHaveAttribute('type', 'checkbox')
    await expect(allCourts.crownCourtFilter).not.toBeChecked()
    await expect(allCourts.magistratesFilter).toHaveAttribute('type', 'checkbox')
    await expect(allCourts.magistratesFilter).not.toBeChecked()
    // Filter on crown courts and magistrates courts only
    await allCourts.crownCourtFilter.click()
    await allCourts.magistratesFilter.click()
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(allCourts.crownCourtFilter).toBeChecked()
    await expect(allCourts.magistratesFilter).toBeChecked()
    await expect(page).toHaveURL(/courtTypeCodes=CC/)
    await expect(page).toHaveURL(/courtTypeCodes=MC/)
  })

  test('Will remove the court type filter when cancelling via the tag', async ({ page }) => {
    // Filter on crown courts
    await allCourts.showFilterButton.click()
    await allCourts.crownCourtFilter.click()
    await applyAndReopenFilter()
    // Cancel the court type filter by clicking on the filter tag
    await allCourts.removeFilterTag('CC').click()
    await allCourts.showFilterButton.click()
    // Check we are not filtering on court type
    await expect(allCourts.removeFilterTag('CC')).toHaveCount(0)
    await expect(allCourts.crownCourtFilter).not.toBeChecked()
    await expect(page).not.toHaveURL(/courtTypeCodes=CC/)
  })

  test('Will remove one from a combination of filter tags', async ({ page }) => {
    // Filter on active courts named Sheffield
    await allCourts.showFilterButton.click()
    await allCourts.activeFilter.click()
    await allCourts.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(allCourts.activeFilter).toBeChecked()
    await expect(allCourts.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Sheffield/)
    // Cancel the active courts filter by clicking on the filter tag
    await allCourts.removeFilterTag('Active').click()
    await allCourts.showFilterButton.click()
    // Check we are now only filtered on Sheffield
    await expect(allCourts.activeFilter).not.toBeChecked()
    await expect(allCourts.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).not.toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Sheffield/)
  })
})
