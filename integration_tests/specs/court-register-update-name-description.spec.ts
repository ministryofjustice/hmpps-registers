import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import UpdateAgencyNameDescriptionPage from '../pages/components/edit/updateAgencyNameDescriptionPage'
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

const expectedUpdate = (courtName: string, description: string) => ({
  courtName,
  description,
  active: true,
  cjitCode: 'C00SH00',
  accessibleAccess: 'ACCESSIBLE',
  areaCode: 'A1',
  regionCode: 'R1',
  geographicalAreaCode: 'G1',
  localAuthorityCode: 'L1',
  payrollRegionCode: 'P1',
  courtTypeCode: 'CC',
})

const updatedCourts = () => hmppsAgencyRegisterApi.getUpdatedCourts(court.courtId)

test.describe('Court register - update court name and description', () => {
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
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateLink('name').click()
    return UpdateAgencyNameDescriptionPage.verifyOnPage(page, court.courtName)
  }

  test('will show update links for name and description that go to the same page', async () => {
    await expect(details.updateLink('name')).toContainText('Update')
    await expect(details.updateLink('name')).toHaveAttribute('href', '/court-register/name-description/update?id=SHFCC')
    await expect(details.updateLink('description')).toContainText('Update')
    await expect(details.updateLink('description')).toHaveAttribute(
      'href',
      '/court-register/name-description/update?id=SHFCC',
    )
  })

  test('will navigate from the description link to the prefilled update page', async ({ page }) => {
    await details.updateLink('description').click()

    const updatePage = await UpdateAgencyNameDescriptionPage.verifyOnPage(page, court.courtName)
    await expect(updatePage.caption).toContainText('Update name and description')
    await expect(updatePage.name).toHaveValue('Sheffield Crown Court')
    await expect(updatePage.description).toHaveValue('Sheffield Main Crown Court')
    await expect(updatePage.saveButton).toContainText('Confirm and save')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will return to the court details page when cancelled', async ({ page }) => {
    await (await openUpdatePage(page)).cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([])
  })

  test('will require a name but not a description', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.name.clear()
    await updatePage.description.clear()
    await updatePage.saveButton.click()

    await expect(updatePage.errorSummary).toContainText('Enter a name')
    await expect(updatePage.errorSummary).not.toContainText('Enter a description')
    await expect(updatePage.nameError).toContainText('Enter a name')
    await expect(updatePage.descriptionError).toHaveCount(0)
    await expect(updatePage.name).toHaveValue('')
    await expect(updatePage.description).toHaveValue('')
    await expect(page).toHaveURL(/\/court-register\/name-description\/update\?id=SHFCC/)
    expect(await updatedCourts()).toEqual([])
  })

  test('will allow clearing the optional description', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.name.fill('Sheffield Combined Court')
    await updatePage.description.clear()
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedCourts()).toEqual([expectedUpdate('Sheffield Combined Court', '')])
  })

  test('will reset to the current values on a fresh visit', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.name.clear()
    await updatePage.saveButton.click()
    await expect(updatePage.nameError).toBeVisible()
    await updatePage.cancelLink.click()

    const freshPage = await openUpdatePage(page)
    await expect(freshPage.name).toHaveValue('Sheffield Crown Court')
    await expect(freshPage.description).toHaveValue('Sheffield Main Crown Court')
  })

  test('will trim and send all court fields with the new name and description', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.name.fill('  Sheffield Combined Court  ')
    await updatePage.description.fill('  Sheffield Combined Crown Court  ')
    await updatePage.saveButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    expect(await updatedCourts()).toEqual([
      expectedUpdate('Sheffield Combined Court', 'Sheffield Combined Crown Court'),
    ])
  })

  test('will show the API user message, retain input and allow a corrected submission', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCourtMutationError({
      courtId: court.courtId,
      endpoint: '',
      method: 'PUT',
      userMessage: 'Court name already in use',
    })
    const updatePage = await openUpdatePage(page)
    await updatePage.name.fill('Duplicate Court')
    await updatePage.saveButton.click()

    await expect(updatePage.nameError).toContainText('Court name already in use')
    await expect(updatePage.name).toHaveValue('Duplicate Court')
    await expect(updatePage.description).toHaveValue('Sheffield Main Crown Court')
    await expect(page).toHaveURL(/\/court-register\/name-description\/update\?id=SHFCC/)

    await hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId)
    await updatePage.name.fill('Unique Court')
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    const updates = await updatedCourts()
    expect(updates).toHaveLength(2)
    expect(updates).toEqual(
      expect.arrayContaining([
        expectedUpdate('Duplicate Court', 'Sheffield Main Crown Court'),
        expectedUpdate('Unique Court', 'Sheffield Main Crown Court'),
      ]),
    )
  })
})
