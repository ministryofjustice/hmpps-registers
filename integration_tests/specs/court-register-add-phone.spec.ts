import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AgencyPhonePage from '../pages/components/edit/agencyPhonePage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  phoneNumbers: [{ id: 1, number: '0114 555 9898' }],
})

const addedPhoneNumbers = () => hmppsAgencyRegisterApi.getAddedCourtPhoneNumbers(court.courtId)

test.describe('Court register - add phone number to a court', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubAddCourtPhoneNumber(court.courtId),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAddPage = async (page: Page) => {
    await details.addPhoneNumberLink.click()
    return AgencyPhonePage.verifyOnPage(page, 'Add', court.courtName)
  }

  test('will show a link to add a phone number on the court details page', async () => {
    await expect(details.addPhoneNumberLink).toContainText('Add phone number')
    await expect(details.addPhoneNumberLink).toHaveAttribute('href', '/court-register/phone/create?id=SHFCC')
  })

  test('will allow adding a phone number when the court has none', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, phoneNumbers: [] })
    await page.reload()

    await openAddPage(page)
  })

  test('will navigate to the add phone number page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await expect(addPage.caption).toContainText('Add phone number')
    await expect(addPage.phoneNumber).toHaveValue('')
    await expect(addPage.phoneNumber).toHaveAttribute('type', 'tel')
    await expect(addPage.saveButton).toContainText('Confirm and save')
    await expect(addPage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will return to court details without saving when cancelled', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.phoneNumber.fill('0114 555 9898')
    await addPage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
    expect(await addedPhoneNumbers()).toEqual([])
  })

  ;['', '   '].forEach(phoneNumber => {
    test(`will require a non-blank phone number: "${phoneNumber}"`, async ({ page }) => {
      const addPage = await openAddPage(page)
      await addPage.phoneNumber.fill(phoneNumber)
      await addPage.saveButton.click()

      await expect(addPage.phoneNumberError).toContainText('Enter a phone number')
      await expect(page).toHaveURL(/\/court-register\/phone\/create\?id=SHFCC/)
      expect(await addedPhoneNumbers()).toEqual([])
    })
  })

  ;['not-a-number', '0114/555/9898'].forEach(phoneNumber => {
    test(`will reject unsupported characters and retain the entered value: ${phoneNumber}`, async ({ page }) => {
      const addPage = await openAddPage(page)
      await addPage.phoneNumber.fill(phoneNumber)
      await addPage.saveButton.click()

      await expect(addPage.phoneNumberError).toContainText(
        'Enter a phone number using only numbers, spaces, plus signs and dashes',
      )
      await expect(addPage.phoneNumber).toHaveValue(phoneNumber)
      expect(await addedPhoneNumbers()).toEqual([])
    })
  })

  test('will not show a previously entered phone number when returning to the page', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.phoneNumber.fill('not-a-number')
    await addPage.saveButton.click()
    await expect(addPage.phoneNumberError).toBeVisible()
    await addPage.cancelLink.click()

    await expect((await openAddPage(page)).phoneNumber).toHaveValue('')
  })

  ;['01145559898', '0114 555 9898', '+44 114-555-9898'].forEach(phoneNumber => {
    test(`will add and trim a valid phone number and return to court details: ${phoneNumber}`, async ({ page }) => {
      const addPage = await openAddPage(page)
      await addPage.phoneNumber.fill(`  ${phoneNumber}  `)
      await hmppsAgencyRegisterApi.stubGetCourt({
        ...court,
        phoneNumbers: [...court.phoneNumbers, { id: 100, number: phoneNumber }],
      })
      await addPage.saveButton.click()

      const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
      await expect(updated.value('Number').last()).toContainText(phoneNumber)
      await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC/)
      expect(await addedPhoneNumbers()).toEqual([{ number: phoneNumber }])
    })
  })

  test('will add the phone number once a validation error has been corrected', async ({ page }) => {
    const addPage = await openAddPage(page)
    await addPage.phoneNumber.fill('not-a-number')
    await addPage.saveButton.click()

    await expect(addPage.phoneNumberError).toBeVisible()
    await addPage.phoneNumber.fill('0114 555 9898')
    await addPage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await addedPhoneNumbers()).toEqual([{ number: '0114 555 9898' }])
  })
})
