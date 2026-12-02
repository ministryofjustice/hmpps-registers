import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AgencyListPage, { hospitalRegister } from '../pages/components/agencyListPage'
import DeleteAgencyPage from '../pages/components/edit/deleteAgencyPage'
import DeleteAgencyContactPage from '../pages/components/edit/deleteAgencyContactPage'
import hospitalData from '../../server/routes/testutils/mockHospitalData'
import courtData from '../../server/routes/testutils/mockCourtData'

const hospital = hospitalData.hospital({
  hospitalId: 'SHEFH',
  hospitalName: 'Sheffield Hospital',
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
})
const otherHospital = hospitalData.hospital({ hospitalId: 'OTHER', hospitalName: 'Other Hospital' })

const deleteCall = (endpoint = '') => ({ hospitalId: hospital.hospitalId, endpoint, method: 'DELETE' }) as const
const deleteRequests = (endpoint = '') => hmppsAgencyRegisterApi.getHospitalApiRequests(deleteCall(endpoint))

test.describe('Hospital register - delete hospital, address and phone number', () => {
  let details: AgencyDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetHospitals([hospital, otherHospital]),
      hmppsAgencyRegisterApi.stubGetHospital(hospital),
      hmppsAgencyRegisterApi.stubHospitalApi({ ...deleteCall(), status: 204 }),
      hmppsAgencyRegisterApi.stubHospitalApi({ ...deleteCall('address/2'), status: 204 }),
      hmppsAgencyRegisterApi.stubHospitalApi({ ...deleteCall('phone-number/5'), status: 204 }),
    ])
    await signIn(page)
    await page.goto(`/hospital-register/details?id=${hospital.hospitalId}`)
    details = await AgencyDetailsPage.verifyOnPage(page, hospital.hospitalName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows the hospital on the confirmation page without deleting it, and cancels safely', async ({ page }) => {
    const deleteButton = details.link('delete-hospital-button')
    await expect(deleteButton).toContainText('Delete hospital')
    await expect(deleteButton).toContainClass('govuk-button--warning')
    await deleteButton.click()

    const confirmation = await DeleteAgencyPage.verifyOnPage(page, hospital.hospitalName)
    await expect(confirmation.agencyDetails).toContainText('SHEFH')
    await expect(confirmation.agencyDetails).toContainText(hospital.hospitalName)
    await expect(confirmation.cancelLink).toHaveAttribute('href', '/hospital-register/details?id=SHEFH')
    await confirmation.cancelLink.click()
    await AgencyDetailsPage.verifyOnPage(page, hospital.hospitalName)
    expect(await deleteRequests()).toEqual([])
  })

  test('deletes the hospital and returns to the register', async ({ page }) => {
    await details.link('delete-hospital-button').click()
    const confirmation = await DeleteAgencyPage.verifyOnPage(page, hospital.hospitalName)
    await hmppsAgencyRegisterApi.stubGetHospitals([otherHospital])
    await confirmation.deleteButton.click()

    const list = await AgencyListPage.verifyOnPage(page, hospitalRegister)
    await expect(list.viewLink(otherHospital.hospitalId)).toBeVisible()
    await expect(list.viewLink(hospital.hospitalId)).toHaveCount(0)
    expect(await deleteRequests()).toHaveLength(1)
  })

  test('deletes only the selected address', async ({ page }) => {
    await expect(details.link('delete-address-link')).toHaveCount(2)
    await details.link('delete-address-link').nth(1).click()

    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'address', hospital.hospitalName)
    await expect(confirmation.heading).toHaveText(`Delete address for ${hospital.hospitalName}`)
    await expect(confirmation.details).toContainText('1 High Street')
    await expect(confirmation.details).not.toContainText('50 West Bar')
    expect(await deleteRequests('address/2')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetHospital({ ...hospital, addresses: [hospital.addresses[0]] })
    await confirmation.deleteButton.click()
    await expect((await AgencyDetailsPage.verifyOnPage(page, hospital.hospitalName)).updatedConfirmation).toBeVisible()
    expect(await deleteRequests('address/2')).toHaveLength(1)
    expect(await deleteRequests('address/1')).toEqual([])
  })

  test('deletes only the selected phone number', async ({ page }) => {
    await details.link('delete-phone-number-link').nth(1).click()
    const confirmation = await DeleteAgencyContactPage.verifyOnPage(page, 'phone', hospital.hospitalName)
    await expect(confirmation.details.locator('.phone-details')).toHaveText('0114 222 2222')
    expect(await deleteRequests('phone-number/5')).toEqual([])

    await hmppsAgencyRegisterApi.stubGetHospital({ ...hospital, phoneNumbers: [hospital.phoneNumbers[0]] })
    await confirmation.deleteButton.click()
    await expect((await AgencyDetailsPage.verifyOnPage(page, hospital.hospitalName)).updatedConfirmation).toBeVisible()
    expect(await deleteRequests('phone-number/5')).toHaveLength(1)
    expect(await deleteRequests('phone-number/4')).toEqual([])
  })
})
