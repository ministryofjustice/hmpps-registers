import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import DeleteAgencyContactPage from '../pages/components/edit/deleteAgencyContactPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  emailAddresses: [{ id: 1, address: 'test1@example.com' }],
})

const deleteRequests = () =>
  hmppsAgencyRegisterApi.getDeletedCourtEmailAddressRequests({ courtId: court.courtId, emailId: 1 })

test.describe('Court register - delete email address from a court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubDeleteCourtEmailAddress({ courtId: court.courtId, emailId: 1 }),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openDeletePage = async (page: Page) => {
    await details.deleteEmailAddressLinks.first().click()
    return DeleteAgencyContactPage.verifyOnPage(page, 'email', court.courtName)
  }

  test('will show a link to delete each email address on the court details page', async () => {
    await expect(details.deleteEmailAddressLinks).toHaveCount(1)
    await expect(details.deleteEmailAddressLinks).toContainText('Delete')
    await expect(details.deleteEmailAddressLinks).toHaveAttribute(
      'href',
      '/court-register/email/delete?id=SHFCC&emailId=1',
    )
  })

  test('will show the selected email address on the delete confirmation page', async ({ page }) => {
    const deletePage = await openDeletePage(page)
    await expect(deletePage.caption).toContainText('Delete email address')
    await expect(deletePage.details).toContainText('test1@example.com')
    await expect(deletePage.contactId).toHaveValue('1')
    await expect(deletePage.deleteButton).toContainClass('govuk-button--warning')
    await expect(deletePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
    expect(await deleteRequests()).toBe(0)
  })

  test('will return to court details without deleting when cancelled', async ({ page }) => {
    await (await openDeletePage(page)).cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await deleteRequests()).toBe(0)
  })

  test('will delete the email address and return to the court details page', async ({ page }) => {
    await (await openDeletePage(page)).deleteButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await deleteRequests()).toBe(1)
  })
})
