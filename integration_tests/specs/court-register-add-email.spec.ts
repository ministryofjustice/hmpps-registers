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

const addedEmailAddresses = () => hmppsAgencyRegisterApi.getAddedCourtEmailAddresses(court.courtId)

test.describe('Court register - add email address to a court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubAddCourtEmailAddress(court.courtId),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAddPage = async (page: Page) => {
    await details.addEmailAddressLink.click()
    return AgencyEmailPage.verifyOnPage(page, 'Add', court.courtName)
  }

  test('will show a link to add an email address on the court details page', async () => {
    await expect(details.addEmailAddressLink).toContainText('Add email address')
    await expect(details.addEmailAddressLink).toHaveAttribute('href', '/court-register/email/create?id=SHFCC')
  })

  test('will navigate to the add email address page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await expect(addPage.caption).toContainText('Add email address')
    await expect(addPage.emailAddress).toHaveValue('')
    await expect(addPage.saveButton).toContainText('Confirm and save')
    await expect(addPage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will return to the court details page when cancelled', async ({ page }) => {
    await (await openAddPage(page)).cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await addedEmailAddresses()).toEqual([])
  })

  test('will require an email address', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.saveButton.click()

    await expect(addPage.emailAddressError).toContainText('Enter an email address')
    await expect(page).toHaveURL(/\/court-register\/email\/create\?id=SHFCC/)
    expect(await addedEmailAddresses()).toEqual([])
  })

  test('will require a valid email address', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.emailAddress.fill('not-an-email')
    await addPage.saveButton.click()

    await expect(addPage.emailAddressError).toContainText('Enter a valid email address')
    await expect(addPage.emailAddress).toHaveValue('not-an-email')
    expect(await addedEmailAddresses()).toEqual([])
  })

  test('will not show a previously entered email address when returning to the page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.emailAddress.fill('not-an-email')
    await addPage.saveButton.click()
    await expect(addPage.emailAddressError).toBeVisible()
    await addPage.cancelLink.click()

    await expect((await openAddPage(page)).emailAddress).toHaveValue('')
  })

  test('will add the email address and return to the court details page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.emailAddress.fill('  new.email@example.com  ')
    await addPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await addedEmailAddresses()).toEqual([{ address: 'new.email@example.com' }])
  })

  test('will add the email address once a validation error has been corrected', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.emailAddress.fill('not-an-email')
    await addPage.saveButton.click()

    await expect(addPage.emailAddressError).toContainText('Enter a valid email address')
    await addPage.emailAddress.fill('new.email@example.com')
    await addPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await addedEmailAddresses()).toEqual([{ address: 'new.email@example.com' }])
  })

  test('will show the API user message, retain the email and allow a corrected submission', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubAddCourtEmailAddressError({
      courtId: court.courtId,
      userMessage: 'This email address already exists',
    })
    const addPage = await openAddPage(page)
    await addPage.emailAddress.fill('  test1@example.com  ')
    await addPage.saveButton.click()

    await expect(addPage.emailAddressError).toContainText('This email address already exists')
    await expect(addPage.emailAddress).toHaveValue('test1@example.com')
    await expect(page).toHaveURL(/\/court-register\/email\/create\?id=SHFCC/)
    expect(await addedEmailAddresses()).toEqual([{ address: 'test1@example.com' }])

    await hmppsAgencyRegisterApi.stubAddCourtEmailAddress(court.courtId)
    await addPage.emailAddress.fill('new.email@example.com')
    await addPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    const added = await addedEmailAddresses()
    expect(added).toHaveLength(2)
    expect(added).toEqual(
      expect.arrayContaining([{ address: 'test1@example.com' }, { address: 'new.email@example.com' }]),
    )
  })
})
