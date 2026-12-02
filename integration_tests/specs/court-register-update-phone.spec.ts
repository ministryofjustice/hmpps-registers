import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import AgencyPhonePage from '../pages/components/edit/agencyPhonePage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  phoneNumbers: [
    { id: 1, number: '0114 555 1111' },
    { id: 2, number: '0114 555 2222' },
  ],
})

const updatedPhoneNumbers = (phoneId = 1) =>
  hmppsAgencyRegisterApi.getUpdatedCourtPhoneNumbers({ courtId: court.courtId, phoneId })

test.describe('Court register - update a court phone number', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourts([court]),
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubUpdateCourtPhoneNumber({ courtId: court.courtId, phoneId: 1 }),
      hmppsAgencyRegisterApi.stubUpdateCourtPhoneNumber({ courtId: court.courtId, phoneId: 2 }),
    ])
    await signIn(page)
    details = await CourtDetailsPage.openFromHomePage(page, court)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openUpdatePage = async (page: Page, index: number) => {
    await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updatePhoneNumberLinks.nth(index).click()
    return AgencyPhonePage.verifyOnPage(page, 'Update', court.courtName)
  }

  test('will show an update link for each phone number', async () => {
    await expect(details.updatePhoneNumberLinks).toHaveCount(2)
    await expect(details.updatePhoneNumberLinks.nth(0)).toContainText('Update')
    await expect(details.updatePhoneNumberLinks.nth(0)).toHaveAttribute(
      'href',
      '/court-register/phone/update?id=SHFCC&phoneId=1',
    )
    await expect(details.updatePhoneNumberLinks.nth(1)).toHaveAttribute(
      'href',
      '/court-register/phone/update?id=SHFCC&phoneId=2',
    )
  })

  test('will prefill the selected phone number and show the save and cancel controls', async ({ page }) => {
    const updatePage = await openUpdatePage(page, 1)
    await expect(updatePage.caption).toContainText('Update phone number')
    await expect(updatePage.phoneNumber).toHaveValue('0114 555 2222')
    await expect(updatePage.phoneNumber).toHaveAttribute('type', 'tel')
    await expect(updatePage.phoneId).toHaveValue('2')
    await expect(updatePage.saveButton).toContainText('Confirm and save')
    await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
  })

  test('will cancel without updating the phone number', async ({ page }) => {
    const updatePage = await openUpdatePage(page, 0)
    await updatePage.phoneNumber.fill('0114 555 9999')
    await updatePage.cancelLink.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedPhoneNumbers()).toEqual([])
  })

  ;['', '   '].forEach(phoneNumber => {
    test(`will require a non-blank phone number: "${phoneNumber}"`, async ({ page }) => {
      const updatePage = await openUpdatePage(page, 0)
      await updatePage.phoneNumber.fill(phoneNumber)
      await updatePage.saveButton.click()

      await expect(updatePage.phoneNumberError).toContainText('Enter a phone number')
      await expect(updatePage.phoneNumber).toHaveValue('')
      await expect(updatePage.phoneId).toHaveValue('1')
      await expect(page).toHaveURL(/\/court-register\/phone\/update\?id=SHFCC&phoneId=1/)
      expect(await updatedPhoneNumbers()).toEqual([])
    })
  })

  ;['not-a-number', '0114/555/9898'].forEach(phoneNumber => {
    test(`will reject unsupported characters and retain the input: ${phoneNumber}`, async ({ page }) => {
      const updatePage = await openUpdatePage(page, 0)
      await updatePage.phoneNumber.fill(phoneNumber)
      await updatePage.saveButton.click()

      await expect(updatePage.phoneNumberError).toContainText(
        'Enter a phone number using only numbers, spaces, plus signs and dashes',
      )
      await expect(updatePage.phoneNumber).toHaveValue(phoneNumber)
      expect(await updatedPhoneNumbers()).toEqual([])
    })
  })

  test('will reload the current phone number when returning after a cancelled validation error', async ({ page }) => {
    const updatePage = await openUpdatePage(page, 0)
    await updatePage.phoneNumber.fill('not-a-number')
    await updatePage.saveButton.click()
    await expect(updatePage.phoneNumberError).toBeVisible()
    await updatePage.cancelLink.click()

    await expect((await openUpdatePage(page, 0)).phoneNumber).toHaveValue('0114 555 1111')
  })

  ;['01145559898', '0114 555 9898', '+44 114-555-9898'].forEach(phoneNumber => {
    test(`will trim and update the selected number and show the confirmation: ${phoneNumber}`, async ({ page }) => {
      const updatePage = await openUpdatePage(page, 1)
      await updatePage.phoneNumber.fill(`  ${phoneNumber}  `)
      await hmppsAgencyRegisterApi.stubGetCourt({
        ...court,
        phoneNumbers: [court.phoneNumbers[0], { id: 2, number: phoneNumber }],
      })
      await updatePage.saveButton.click()

      const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
      await expect(updated.value('Number').nth(0)).toContainText('0114 555 1111')
      await expect(updated.value('Number').nth(1)).toContainText(phoneNumber)
      await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
      await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
      expect(await updatedPhoneNumbers(2)).toEqual([{ number: phoneNumber }])
      expect(await updatedPhoneNumbers(1)).toEqual([])
    })
  })

  test('will update once a validation error has been corrected', async ({ page }) => {
    const updatePage = await openUpdatePage(page, 0)
    await updatePage.phoneNumber.fill('not-a-number')
    await updatePage.saveButton.click()

    await expect(updatePage.phoneNumberError).toBeVisible()
    await updatePage.phoneNumber.fill('0114 555 9898')
    await updatePage.saveButton.click()

    await CourtDetailsPage.verifyOnPage(page, court.courtName)
    expect(await updatedPhoneNumbers()).toEqual([{ number: '0114 555 9898' }])
  })
})
