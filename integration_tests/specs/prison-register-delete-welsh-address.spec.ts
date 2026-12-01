import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi, {
  cardiffPrison,
  cardiffPrisonWithWelshAddress,
} from '../mockApis/hmppsAgencyRegisterApi'
import { findRequestBodies } from '../mockApis/wiremock'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import DeletePrisonAddressPage from '../pages/prison-register/deletePrisonAddressPage'
import { PrisonDetails } from '../../server/@types/prisonRegister'

const prison: PrisonDetails = { ...cardiffPrison, addresses: cardiffPrisonWithWelshAddress.addresses }
const address = prison.addresses[0]
const title = 'Delete Welsh address for CFI'
const welshAddressUpdates = () =>
  findRequestBodies('PUT', '/prison-register/prison-maintenance/id/CFI/welsh-address/16')

test.describe('Prison register - delete prison Welsh address', () => {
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

  const openDeletePage = async (page: Page) => {
    await details.deleteWelshAddressDetailsLink('16').click()
    return DeletePrisonAddressPage.verifyOnPage(page, title)
  }

  test('will link to a confirmation page showing the Welsh address', async ({ page }) => {
    await expect(details.prisonDetailsSection).toContainText(prison.prisonName)
    await expect(details.deleteWelshAddressDetailsLink('16')).toContainText('Delete')

    const deletePage = await openDeletePage(page)
    await expect(deletePage.address).toContainText(address.addressLine1InWelsh)
    await expect(deletePage.address).toContainText(address.townInWelsh)
    expect(await welshAddressUpdates()).toEqual([])
  })

  test('will remove the Welsh address once confirmed', async ({ page }) => {
    const deletePage = await openDeletePage(page)
    await deletePage.deleteButton.click()

    const updated = await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
    await expect(updated.prisonUpdatedConfirmationBlock).toBeVisible()
    // the app redirects without waiting for this request, so it may arrive after the page has loaded
    await expect.poll(welshAddressUpdates).toEqual([
      {
        addressLine1InWelsh: null,
        addressLine2InWelsh: null,
        townInWelsh: null,
        countyInWelsh: null,
        countryInWelsh: null,
      },
    ])
  })
})
