import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  cardiffPrison,
  cardiffPrisonWithWelshAddress,
} from '../mockApis/hmppsAgencyRegisterApi'
import { findRequestBodies } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import WelshPrisonAddressPage from '../pages/prison-register/welshPrisonAddressPage'
import { PrisonDetails } from '../../server/@types/prisonRegister'

const prison: PrisonDetails = { ...cardiffPrison, addresses: cardiffPrisonWithWelshAddress.addresses }
const address = prison.addresses[0]
const title = 'Amend Welsh address details for CFI'
const welshAddressUpdates = () =>
  findRequestBodies('PUT', '/prison-register/prison-maintenance/id/CFI/welsh-address/16')

test.describe('Prison register - amend existing Welsh prison address', () => {
  let details: PrisonDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
      hmppsAgencyRegisterApi.stubGetPrisonAddress(address),
      hmppsAgencyRegisterApi.stubPutWelshPrisonAddress({ prisonId: 'CFI', addressId: '16' }),
    ])
    await signIn(page)
    details = await PrisonDetailsPage.openFromHomePage(page, prison)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  const openAmendPage = async (page: Page) => {
    await details.amendWelshAddressDetailsLink('16').click()
    return WelshPrisonAddressPage.verifyOnPage(page, title)
  }

  test('will link to the amend page and prefill the current Welsh address', async ({ page }) => {
    await expect(details.prisonDetailsSection).toContainText(prison.prisonName)
    await expect(details.amendWelshAddressDetailsLink('16')).toContainText('Change')
    await expect(details.deleteWelshAddressDetailsLink('16')).toContainText('Delete')

    const amendPage = await openAmendPage(page)
    await expect(amendPage.addressLine1).toHaveValue(address.addressLine1InWelsh)
    await expect(amendPage.addressLine2).toHaveValue(address.addressLine2InWelsh)
    await expect(amendPage.town).toHaveValue(address.townInWelsh)
    await expect(amendPage.county).toHaveValue(address.countyInWelsh)
  })

  test('will validate the address', async ({ page }) => {
    const amendPage = await openAmendPage(page)
    await amendPage.town.fill('  ')
    await amendPage.saveButton.click()

    const withErrors = await WelshPrisonAddressPage.verifyOnPage(page, title)
    await expect(withErrors.errorSummary).toContainText('Enter the town or city')
    expect(await welshAddressUpdates()).toEqual([])
  })

  test('will save the change and confirm the update', async ({ page }) => {
    const amendPage = await openAmendPage(page)
    await amendPage.town.fill('Dinas Caerdydd')
    await amendPage.saveButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    expect(await welshAddressUpdates()).toEqual([
      {
        addressLine1InWelsh: address.addressLine1InWelsh,
        addressLine2InWelsh: address.addressLine2InWelsh,
        townInWelsh: 'Dinas Caerdydd',
        countyInWelsh: address.countyInWelsh,
        countryInWelsh: 'Cymru',
      },
    ])
  })
})
