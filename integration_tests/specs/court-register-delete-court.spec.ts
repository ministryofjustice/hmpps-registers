import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AllCourtsPage from '../pages/court-register/allCourtsPage'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import DeleteAgencyPage from '../pages/components/edit/deleteAgencyPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({ courtId: 'SHFCC', courtName: 'Sheffield Crown Court' })
const otherCourt = courtData.court({ courtId: 'OTHER', courtName: 'Other Court' })
const deleteRequests = (courtId = court.courtId) => hmppsAgencyRegisterApi.getDeletedCourtRequests(courtId)

test.describe('Court register - delete court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court, otherCourt]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubDeleteCourt({ courtId: court.courtId }),
    ])
    await signIn(page)
    await page.goto(`/court-register/details?id=${court.courtId}`)
    details = await CourtDetailsPage.verifyOnPage(page, court.courtName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows warning buttons and the selected court on the confirmation page without deleting it', async ({
    page,
  }) => {
    await expect(details.deleteCourtButton).toContainText('Delete court')
    await expect(details.deleteCourtButton).toContainClass('govuk-button--warning')
    await expect(details.deleteCourtButton).toHaveAttribute('href', '/court-register/delete?id=SHFCC')
    await details.deleteCourtButton.click()

    const confirmation = await DeleteAgencyPage.verifyOnPage(page, court.courtName)
    await expect(confirmation.agencyDetails).toContainText(court.courtId)
    await expect(confirmation.agencyDetails).toContainText(court.courtName)
    await expect(confirmation.deleteButton).toContainText('Delete')
    await expect(confirmation.deleteButton).toContainClass('govuk-button--warning')
    await expect(confirmation.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
    await expect(page.locator('input[name=_csrf]')).not.toHaveValue('')
    expect(await deleteRequests()).toBe(0)
  })

  test('returns to the court details without deleting when cancelled', async ({ page }) => {
    await details.deleteCourtButton.click()
    await (await DeleteAgencyPage.verifyOnPage(page, court.courtName)).cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await deleteRequests()).toBe(0)
  })

  test('deletes only the selected court and returns to the register', async ({ page }) => {
    await details.deleteCourtButton.click()
    const confirmation = await DeleteAgencyPage.verifyOnPage(page, court.courtName)
    await hmppsAgencyRegisterApi.stubGetCourts([otherCourt])
    await confirmation.deleteButton.click()

    const allCourts = await AllCourtsPage.verifyOnPage(page)
    await expect(allCourts.viewCourtLink(court.courtId)).toHaveCount(0)
    await expect(allCourts.viewCourtLink(otherCourt.courtId)).toBeVisible()
    expect(await deleteRequests()).toBe(1)
    expect(await deleteRequests(otherCourt.courtId)).toBe(0)
  })

  test('does not report success when the delete endpoint fails', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubDeleteCourt({ courtId: court.courtId, status: 500 })
    await details.deleteCourtButton.click()
    await (await DeleteAgencyPage.verifyOnPage(page, court.courtName)).deleteButton.click()

    await expect(page.locator('h1')).toContainText('Internal Server Error')
    expect(new URL(page.url()).pathname).toBe('/court-register/delete')
  })

  test('rejects a deletion request without a CSRF token', async ({ page }) => {
    const response = await page.request.post('/court-register/delete?id=SHFCC', { form: {}, maxRedirects: 0 })

    expect(response.status()).toBe(302)
    expect(response.headers().location).toBe('/sign-out')
    expect(await deleteRequests()).toBe(0)
  })
})
