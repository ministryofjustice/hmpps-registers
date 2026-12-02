import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AgencyListPage, { otherAgencyRegister } from '../pages/components/agencyListPage'
import DeleteAgencyPage from '../pages/components/edit/deleteAgencyPage'
import otherAgencyData from '../../server/routes/testutils/mockOtherAgencyData'

const agency = otherAgencyData.otherAgency({
  agencyId: 'SHFAG',
  agencyName: 'Sheffield Agency',
})
const otherAgency = otherAgencyData.otherAgency({
  agencyId: 'OTHER',
  agencyName: 'Other other agency',
})

const deleteCall = { agencyId: agency.agencyId, endpoint: '', method: 'DELETE' } as const
const deleteRequests = () => hmppsAgencyRegisterApi.getOtherAgencyApiRequests(deleteCall)

test.describe('Other agency register - delete other agency', () => {
  let details: AgencyDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetOtherAgencies([agency, otherAgency]),
      hmppsAgencyRegisterApi.stubGetOtherAgency(agency),
      hmppsAgencyRegisterApi.stubOtherAgencyApi({ ...deleteCall, status: 204 }),
    ])
    await signIn(page)
    await page.goto(`/other-agency-register/details?id=${agency.agencyId}`)
    details = await AgencyDetailsPage.verifyOnPage(page, agency.agencyName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows the confirmation page without deleting, and cancels safely', async ({ page }) => {
    const deleteButton = details.link('delete-other-agency-button')
    await expect(deleteButton).toContainText('Delete other agency')
    await expect(deleteButton).toContainClass('govuk-button--warning')
    await deleteButton.click()

    const confirmation = await DeleteAgencyPage.verifyOnPage(page, agency.agencyName)
    await expect(confirmation.agencyDetails).toContainText('SHFAG')
    await expect(confirmation.agencyDetails).toContainText(agency.agencyName)
    await expect(confirmation.cancelLink).toHaveAttribute('href', '/other-agency-register/details?id=SHFAG')
    await confirmation.cancelLink.click()
    await AgencyDetailsPage.verifyOnPage(page, agency.agencyName)
    expect(await deleteRequests()).toEqual([])
  })

  test('deletes the other agency and returns to the register', async ({ page }) => {
    await details.link('delete-other-agency-button').click()
    const confirmation = await DeleteAgencyPage.verifyOnPage(page, agency.agencyName)
    await hmppsAgencyRegisterApi.stubGetOtherAgencies([otherAgency])
    await confirmation.deleteButton.click()

    const list = await AgencyListPage.verifyOnPage(page, otherAgencyRegister)
    await expect(list.viewLink(otherAgency.agencyId)).toBeVisible()
    await expect(list.viewLink(agency.agencyId)).toHaveCount(0)
    expect(await deleteRequests()).toHaveLength(1)
  })
})
