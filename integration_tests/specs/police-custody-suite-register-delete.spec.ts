import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AgencyListPage, { policeCustodySuiteRegister } from '../pages/components/agencyListPage'
import DeleteAgencyPage from '../pages/components/edit/deleteAgencyPage'
import DeleteAgencyContactPage from '../pages/components/edit/deleteAgencyContactPage'
import policeCustodySuiteData from '../../server/routes/testutils/mockPoliceCustodySuiteData'
import courtData from '../../server/routes/testutils/mockCourtData'

const suite = policeCustodySuiteData.policeCustodySuite({
  policeCustodySuiteId: 'SHFPCS',
  policeCustodySuiteName: 'Sheffield Police Custody Suite',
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
const otherSuite = policeCustodySuiteData.policeCustodySuite({
  policeCustodySuiteId: 'OTHER',
  policeCustodySuiteName: 'Other Police Custody Suite',
})

const deleteCall = (endpoint = '') =>
  ({ policeCustodySuiteId: suite.policeCustodySuiteId, endpoint, method: 'DELETE' }) as const
const deleteRequests = (endpoint = '') => hmppsAgencyRegisterApi.getPoliceCustodySuiteApiRequests(deleteCall(endpoint))

test.describe('Police custody suite register - delete police custody suite, address, phone number and email', () => {
  let details: AgencyDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPoliceCustodySuites([suite, otherSuite]),
      hmppsAgencyRegisterApi.stubGetPoliceCustodySuite(suite),
      hmppsAgencyRegisterApi.stubPoliceCustodySuiteApi({ ...deleteCall(), status: 204 }),
      hmppsAgencyRegisterApi.stubPoliceCustodySuiteApi({ ...deleteCall('address/2'), status: 204 }),
      hmppsAgencyRegisterApi.stubPoliceCustodySuiteApi({ ...deleteCall('phone-number/5'), status: 204 }),
      hmppsAgencyRegisterApi.stubPoliceCustodySuiteApi({ ...deleteCall('email-address/9'), status: 204 }),
    ])
    await signIn(page)
    await page.goto(`/police-custody-suite-register/details?id=${suite.policeCustodySuiteId}`)
    details = await AgencyDetailsPage.verifyOnPage(page, suite.policeCustodySuiteName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows the suite on the confirmation page without deleting it, and cancels safely', async ({ page }) => {
    const deleteButton = details.link('delete-police-custody-suite-button')
    await expect(deleteButton).toContainText('Delete police custody suite')
    await expect(deleteButton).toContainClass('govuk-button--warning')
    await deleteButton.click()

    const confirmation = await DeleteAgencyPage.verifyOnPage(page, suite.policeCustodySuiteName)
    await expect(confirmation.agencyDetails).toContainText('SHFPCS')
    await expect(confirmation.agencyDetails).toContainText(suite.policeCustodySuiteName)
    await expect(confirmation.cancelLink).toHaveAttribute('href', '/police-custody-suite-register/details?id=SHFPCS')
    await confirmation.cancelLink.click()
    await AgencyDetailsPage.verifyOnPage(page, suite.policeCustodySuiteName)
    expect(await deleteRequests()).toEqual([])
  })

  test('deletes the police custody suite and returns to the register', async ({ page }) => {
    await details.link('delete-police-custody-suite-button').click()
    const confirmation = await DeleteAgencyPage.verifyOnPage(page, suite.policeCustodySuiteName)
    await hmppsAgencyRegisterApi.stubGetPoliceCustodySuites([otherSuite])
    await confirmation.deleteButton.click()

    const list = await AgencyListPage.verifyOnPage(page, policeCustodySuiteRegister)
    await expect(list.viewLink(otherSuite.policeCustodySuiteId)).toBeVisible()
    await expect(list.viewLink(suite.policeCustodySuiteId)).toHaveCount(0)
    expect(await deleteRequests()).toHaveLength(1)
  })

  test('deletes only the selected address', async ({ page }) => {
    await expect(details.link('delete-address-link')).toHaveCount(2)
    await details.link('delete-address-link').nth(1).click()

    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'address', suite.policeCustodySuiteName)
    await expect(confirmation.heading).toHaveText(`Delete address for ${suite.policeCustodySuiteName}`)
    await expect(confirmation.details).toContainText('1 High Street')
    await expect(confirmation.details).not.toContainText('50 West Bar')
    expect(await deleteRequests('address/2')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetPoliceCustodySuite({ ...suite, addresses: [suite.addresses[0]] })
    await confirmation.deleteButton.click()
    await expect(
      (await AgencyDetailsPage.verifyOnPage(page, suite.policeCustodySuiteName)).updatedConfirmation,
    ).toBeVisible()
    expect(await deleteRequests('address/2')).toHaveLength(1)
    expect(await deleteRequests('address/1')).toEqual([])
  })

  test('deletes only the selected phone number', async ({ page }) => {
    await details.link('delete-phone-number-link').nth(1).click()
    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'phone', suite.policeCustodySuiteName)
    await expect(confirmation.details.locator('.phone-details')).toHaveText('0114 222 2222')
    expect(await deleteRequests('phone-number/5')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetPoliceCustodySuite({ ...suite, phoneNumbers: [suite.phoneNumbers[0]] })
    await confirmation.deleteButton.click()
    await expect(
      (await AgencyDetailsPage.verifyOnPage(page, suite.policeCustodySuiteName)).updatedConfirmation,
    ).toBeVisible()
    expect(await deleteRequests('phone-number/5')).toHaveLength(1)
    expect(await deleteRequests('phone-number/4')).toEqual([])
  })

  test('deletes only the selected email address', async ({ page }) => {
    await details.link('delete-email-address-link').nth(1).click()
    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'email', suite.policeCustodySuiteName)
    await expect(confirmation.details.locator('.address-details')).toHaveText('second@example.com')
    expect(await deleteRequests('email-address/9')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetPoliceCustodySuite({ ...suite, emailAddresses: [suite.emailAddresses[0]] })
    await confirmation.deleteButton.click()
    await expect(
      (await AgencyDetailsPage.verifyOnPage(page, suite.policeCustodySuiteName)).updatedConfirmation,
    ).toBeVisible()
    expect(await deleteRequests('email-address/9')).toHaveLength(1)
    expect(await deleteRequests('email-address/8')).toEqual([])
  })
})
