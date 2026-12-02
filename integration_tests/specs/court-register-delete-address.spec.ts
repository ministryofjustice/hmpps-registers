import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import DeleteAgencyContactPage from '../pages/components/edit/deleteAgencyContactPage'
import courtData from '../../server/routes/testutils/mockCourtData'

const court = courtData.court({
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
})

const deletedRequests = (addressId: number) =>
  hmppsAgencyRegisterApi.getDeletedCourtAddressRequests({ courtId: court.courtId, addressId })

test.describe('Court register - delete address', () => {
  let details: CourtDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetCourt(court),
      hmppsAgencyRegisterApi.stubDeleteCourtAddress({ courtId: court.courtId, addressId: 2 }),
    ])
    await signIn(page)
    await page.goto(`/court-register/details?id=${court.courtId}`)
    details = await CourtDetailsPage.verifyOnPage(page, court.courtName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows a delete link beside update for each address', async () => {
    await expect(details.deleteAddressLinks).toHaveCount(2)
    const secondAddress = details.rows('Address').nth(1)
    await expect(secondAddress.getByTestId('update-address-link')).toBeVisible()
    await expect(secondAddress.getByTestId('delete-address-link')).toContainText('Delete')
    await expect(secondAddress.getByTestId('delete-address-link')).toHaveAttribute(
      'href',
      '/court-register/address/delete?id=SHFCC&addressId=2',
    )
  })

  test('does not show delete links when there are no addresses', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, addresses: [] })
    await page.reload()

    const reloaded = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(reloaded.rows('No addresses provided.')).toHaveCount(1)
    await expect(reloaded.deleteAddressLinks).toHaveCount(0)
  })

  test('shows the selected address without deleting and cancels without changing it', async ({ page }) => {
    await details.deleteAddressLinks.nth(1).click()

    const deletePage = await DeleteAgencyContactPage.verifyOnPage(page, 'address', court.courtName)
    await expect(deletePage.heading).toHaveText(`Delete address for ${court.courtName}`)
    await expect(deletePage.caption).toHaveText('Delete address')
    await expect(deletePage.details).toContainText('1 High Street')
    await expect(deletePage.details).not.toContainText('50 West Bar')
    await expect(deletePage.contactId).toHaveValue('2')
    await expect(deletePage.deleteButton).toContainClass('govuk-button--warning')
    expect(await deletedRequests(2)).toBe(0)

    await deletePage.cancelLink.click()
    await expect((await CourtDetailsPage.verifyOnPage(page, court.courtName)).value('Address')).toHaveCount(2)
    expect(await deletedRequests(2)).toBe(0)
  })

  test('deletes only the selected address and returns with a success message', async ({ page }) => {
    await details.deleteAddressLinks.nth(1).click()
    const deletePage = await DeleteAgencyContactPage.verifyOnPage(page, 'address', court.courtName)
    await hmppsAgencyRegisterApi.stubGetCourt({ ...court, addresses: [court.addresses[0]] })
    await deletePage.deleteButton.click()

    const updated = await CourtDetailsPage.verifyOnPage(page, court.courtName)
    await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
    await expect(updated.courtUpdatedConfirmationBlock).toContainText('Court has been updated successfully')
    await expect(updated.value('Address')).toHaveCount(1)
    await expect(updated.value('Address')).toContainText('50 West Bar')
    expect(await deletedRequests(2)).toBe(1)
    expect(await deletedRequests(1)).toBe(0)
  })
})
