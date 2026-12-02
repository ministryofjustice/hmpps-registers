import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import UpdateAgencyChoicePage from '../pages/components/edit/updateAgencyChoicePage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  description: 'Sheffield Main Crown Court',
  active: true,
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
  active: true,
  cjitCode: 'C00SH00',
  areaCode: 'A1',
  regionCode: 'R1',
  geographicalAreaCode: 'G1',
  localAuthorityCode: 'L1',
  payrollRegionCode: 'P1',
  courtTypeCode: 'CC',
}

const options = [
  ['NONE', 'No accessible access'],
  ['ACCESSIBLE', 'Yes, access is accessible'],
  ['BY_ARRANGEMENT_ONLY', 'Yes, but by arrangement only'],
  ['WHEELCHAIR_ACCESS', 'Has wheelchair access'],
  ['UNKNOWN', "Don't know"],
]

const accessibleAccessField = { name: 'accessibleAccess', label: 'accessible access' }

const updatedCourts = () => hmppsAgencyRegisterApi.getUpdatedCourts(court.courtId)

test.describe('Court register - update accessible access', () => {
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
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateLink('accessible-access').click()
    return UpdateAgencyChoicePage.verifyOnPage(page, accessibleAccessField, court.courtName)
  }

  test('will show an update link and all five options with the current value selected', async ({ page }) => {
    await expect(details.updateLink('accessible-access')).toContainText('Update')
    await expect(details.updateLink('accessible-access')).toHaveAttribute(
      'href',
      '/court-register/accessible-access/update?id=SHFCC',
    )

    const updatePage = await openUpdatePage(page)
    await expect(updatePage.caption).toContainText('Update accessible access')
    await expect(updatePage.options).toHaveCount(options.length)
    await Promise.all(options.map(([value, label]) => expect(updatePage.optionLabel(value)).toContainText(label)))
    await expect(updatePage.option('ACCESSIBLE')).toBeChecked()
    await expect(updatePage.saveButton).toContainText('Confirm and save')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will cancel without changing the court', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.option('NONE').check()
    await updatePage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([])
  })

  test("will select Don't know when the current value is null", async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, accessibleAccess: null })
    await expect((await openUpdatePage(page)).option('UNKNOWN')).toBeChecked()
  })

  test('will require a selection and allow correction', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.clearSelection()
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toContainText('Select an accessible access option')
    await expect(updatePage.error).toContainText('Select an accessible access option')
    await expect(updatePage.checkedOptions).toHaveCount(0)
    expect(await updatedCourts()).toEqual([])

    await updatePage.option('NONE').check()
    await updatePage.saveButton.click()
    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([{ ...unchangedFields, accessibleAccess: 'NONE' }])
  })

  test('will reject an invalid accessible access code without calling the update endpoint', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.tamperWithOption('NONE', 'INVALID')
    await updatePage.option('INVALID').check()
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('Select a valid accessible access option')
    expect(await updatedCourts()).toEqual([])
  })

  options.forEach(([value, label]) => {
    test(`will save "${label}" and preserve the other court details`, async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await updatePage.option(value).check()
      await updatePage.saveButton.click()

      const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
      await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
      await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
      // "Don't know" is sent as no value
      expect(await updatedCourts()).toEqual([
        value === 'UNKNOWN' ? unchangedFields : { ...unchangedFields, accessibleAccess: value },
      ])
    })
  })

  test('will show API validation errors, retain the selection and allow retry', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCourtMutationError({
      courtId: court.courtId,
      endpoint: '',
      method: 'PUT',
      userMessage: 'Accessible access could not be updated',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.option('UNKNOWN').check()
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('Accessible access could not be updated')
    await expect(updatePage.option('UNKNOWN')).toBeChecked()

    await hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId)
    await updatePage.option('WHEELCHAIR_ACCESS').check()
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    const updates = await updatedCourts()
    expect(updates).toHaveLength(2)
    expect(updates).toEqual(
      expect.arrayContaining([unchangedFields, { ...unchangedFields, accessibleAccess: 'WHEELCHAIR_ACCESS' }]),
    )
  })

  test('will reset to the current API value on a fresh visit', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCourtMutationError({
      courtId: court.courtId,
      endpoint: '',
      method: 'PUT',
      userMessage: 'Accessible access could not be updated',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.option('NONE').check()
    await updatePage.saveButton.click()
    await expect(updatePage.error).toBeVisible()
    await updatePage.cancelLink.click()

    await expect((await openUpdatePage(page)).option('ACCESSIBLE')).toBeChecked()
  })
})
