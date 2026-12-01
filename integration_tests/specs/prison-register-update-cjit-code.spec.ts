import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import UpdateAgencyCjitCodePage from '../pages/components/edit/updateAgencyCjitCodePage'
import prisonData from '../../server/routes/testutils/mockPrisonData'

const prison = prisonData.prisonDetails({
  prisonId: 'MDI',
  prisonName: 'HMP Moorland',
  cjitCode: 'C00MD00',
  area: areas[0],
  region: regions[0],
  geographicalArea: areas[1],
  localAuthority: localAuthorities[0],
  payrollRegion: payrollRegions[0],
})

const expectedUpdate = (cjitCode: string) => ({
  cjitCode,
  areaCode: areas[0].code,
  regionCode: regions[0].code,
  geographicalAreaCode: areas[1].code,
  localAuthorityCode: localAuthorities[0].code,
  payrollRegionCode: payrollRegions[0].code,
})

const updatedPrisonAreas = () => hmppsAgencyRegisterApi.getUpdatedPrisonAreas(prison.prisonId)

test.describe('Prison register - update CJIT code', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
      hmppsAgencyRegisterApi.stubUpdatePrisonArea(prison.prisonId),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, prison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openUpdatePage = async (page: Page) => {
    await details.updateCjitCodeLink.click()
    return UpdateAgencyCjitCodePage.verifyOnPage(page, prison.prisonName)
  }

  test('will link to the update page and prefill the current code', async ({ page }) => {
    await expect(details.updateCjitCodeLink).toHaveAttribute('href', '/prison-register/cjit-code/update?id=MDI')
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.cjitCode).toHaveValue('C00MD00')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/prison-register/details?id=MDI')
  })

  test('will cancel without updating the prison', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.clear()
    await updatePage.cancelLink.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisonAreas()).toEqual([])
  })

  test('will reject more than 7 characters, retain input and allow correction', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.fill('ABCDEFGHIJKLM')
    await updatePage.saveButton.click()

    const withErrors = await UpdateAgencyCjitCodePage.verifyOnPage(page, prison.prisonName)
    await expect(withErrors.error).toContainText('CJIT code must be 7 characters or fewer')
    await expect(withErrors.cjitCode).toHaveValue('ABCDEFGHIJKLM')
    expect(await updatedPrisonAreas()).toEqual([])

    await withErrors.cjitCode.fill('  ABCDEFG  ')
    await withErrors.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(page).toHaveURL(/\/prison-register\/details\?id=MDI&action=UPDATED/)
    expect(await updatedPrisonAreas()).toEqual([expectedUpdate('ABCDEFG')])
  })

  test('will allow clearing the code', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.clear()
    await updatePage.saveButton.click()

    await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    expect(await updatedPrisonAreas()).toEqual([expectedUpdate('')])
  })

  test('will display API errors and retain the submitted code', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubUpdatePrisonAreaError({
      prisonId: prison.prisonId,
      userMessage: 'CJIT code could not be updated',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.cjitCode.fill('NEWCODE')
    await updatePage.saveButton.click()

    const withErrors = await UpdateAgencyCjitCodePage.verifyOnPage(page, prison.prisonName)
    await expect(withErrors.error).toContainText('CJIT code could not be updated')
    await expect(withErrors.cjitCode).toHaveValue('NEWCODE')
  })
})
