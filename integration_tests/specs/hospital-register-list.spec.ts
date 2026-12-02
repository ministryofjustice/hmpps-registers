import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi, { rampton } from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { hospitalRegister } from '../pages/components/agencyListPage'
import hospitalData from '../../server/routes/testutils/mockHospitalData'

const sheffieldHospital = hospitalData.hospital({
  hospitalId: 'SHEFH',
  hospitalName: 'Sheffield Hospital',
  active: false,
  highSecurity: false,
})

test.describe('Hospital register - hospital list navigation', () => {
  let list: AgencyListPage

  test.beforeEach(async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetHospitals([rampton, sheffieldHospital])
    await signIn(page)
    list = await AgencyListPage.openFromHomePage(page, hospitalRegister)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  /** Applies the filter, then shows it again so the next step can read or change it */
  const applyAndReopenFilter = async () => {
    await list.applyFilterButton.click()
    await list.showFilterButton.click()
  }

  const highSecurityFilter = (option: 'all' | 'yes' | 'no') =>
    list.page.locator({ all: '#highSecurity', yes: '#highSecurity-2', no: '#highSecurity-3' }[option])

  test('Will display a page of hospitals', async () => {
    await expect(list.row(0)).toHaveText([rampton.hospitalId, rampton.hospitalName, 'Active', 'Yes'])
    await expect(list.row(1)).toHaveText([
      sheffieldHospital.hospitalId,
      sheffieldHospital.hospitalName,
      'Inactive',
      'No',
    ])
  })

  test('Will display filter', async () => {
    await list.showFilterButton.click()
    await expect(list.mojFilter).toBeVisible()
    await list.hideFilterButton.click()
    await expect(list.mojFilter).toBeHidden()
  })

  test('Will change the active filter', async ({ page }) => {
    // Check the filter defaults to all hospitals
    await list.showFilterButton.click()
    await expect(list.allFilter).toHaveAttribute('type', 'radio')
    await expect(list.allFilter).toBeChecked()
    await expect(list.activeFilter).toHaveAttribute('type', 'radio')
    await expect(list.activeFilter).not.toBeChecked()
    await expect(list.inactiveFilter).toHaveAttribute('type', 'radio')
    await expect(list.inactiveFilter).not.toBeChecked()
    await list.activeFilter.click()
    await applyAndReopenFilter()
    // Check the active hospitals filter has been applied
    await expect(list.allFilter).not.toBeChecked()
    await expect(list.activeFilter).toBeChecked()
    await expect(page).toHaveURL(/active=true/)
  })

  test('Will remove the active filter when cancelling via the tag', async ({ page }) => {
    // Filter on active hospitals
    await list.showFilterButton.click()
    await list.activeFilter.click()
    await applyAndReopenFilter()
    await expect(list.activeFilter).toBeChecked()
    // Cancel the active hospitals by clicking on the filter tag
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

  test('Will change the high security filter', async ({ page }) => {
    // Check the filter defaults to all hospitals
    await list.showFilterButton.click()
    await expect(highSecurityFilter('all')).toHaveAttribute('type', 'radio')
    await expect(highSecurityFilter('all')).toBeChecked()
    await expect(highSecurityFilter('yes')).toHaveAttribute('type', 'radio')
    await expect(highSecurityFilter('yes')).not.toBeChecked()
    await expect(highSecurityFilter('no')).toHaveAttribute('type', 'radio')
    await expect(highSecurityFilter('no')).not.toBeChecked()
    // Filter on high security hospitals only
    await highSecurityFilter('yes').click()
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(highSecurityFilter('all')).not.toBeChecked()
    await expect(highSecurityFilter('yes')).toBeChecked()
    await expect(page).toHaveURL(/highSecurity=true/)
  })

  test('Will filter on hospitals that are not high security', async ({ page }) => {
    await list.showFilterButton.click()
    await highSecurityFilter('no').click()
    await applyAndReopenFilter()
    await expect(highSecurityFilter('no')).toBeChecked()
    await expect(list.removeFilterTag('Not high security')).toBeVisible()
    await expect(page).toHaveURL(/highSecurity=false/)
  })

  test('Will remove the high security filter when cancelling via the tag', async ({ page }) => {
    // Filter on high security hospitals
    await list.showFilterButton.click()
    await highSecurityFilter('yes').click()
    await applyAndReopenFilter()
    // Cancel the high security filter by clicking on the filter tag
    await list.removeFilterTag('High security').click()
    await list.showFilterButton.click()
    // Check we are not filtering on high security
    await expect(list.removeFilterTag('High security')).toHaveCount(0)
    await expect(highSecurityFilter('all')).toBeChecked()
    await expect(page).not.toHaveURL(/highSecurity=true/)
  })

  test('Will remove one from a combination of filter tags', async ({ page }) => {
    // Filter on active, high security hospitals named Rampton
    await list.showFilterButton.click()
    await list.activeFilter.click()
    await highSecurityFilter('yes').click()
    await list.textSearchFilter.fill('Rampton')
    await applyAndReopenFilter()
    // Check the filter has been applied
    await expect(list.activeFilter).toBeChecked()
    await expect(highSecurityFilter('yes')).toBeChecked()
    await expect(list.textSearchFilter).toHaveValue('Rampton')
    await expect(page).toHaveURL(/active=true/)
    await expect(page).toHaveURL(/highSecurity=true/)
    await expect(page).toHaveURL(/textSearch=Rampton/)
    // Cancel the high security filter by clicking on the filter tag
    await list.removeFilterTag('High security').click()
    await list.showFilterButton.click()
    // Check the other filters are still applied
    await expect(highSecurityFilter('all')).toBeChecked()
    await expect(list.activeFilter).toBeChecked()
    await expect(list.textSearchFilter).toHaveValue('Rampton')
    await expect(page).not.toHaveURL(/highSecurity=true/)
    await expect(page).toHaveURL(/active=true/)
    await expect(page).toHaveURL(/textSearch=Rampton/)
  })
})
