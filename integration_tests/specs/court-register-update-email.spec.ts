import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AgencyEmailPage from '../pages/components/edit/agencyEmailPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  emailAddresses: [{ id: 1, address: 'test1@example.com' }],
})

const updatedEmailAddresses = () =>
  hmppsAgencyRegisterApi.getUpdatedCourtEmailAddresses({ courtId: court.courtId, emailId: 1 })

test.describe('Court register - update email address of a court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubUpdateCourtEmailAddress({ courtId: court.courtId, emailId: 1 }),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openUpdatePage = async (page: Page) => {
    await details.updateEmailAddressLinks.first().click()
    return AgencyEmailPage.verifyOnPage(page, 'Update', court.courtName)
  }

  test('will show a link to update an email address on the court details page', async () => {
    await expect(details.updateEmailAddressLinks).toHaveCount(1)
    await expect(details.updateEmailAddressLinks).toContainText('Update')
    await expect(details.updateEmailAddressLinks).toHaveAttribute(
      'href',
      '/court-register/email/update?id=SHFCC&emailId=1',
    )
  })

  test('will navigate to the update email address page', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await expect(updatePage.caption).toContainText('Update email address')
    await expect(updatePage.emailAddress).toHaveValue('test1@example.com')
    await expect(updatePage.saveButton).toContainText('Confirm and save')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will return to the court details page when cancelled', async ({ page }) => {
    await (await openUpdatePage(page)).cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await updatedEmailAddresses()).toEqual([])
  })

  test('will require an email address', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.clear()
    await updatePage.saveButton.click()

    await expect(updatePage.emailAddressError).toContainText('Enter an email address')
    await expect(page).toHaveURL(/\/court-register\/email\/update\?id=SHFCC&emailId=1/)
    expect(await updatedEmailAddresses()).toEqual([])
  })

  test('will require a valid email address', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.fill('not-an-email')
    await updatePage.saveButton.click()

    await expect(updatePage.emailAddressError).toContainText('Enter a valid email address')
    await expect(updatePage.emailAddress).toHaveValue('not-an-email')
    expect(await updatedEmailAddresses()).toEqual([])
  })

  test('will show the current email address when returning to the page', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.fill('not-an-email')
    await updatePage.saveButton.click()
    await expect(updatePage.emailAddressError).toBeVisible()
    await updatePage.cancelLink.click()

    await expect((await openUpdatePage(page)).emailAddress).toHaveValue('test1@example.com')
  })

  test('will update the email address and return to the court details page', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.fill('  new.email@example.com  ')
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedEmailAddresses()).toEqual([{ address: 'new.email@example.com' }])
  })

  test('will update the email address once a validation error has been corrected', async ({ page }) => {
    const updatePage = await openUpdatePage(page)
    await updatePage.emailAddress.fill('not-an-email')
    await updatePage.saveButton.click()

    await expect(updatePage.emailAddressError).toContainText('Enter a valid email address')
    await updatePage.emailAddress.fill('new.email@example.com')
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedEmailAddresses()).toEqual([{ address: 'new.email@example.com' }])
  })
})
