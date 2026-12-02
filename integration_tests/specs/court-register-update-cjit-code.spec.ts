import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import UpdateAgencyCjitCodePage from '../pages/components/edit/updateAgencyCjitCodePage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  description: 'Sheffield Main Crown Court',
  active: false,
  inactiveDate: '2024-01-31',
  cjitCode: 'C00SH00',
  accessibleAccess: 'ACCESSIBLE',
  courtType: { code: 'CC', description: 'Crown Court' },
  area: { code: 'A1', description: 'Area' },
  region: { code: 'R1', description: 'Region' },
  geographicalArea: { code: 'G1', description: 'Geographical area' },
  localAuthority: { code: 'L1', description: 'Local authority' },
  payrollRegion: { code: 'P1', description: 'Payroll region' },
})

const expectedUpdate = (cjitCode: string) => ({
  courtName: court.courtName,
  description: court.description,
  active: false,
  inactiveDate: '2024-01-31',
  cjitCode,
  accessibleAccess: 'ACCESSIBLE',
  courtTypeCode: 'CC',
  areaCode: 'A1',
  regionCode: 'R1',
  geographicalAreaCode: 'G1',
  localAuthorityCode: 'L1',
  payrollRegionCode: 'P1',
})

const updatedCourts = () => hmppsAgencyRegisterApi.getUpdatedCourts(court.courtId)

test.describe('Court register - update CJIT code', () => {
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
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateLink('cjit-code').click()
    return UpdateAgencyCjitCodePage.verifyOnPage(page, court.courtName)
  }

  test('will show the update link and prefill the current code', async ({ page }) => {
    await expect(details.updateLink('cjit-code')).toContainText('Update')
    await expect(details.updateLink('cjit-code')).toHaveAttribute('href', '/court-register/cjit-code/update?id=SHFCC')
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.cjitCode).toHaveValue('C00SH00')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will cancel without updating the court', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.clear()
    await updatePage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([])
  })

  test('will prefill an empty input when the court has no code', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, cjitCode: null })
    await expect((await openUpdatePage(page)).cjitCode).toHaveValue('')
  })

  test('will reject more than 7 characters, retain input and allow correction', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.fill('ABCDEFGHIJKLM')
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('CJIT code must be 7 characters or fewer')
    await expect(updatePage.errorSummary).toContainText('CJIT code must be 7 characters or fewer')
    await expect(updatePage.cjitCode).toHaveValue('ABCDEFGHIJKLM')
    expect(await updatedCourts()).toEqual([])

    await updatePage.cjitCode.fill('  ABCDEFG  ')
    await updatePage.saveButton.click()
    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    expect(await updatedCourts()).toEqual([expectedUpdate('ABCDEFG')])
  })

  ;['', '   '].forEach(value => {
    test(`will allow clearing the code with ${value ? 'whitespace' : 'an empty value'}`, async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await updatePage.cjitCode.fill(value)
      await updatePage.saveButton.click()

      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      expect(await updatedCourts()).toEqual([expectedUpdate('')])
    })
  })

  test('will display API errors and retain an empty submitted code for retry', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCourtMutationError({
      courtId: court.courtId,
      endpoint: '',
      method: 'PUT',
      userMessage: 'CJIT code could not be updated',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.clear()
    await updatePage.saveButton.click()

    await expect(updatePage.error).toContainText('CJIT code could not be updated')
    await expect(updatePage.cjitCode).toHaveValue('')
    await hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId)
    await updatePage.cjitCode.fill('NEWCODE')
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    const updates = await updatedCourts()
    expect(updates).toHaveLength(2)
    expect(updates).toEqual(expect.arrayContaining([expectedUpdate(''), expectedUpdate('NEWCODE')]))
  })

  test('will reset to the current code on a fresh visit', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.fill('ABCDEFGH')
    await updatePage.saveButton.click()
    await expect(updatePage.error).toBeVisible()
    await updatePage.cancelLink.click()

    await expect((await openUpdatePage(page)).cjitCode).toHaveValue('C00SH00')
  })
})
