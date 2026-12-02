import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import UpdateAgencyActivePage from '../pages/components/edit/updateAgencyActivePage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  active: false,
  inactiveDate: '2024-01-31',
  description: 'Sheffield Main Crown Court',
  cjitCode: 'C00SH00',
  accessibleAccess: 'ACCESSIBLE',
  courtType: { code: 'CC', description: 'Crown Court' },
  area: { code: 'A1', description: 'Area' },
  region: { code: 'R1', description: 'Region' },
  geographicalArea: { code: 'G1', description: 'Geographical area' },
  localAuthority: { code: 'L1', description: 'Local authority' },
  payrollRegion: { code: 'P1', description: 'Payroll region' },
})

const unchangedFields = {
  courtName: court.courtName,
  description: court.description,
  cjitCode: court.cjitCode,
  accessibleAccess: court.accessibleAccess,
  courtTypeCode: 'CC',
  areaCode: 'A1',
  regionCode: 'R1',
  geographicalAreaCode: 'G1',
  localAuthorityCode: 'L1',
  payrollRegionCode: 'P1',
}

const updatedCourts = () => hmppsAgencyRegisterApi.getUpdatedCourts(court.courtId)

test.describe('Court register - update active status', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openUpdatePage = async (page: Page) => {
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateLink('active').click()
    return UpdateAgencyActivePage.verifyOnPage(page, court.courtName)
  }

  test('will link both status and deactivation date to the same prefilled page', async ({ page }) => {
    await expect(details.updateLink('active')).toHaveAttribute('href', '/court-register/active/update?id=SHFCC')
    await expect(details.updateLink('inactive-date')).toHaveAttribute('href', '/court-register/active/update?id=SHFCC')
    await details.updateLink('inactive-date').click()

    const updatePage = await UpdateAgencyActivePage.verifyOnPage(page, court.courtName)
    await expect(updatePage.inactive).toBeChecked()
    await expect(updatePage.date).toBeVisible()
    await expect(updatePage.day).toHaveValue('31')
    await expect(updatePage.month).toHaveValue('1')
    await expect(updatePage.year).toHaveValue('2024')
  })

  test('will reveal and hide the date fields as the radio selection changes', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.active.check()
    await expect(updatePage.date).toBeHidden()
    await updatePage.inactive.check()
    await expect(updatePage.date).toBeVisible()
    await expect(updatePage.day).toHaveValue('31')
  })

  test('will default the deactivation date to today when it is not provided', async ({ page }) => {
    const today = new Date()
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, active: true, inactiveDate: null })
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.active).toBeChecked()
    await expect(updatePage.date).toBeHidden()
    await updatePage.inactive.check()
    await expect(updatePage.day).toHaveValue(String(today.getDate()))
    await expect(updatePage.month).toHaveValue(String(today.getMonth() + 1))
    await expect(updatePage.year).toHaveValue(String(today.getFullYear()))
  })

  test('will cancel without calling the update endpoint', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.active.check()
    await updatePage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([])
  })

  test('will require a valid status', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    // a value that is not one of the options, as someone tampering with the form might send
    await updatePage.active.evaluate(input => input.setAttribute('value', 'invalid'))
    await page.locator('input[name=active][value=invalid]').check()
    await updatePage.saveButton.click()

    await expect(updatePage.statusError).toContainText('Select active or inactive')
    expect(await updatedCourts()).toEqual([])
  })

  test('will require all date fields when inactive and retain cleared values', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.enterDate('', '', '')
    await updatePage.saveButton.click()

    await expect(updatePage.dateError).toContainText('Enter the date deactivated, including a day, month and year')
    await expect(updatePage.inactive).toBeChecked()
    await expect(updatePage.date).toBeVisible()
    await expect(updatePage.day).toHaveValue('')
    await expect(updatePage.month).toHaveValue('')
    await expect(updatePage.year).toHaveValue('')
    expect(await updatedCourts()).toEqual([])
  })

  test('will reject an impossible date and save a corrected leap day', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.day.fill('30')
    await updatePage.month.fill('2')
    await updatePage.saveButton.click()

    await expect(updatePage.dateError).toContainText('Date deactivated must be a real date')
    await expect(updatePage.day).toHaveValue('30')
    expect(await updatedCourts()).toEqual([])

    await updatePage.day.fill('29')
    await updatePage.saveButton.click()
    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([{ ...unchangedFields, active: false, inactiveDate: '2024-02-29' }])
  })

  test('will reactivate the court and omit the previous inactive date even if submitted fields are invalid', async ({
    page,
  }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.year.fill('invalid')
    await updatePage.active.check()
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    expect(await updatedCourts()).toEqual([{ ...unchangedFields, active: true }])
  })

  test('will deactivate an active court and display the new date on the details page', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, active: true, inactiveDate: null })
    const updatePage = await openUpdatePage(page)
    await updatePage.inactive.check()
    await updatePage.enterDate('12', '10', '2025')
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, active: false, inactiveDate: '2025-10-12' })
    await updatePage.saveButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(updated.value('Active')).toContainText('Inactive')
    await expect(updated.value('Date deactivated')).toContainText('12 October 2025')
    expect(await updatedCourts()).toEqual([{ ...unchangedFields, active: false, inactiveDate: '2025-10-12' }])
  })

  test('will retain the status and date after API rejection and allow retry', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCourtMutationError({
      courtId: court.courtId,
      endpoint: '',
      method: 'PUT',
      userMessage: 'Court status could not be updated',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.day.fill('15')
    await updatePage.saveButton.click()

    await expect(updatePage.statusError).toContainText('Court status could not be updated')
    await expect(updatePage.inactive).toBeChecked()
    await expect(updatePage.day).toHaveValue('15')

    await hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId)
    await updatePage.saveButton.click()
    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([
      { ...unchangedFields, active: false, inactiveDate: '2024-01-15' },
      { ...unchangedFields, active: false, inactiveDate: '2024-01-15' },
    ])
  })
})
