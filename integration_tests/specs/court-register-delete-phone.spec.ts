import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import DeleteAgencyContactPage from '../pages/components/edit/deleteAgencyContactPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  phoneNumbers: [
    { id: 1, number: '0114 555 1111' },
    { id: 2, number: '0114 555 2222' },
  ],
})

const deleteRequests = (phoneId: number) =>
  hmppsAgencyRegisterApi.getDeletedCourtPhoneNumberRequests({ courtId: court.courtId, phoneId })

test.describe('Court register - delete phone number from a court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubDeleteCourtPhoneNumber({ courtId: court.courtId, phoneId: 1 }),
      hmppsAgencyRegisterApi.stubDeleteCourtPhoneNumber({ courtId: court.courtId, phoneId: 2 }),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openDeletePage = async (page: Page, index: number) => {
    await details.deletePhoneNumberLinks.nth(index).click()
    return DeleteAgencyContactPage.verifyOnPage(page, 'phone', court.courtName)
  }

  test('will show a link to delete each phone number on the court details page', async () => {
    await expect(details.deletePhoneNumberLinks).toHaveCount(2)
    await expect(details.deletePhoneNumberLinks.nth(0)).toContainText('Delete')
    await expect(details.deletePhoneNumberLinks.nth(0)).toHaveAttribute(
      'href',
      '/court-register/phone/delete?id=SHFCC&phoneId=1',
    )
    await expect(details.deletePhoneNumberLinks.nth(1)).toHaveAttribute(
      'href',
      '/court-register/phone/delete?id=SHFCC&phoneId=2',
    )
  })

  test('will not show a delete link when the court has no phone numbers', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, phoneNumbers: [] })
    await page.reload()

    const reloaded = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(reloaded.rows('No phone numbers provided.')).toHaveCount(1)
    await expect(reloaded.deletePhoneNumberLinks).toHaveCount(0)
  })

  test('will show the selected phone number on the delete confirmation page', async ({ page }) => {
    const deletePage = await openDeletePage(page, 1)
    await expect(deletePage.caption).toContainText('Delete phone number')
    await expect(deletePage.details).toContainText('0114 555 2222')
    await expect(deletePage.contactId).toHaveValue('2')
    await expect(deletePage.deleteButton).toContainClass('govuk-button--warning')
    await expect(deletePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
    expect(await deleteRequests(2)).toBe(0)
  })

  test('will return to court details without deleting when cancelled', async ({ page }) => {
    await (await openDeletePage(page, 0)).cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await deleteRequests(1)).toBe(0)
  })

  test('will delete only the selected phone number and show the confirmation', async ({ page }) => {
    const deletePage = await openDeletePage(page, 1)
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, phoneNumbers: [court.phoneNumbers[0]] })
    await deletePage.deleteButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    await expect(updated.value('Number')).toHaveCount(1)
    await expect(updated.value('Number')).toContainText('0114 555 1111')
    expect(await deleteRequests(2)).toBe(1)
    expect(await deleteRequests(1)).toBe(0)
  })
})
