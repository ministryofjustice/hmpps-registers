import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import DeleteAgencyContactPage from '../pages/components/edit/deleteAgencyContactPage'
import probationOfficeData from '../../server/routes/testutils/mockProbationOfficeData'
import courtData from '../../server/routes/testutils/mockCourtData'

const office = probationOfficeData.probationOffice({
  probationOfficeId: 'SHFPO',
  probationOfficeName: 'Sheffield Probation Office',
  addresses: [
    courtData.address({
      id: 1,
      addressLine1: '50 West Bar',
      town: 'Sheffield',
      postcode: 'S3 8PH',
      country: 'England',
    }),
    courtData.address({
      id: 2,
      addressLine1: '1 High Street',
      town: 'Sheffield',
      postcode: 'S1 2BJ',
      country: 'England',
    }),
  ],
  phoneNumbers: [
    { id: 4, number: '0114 111 1111' },
    { id: 5, number: '0114 222 2222' },
  ],
  emailAddresses: [
    { id: 8, address: 'first@example.com' },
    { id: 9, address: 'second@example.com' },
  ],
})

const deleteCall = (endpoint: string) =>
  ({ probationOfficeId: office.probationOfficeId, endpoint, method: 'DELETE' }) as const
const deleteRequests = (endpoint: string) => hmppsAgencyRegisterApi.getProbationOfficeApiRequests(deleteCall(endpoint))

test.describe('Probation office register - delete address, phone number and email', () => {
  let details: AgencyDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetProbationOffices([office]),
      hmppsAgencyRegisterApi.stubGetProbationOffice(office),
      hmppsAgencyRegisterApi.stubProbationOfficeApi({ ...deleteCall('address/2'), status: 204 }),
      hmppsAgencyRegisterApi.stubProbationOfficeApi({ ...deleteCall('phone-number/5'), status: 204 }),
      hmppsAgencyRegisterApi.stubProbationOfficeApi({ ...deleteCall('email-address/9'), status: 204 }),
    ])
    await signIn(page)
    await page.goto(`/probation-office-register/details?id=${office.probationOfficeId}`)
    details = await AgencyDetailsPage.verifyOnPage(page, office.probationOfficeName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('deletes only the selected address', async ({ page }) => {
    await expect(details.link('delete-address-link')).toHaveCount(2)
    await details.link('delete-address-link').nth(1).click()

    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'address', office.probationOfficeName)
    await expect(confirmation.heading).toHaveText(`Delete address for ${office.probationOfficeName}`)
    await expect(confirmation.details).toContainText('1 High Street')
    await expect(confirmation.details).not.toContainText('50 West Bar')
    expect(await deleteRequests('address/2')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetProbationOffice({ ...office, addresses: [office.addresses[0]] })
    await confirmation.deleteButton.click()
    await expect(
      (await AgencyDetailsPage.verifyOnPage(page, office.probationOfficeName)).updatedConfirmation,
    ).toBeVisible()
    expect(await deleteRequests('address/2')).toHaveLength(1)
    expect(await deleteRequests('address/1')).toEqual([])
  })

  test('deletes only the selected phone number', async ({ page }) => {
    await details.link('delete-phone-number-link').nth(1).click()
    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'phone', office.probationOfficeName)
    await expect(confirmation.details.locator('.phone-details')).toHaveText('0114 222 2222')
    expect(await deleteRequests('phone-number/5')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetProbationOffice({ ...office, phoneNumbers: [office.phoneNumbers[0]] })
    await confirmation.deleteButton.click()
    await expect(
      (await AgencyDetailsPage.verifyOnPage(page, office.probationOfficeName)).updatedConfirmation,
    ).toBeVisible()
    expect(await deleteRequests('phone-number/5')).toHaveLength(1)
    expect(await deleteRequests('phone-number/4')).toEqual([])
  })

  test('deletes only the selected email address', async ({ page }) => {
    await details.link('delete-email-address-link').nth(1).click()
    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'email', office.probationOfficeName)
    await expect(confirmation.details.locator('.address-details')).toHaveText('second@example.com')
    expect(await deleteRequests('email-address/9')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetProbationOffice({
      ...office,
      emailAddresses: [office.emailAddresses[0]],
    })
    await confirmation.deleteButton.click()
    await expect(
      (await AgencyDetailsPage.verifyOnPage(page, office.probationOfficeName)).updatedConfirmation,
    ).toBeVisible()
    expect(await deleteRequests('email-address/9')).toHaveLength(1)
    expect(await deleteRequests('email-address/8')).toEqual([])
  })
})
