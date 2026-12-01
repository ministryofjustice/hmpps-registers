import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi, { moorlandPrison } from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AllPrisonsPage from '../pages/prison-register/allPrisonsPage'

test.describe('Prison register - prison list navigation', () => {
  let allPrisons: AllPrisonsPage

  test.beforeEach(async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([moorlandPrison])
    await signIn(page)
    allPrisons = await AllPrisonsPage.openFromHomePage(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  /** Applies the filter, then shows it again so the next step can read or change it */
  const applyAndReopenFilter = async () => {
    await allPrisons.applyFilterButton.click()
    await allPrisons.showFilterButton.click()
  }

  test('Will display a page of prisons', async () => {
    const { id, name, active, types } = allPrisons.prison(0)
    await expect(id).toContainText(moorlandPrison.prisonId)
    await expect(name).toContainText(moorlandPrison.prisonName)
    await expect(active).toContainText('Active')
    await expect(types).toContainText('HMP, YOI')
  })

  test('Will display filter', async () => {
    await allPrisons.showFilterButton.click()
    await expect(allPrisons.mojFilter).toBeVisible()
    await allPrisons.hideFilterButton.click()
    await expect(allPrisons.mojFilter).toBeHidden()
  })

  test('Will change the active filter', async ({ page }) => {
    // Check the filter defaults to all prisons
    await allPrisons.showFilterButton.click()
    await expect(allPrisons.allFilter).toHaveAttribute('type', 'radio')
    await expect(allPrisons.allFilter).toBeChecked()
    await expect(allPrisons.activeFilter).toHaveAttribute('type', 'radio')
    await expect(allPrisons.activeFilter).not.toBeChecked()
    await expect(allPrisons.inactiveFilter).toHaveAttribute('type', 'radio')
    await expect(allPrisons.inactiveFilter).not.toBeChecked()
    await expect(allPrisons.lthseFilter).toHaveAttribute('type', 'checkbox')
    await expect(allPrisons.lthseFilter).not.toBeChecked()
    // Set filter to active prisons only
    await allPrisons.activeFilter.click()
    await applyAndReopenFilter()
    // Check the active prisons filter has been applied
    await expect(allPrisons.allFilter).not.toBeChecked()
    await expect(allPrisons.activeFilter).toBeChecked()
    await expect(page).toHaveURL(/active=true/)
  })

  test('Will remove the active filter when cancelling via the tag', async ({ page }) => {
    // Filter on active prisons
    await allPrisons.showFilterButton.click()
    await allPrisons.activeFilter.click()
    await applyAndReopenFilter()
    await expect(allPrisons.activeFilter).toBeChecked()
    // Cancel the active prisons by clicking on the filter tag
    await allPrisons.removeFilterTag('Active').click()
    await allPrisons.showFilterButton.click()
    // Check that the filter is no longer applied
    await expect(allPrisons.removeFilterTag('Active')).toHaveCount(0)
    await expect(allPrisons.activeFilter).not.toBeChecked()
    await expect(allPrisons.allFilter).toBeChecked()
    await expect(page).not.toHaveURL(/active=true/)
  })

  test('Will change the text search filter', async ({ page }) => {
    // Check there is no filter on text search by default
    await allPrisons.showFilterButton.click()
    await expect(allPrisons.textSearchFilter).toHaveValue('')
    // Filter on search text
    await allPrisons.textSearchFilter.fill('Albany')
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(allPrisons.textSearchFilter).toHaveValue('Albany')
    await expect(page).toHaveURL(/textSearch=Albany/)
  })

  test('Will remove the text search filter when cancelling via the tag', async ({ page }) => {
    // Filter on text search
    await allPrisons.showFilterButton.click()
    await allPrisons.textSearchFilter.fill('Albany')
    await applyAndReopenFilter()
    // Cancel the text search filter by clicking on the filter tag
    await allPrisons.removeFilterTag('Albany').click()
    await allPrisons.showFilterButton.click()
    // Check we are not filtering on prisons
    await expect(allPrisons.removeFilterTag('Albany')).toHaveCount(0)
    await expect(allPrisons.textSearchFilter).toHaveValue('')
    await expect(page).not.toHaveURL(/textSearch=Albany/)
  })

  test('Will change the gender filter', async ({ page }) => {
    // Check the filter defaults to all prisons
    await allPrisons.showFilterButton.click()
    await expect(allPrisons.maleFilter).toHaveAttribute('type', 'checkbox')
    await expect(allPrisons.maleFilter).toBeChecked()
    await expect(allPrisons.femaleFilter).toHaveAttribute('type', 'checkbox')
    await expect(allPrisons.femaleFilter).toBeChecked()
    // Filter on female prisons only
    await allPrisons.maleFilter.click()
    await applyAndReopenFilter()
    // Check the female prisons filter has been applied
    await expect(allPrisons.maleFilter).not.toBeChecked()
    await expect(allPrisons.femaleFilter).toBeChecked()
    await expect(page).toHaveURL(/genders=FEMALE/)
    // Add back in male prisons
    await allPrisons.maleFilter.click()
    await applyAndReopenFilter()
    // Check the filter has reset
    await expect(allPrisons.maleFilter).toBeChecked()
    await expect(allPrisons.femaleFilter).toBeChecked()
    // Filter on male prisons only
    await allPrisons.femaleFilter.click()
    await applyAndReopenFilter()
    // Check the male prisons filter has been applied
    await expect(allPrisons.maleFilter).toBeChecked()
    await expect(allPrisons.femaleFilter).not.toBeChecked()
    await expect(page).toHaveURL(/genders=MALE/)
    // Untick male so both are unchecked
    await allPrisons.maleFilter.click()
    await applyAndReopenFilter()
    // Check both checkboxes have been reset and now checked
    await expect(allPrisons.maleFilter).toBeChecked()
    await expect(allPrisons.femaleFilter).toBeChecked()
  })

  test('Will remove the gender filter when cancelling via the tag', async ({ page }) => {
    // Filter on female prison
    await allPrisons.showFilterButton.click()
    await allPrisons.maleFilter.click()
    await applyAndReopenFilter()
    // Cancel the gender filter by clicking on the filter tag
    await allPrisons.removeFilterTag('Female').click()
    await allPrisons.showFilterButton.click()
    // Check we are not filtering on gender
    await expect(allPrisons.removeFilterTag('Female')).toHaveCount(0)
    await expect(allPrisons.femaleFilter).toBeChecked()
    await expect(page).not.toHaveURL(/genders=FEMALE/)
  })

  test('Will change the prison type filter', async ({ page }) => {
    // Check there is no filter on prison type by default
    await allPrisons.showFilterButton.click()
    await expect(allPrisons.hmpFilter).toHaveAttribute('type', 'checkbox')
    await expect(allPrisons.hmpFilter).not.toBeChecked()
    await expect(allPrisons.yoiFilter).toHaveAttribute('type', 'checkbox')
    await expect(allPrisons.yoiFilter).not.toBeChecked()
    // Filter on hmp and yoi prisons only
    await allPrisons.hmpFilter.click()
    await allPrisons.yoiFilter.click()
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(allPrisons.hmpFilter).toBeChecked()
    await expect(allPrisons.yoiFilter).toBeChecked()
    await expect(page).toHaveURL(/prisonTypeCodes=HMP/)
    await expect(page).toHaveURL(/prisonTypeCodes=YOI/)
  })

  test('Will remove the prison type filter when cancelling via the tag', async ({ page }) => {
    // Filter on hmp prison
    await allPrisons.showFilterButton.click()
    await allPrisons.hmpFilter.click()
    await allPrisons.lthseFilter.click()
    await applyAndReopenFilter()
    // Cancel the type filter by clicking on the filter tag
    await allPrisons.removeFilterTag('HMP').click()
    await allPrisons.showFilterButton.click()
    await allPrisons.removeFilterTag('LTHSE').click()
    // Check we are not filtering on type
    await expect(allPrisons.removeFilterTag('HMP')).toHaveCount(0)
    await expect(allPrisons.hmpFilter).not.toBeChecked()
    await expect(allPrisons.lthseFilter).not.toBeChecked()
    await expect(page).not.toHaveURL(/prisonTypeCodes=HMP/)
  })

  test('Will remove one from a combination of filter tags', async ({ page }) => {
    // Filter on active prisons, named Albany, and male
    await allPrisons.showFilterButton.click()
    await allPrisons.activeFilter.click()
    await allPrisons.textSearchFilter.fill('Albany')
    await allPrisons.femaleFilter.click()
    await allPrisons.lthseFilter.click()
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(allPrisons.activeFilter).toBeChecked()
    await expect(allPrisons.textSearchFilter).toHaveValue('Albany')
    await expect(page).toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Albany/)
    await expect(page).toHaveURL(/genders=MALE/)
    await expect(page).toHaveURL(/lthse=true/)
    // Cancel the active prison filter by clicking on the filter tag
    await allPrisons.removeFilterTag('Active').click()
    await allPrisons.showFilterButton.click()
    // Check we are now only filtered on Albany and male
    await expect(allPrisons.activeFilter).not.toBeChecked()
    await expect(allPrisons.textSearchFilter).toHaveValue('Albany')
    await expect(page).not.toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Albany/)
    await expect(page).toHaveURL(/genders=MALE/)
    await expect(page).toHaveURL(/lthse=true/)
  })
})
