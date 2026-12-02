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

const expectedUpdate = (courtTypeCode: string) => ({
  courtName: 'Sheffield Crown Court',
  description: 'Sheffield Main Crown Court',
  active: true,
  cjitCode: 'C00SH00',
  accessibleAccess: 'ACCESSIBLE',
  areaCode: 'A1',
  regionCode: 'R1',
  geographicalAreaCode: 'G1',
  localAuthorityCode: 'L1',
  payrollRegionCode: 'P1',
  courtTypeCode,
})

const courtTypes = [
  ['CACD', 'Court of Appeal - Criminal Division'],
  ['CB', 'Combined Court'],
  ['CC', 'Crown Court'],
  ['CO', 'County Court'],
  ['DCM', 'District Court Marshal'],
  ['GCM', 'General Court Marshal'],
  ['IMM', 'Immigration Court'],
  ['MC', 'Magistrates Court'],
  ['OTHER', 'Courts Outside England and Wales'],
  ['YC', 'Youth Court'],
  ['UNK', 'Unknown'],
]

const courtTypeField = { name: 'courtType', label: 'court type' }

const updatedCourts = () => hmppsAgencyRegisterApi.getUpdatedCourts(court.courtId)

test.describe('Court register - update court type', () => {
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
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateLink('court-type').click()
    return UpdateAgencyChoicePage.verifyOnPage(page, courtTypeField, court.courtName)
  }

  test('will show an update link for the court type', async () => {
    await expect(details.updateLink('court-type')).toContainText('Update')
    await expect(details.updateLink('court-type')).toHaveAttribute('href', '/court-register/court-type/update?id=SHFCC')
  })

  test('will display a radio button for every court type with the current type selected', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.caption).toContainText('Update court type')
    await expect(updatePage.options).toHaveCount(courtTypes.length)
    await Promise.all(
      courtTypes.map(([code, description]) => expect(updatePage.optionLabel(code)).toContainText(description)),
    )
    await expect(updatePage.option('CC')).toBeChecked()
    await expect(updatePage.checkedOptions).toHaveCount(1)
    await expect(updatePage.saveButton).toContainText('Confirm and save')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will return to the court details page when cancelled', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.option('MC').check()
    await updatePage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([])
  })

  test('will require a court type to be selected', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, courtType: null })
    await page.reload()
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.checkedOptions).toHaveCount(0)
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toContainText('Select a court type')
    await expect(updatePage.error).toContainText('Select a court type')
    await expect(page).toHaveURL(/\/court-register\/court-type\/update\?id=SHFCC/)
    expect(await updatedCourts()).toEqual([])
  })

  test('will reject a court type code that is not in the list', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.tamperWithOption('MC', 'XX')
    await updatePage.option('XX').check()
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('Select a valid court type')
    await expect(updatePage.checkedOptions).toHaveCount(0)
    expect(await updatedCourts()).toEqual([])
  })

  test('will send all court fields with the selected court type', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.option('UNK').check()
    await updatePage.saveButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    expect(await updatedCourts()).toEqual([expectedUpdate('UNK')])
  })

  test('will show the API user message, retain the selection and allow a corrected submission', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCourtMutationError({
      courtId: court.courtId,
      endpoint: '',
      method: 'PUT',
      userMessage: 'Court type not allowed',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.option('YC').check()
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('Court type not allowed')
    await expect(updatePage.option('YC')).toBeChecked()

    await hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId)
    await updatePage.option('MC').check()
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    const updates = await updatedCourts()
    expect(updates).toHaveLength(2)
    expect(updates).toEqual(expect.arrayContaining([expectedUpdate('YC'), expectedUpdate('MC')]))
  })
})
