import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { policeCustodySuiteRegister } from '../pages/components/agencyListPage'
import policeCustodySuiteData from '../../server/routes/testutils/mockPoliceCustodySuiteData'

const sheffield = policeCustodySuiteData.policeCustodySuite({
  policeCustodySuiteId: 'SHFPCS',
  policeCustodySuiteName: 'Sheffield Police Custody Suite',
  active: true,
})

const leeds = policeCustodySuiteData.policeCustodySuite({
  policeCustodySuiteId: 'LDSPCS',
  policeCustodySuiteName: 'Leeds Police Custody Suite',
  active: false,
})

test.describe('Police custody suite register - police custody suite list navigation', () => {
  test.beforeEach(async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetPoliceCustodySuites([sheffield, leeds])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  /** Applies the filter, then shows it again so the next step can read or change it */
  const applyAndReopenFilter = async (list: AgencyListPage) => {
    await list.applyFilterButton.click()
    await list.showFilterButton.click()
  }

  test('Will display a page of police custody suites', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    await expect(list.tableHeaders).toHaveText(['Code', 'Name', 'Active'])
    await expect(list.row(0)).toHaveText([sheffield.policeCustodySuiteId, sheffield.policeCustodySuiteName, 'Active'])
    await expect(list.row(1)).toHaveText([leeds.policeCustodySuiteId, leeds.policeCustodySuiteName, 'Inactive'])
  })

  test('Will display a message when there are no police custody suites', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetPoliceCustodySuites([])
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)
    await expect(list.noAgenciesMessage).toContainText('There are no police custody suites')
  })

  test('Will display filter with only active and text search options', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    await list.showFilterButton.click()
    await expect(list.mojFilter).toBeVisible()
    await expect(list.textSearchFilter).toBeVisible()
    await expect(list.allFilter).toBeVisible()
    await expect(list.mojFilter.locator('input[type=radio]')).toHaveCount(3)
    await expect(list.mojFilter.locator('input[type=checkbox]')).toHaveCount(0)
    await list.hideFilterButton.click()
    await expect(list.mojFilter).toBeHidden()
  })

  test('Will change the active filter', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    // Check the filter defaults to all police custody suites
    await list.showFilterButton.click()
    await expect(list.allFilter).toHaveAttribute('type', 'radio')
    await expect(list.allFilter).toBeChecked()
    await expect(list.activeFilter).toHaveAttribute('type', 'radio')
    await expect(list.activeFilter).not.toBeChecked()
    await expect(list.inactiveFilter).toHaveAttribute('type', 'radio')
    await expect(list.inactiveFilter).not.toBeChecked()
    await list.activeFilter.click()
    await applyAndReopenFilter(list)
    // Check the active filter has been applied
    await expect(list.allFilter).not.toBeChecked()
    await expect(list.activeFilter).toBeChecked()
    await expect(page).toHaveURL(/active=true/)
  })

  test('Will remove the active filter when cancelling via the tag', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    // Filter on active police custody suites
    await list.showFilterButton.click()
    await list.activeFilter.click()
    await applyAndReopenFilter(list)
    await expect(list.activeFilter).toBeChecked()
    // Cancel the active filter by clicking on the filter tag
    await list.removeFilterTag('Active').click()
    await list.showFilterButton.click()
    // Check that the filter is no longer applied
    await expect(list.removeFilterTag('Active')).toHaveCount(0)
    await expect(list.activeFilter).not.toBeChecked()
    await expect(list.allFilter).toBeChecked()
    await expect(page).not.toHaveURL(/active=true/)
  })

  test('Will change the text search filter', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    // Check there is no filter on text search by default
    await list.showFilterButton.click()
    await expect(list.textSearchFilter).toHaveValue('')
    // Filter on search text
    await list.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter(list)
    // Check the filter has been applied
    await expect(list.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).toHaveURL(/textSearch=Sheffield/)
  })

  test('Will remove the text search filter when cancelling via the tag', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    // Filter on text search
    await list.showFilterButton.click()
    await list.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter(list)
    // Cancel the text search filter by clicking on the filter tag
    await list.removeFilterTag('Sheffield').click()
    await list.showFilterButton.click()
    // Check we are not filtering on text
    await expect(list.removeFilterTag('Sheffield')).toHaveCount(0)
    await expect(list.textSearchFilter).toHaveValue('')
    await expect(page).not.toHaveURL(/textSearch=Sheffield/)
  })

  test('Will remove one from a combination of filter tags', async ({ page }) => {
    const list = await AgencyListPage.openFromHomePage(page, policeCustodySuiteRegister)

    // Filter on active police custody suites named Sheffield
    await list.showFilterButton.click()
    await list.activeFilter.click()
    await list.textSearchFilter.fill('Sheffield')
    await applyAndReopenFilter(list)
    await expect(page).toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Sheffield/)
    // Cancel the active filter by clicking on the filter tag
    await list.removeFilterTag('Active').click()
    await list.showFilterButton.click()
    // Check the text search filter is still applied
    await expect(list.allFilter).toBeChecked()
    await expect(list.textSearchFilter).toHaveValue('Sheffield')
    await expect(page).not.toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Sheffield/)
  })
})
