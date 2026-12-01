import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  albanyPrison,
  belmarshPrison,
  moorlandPrison,
} from '../mockApis/hmppsAgencyRegisterApi'
import { findRequestBodies } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import PrisonAddressPage from '../pages/prison-register/prisonAddressPage'

const address = moorlandPrison.addresses[0]
const title = 'Amend prison - address details for MDI'
const updatedAddresses = () =>
  findRequestBodies('PUT', `/prison-register/prison-maintenance/id/MDI/address/${address.id}`)

test.describe('Prison register - amend existing prison address', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([
        albanyPrison,
        { ...belmarshPrison, active: false },
        moorlandPrison,
      ]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(moorlandPrison),
      hmppsAgencyRegisterApi.stubGetPrisonAddress(address),
      hmppsAgencyRegisterApi.stubUpdatePrisonAddress(),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAmendPage = async (page: Page) => {
    await details.amendAddressDetailsLink(`${address.id}`).click()
    return PrisonAddressPage.verifyOnPage(page, title)
  }

  test('will link to the amend page and prefill the current address', async ({ page }) => {
    await expect(details.prisonDetailsSection).toContainText(moorlandPrison.prisonName)
    await expect(details.amendAddressDetailsLink(`${address.id}`)).toContainText('Change')

    const amendPage = await openAmendPage(page)
    await expect(amendPage.addressLine1).toHaveValue(address.addressLine1)
    await expect(amendPage.addressLine2).toHaveValue(address.addressLine2)
    await expect(amendPage.town).toHaveValue(address.town)
    await expect(amendPage.county).toHaveValue(address.county)
    await expect(amendPage.postcode).toHaveValue(address.postcode)
    await expect(amendPage.country(address.country)).toBeChecked()
  })

  test('will validate the address', async ({ page }) => {
    const amendPage = await openAmendPage(page)
    await amendPage.town.fill('  ')
    await amendPage.saveButton.click()

    const withErrors = await PrisonAddressPage.verifyOnPage(page, title)
    await expect(withErrors.errorSummary).toContainText('Enter the town or city')
    expect(await updatedAddresses()).toEqual([])
  })

  test('will save the change and confirm the update', async ({ page }) => {
    const amendPage = await openAmendPage(page)
    await amendPage.town.fill('Doncaster Town')
    await amendPage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, moorlandPrison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await updatedAddresses()).toEqual([
      {
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        town: 'Doncaster Town',
        county: address.county,
        postcode: address.postcode,
        country: address.country,
      },
    ])
  })
})
