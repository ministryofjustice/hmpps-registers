import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AgencyListPage, { approvedPremisesRegister } from '../pages/components/agencyListPage'
import DeleteAgencyPage from '../pages/components/edit/deleteAgencyPage'
import approvedPremisesData from '../../server/routes/testutils/mockApprovedPremisesData'

const premises = approvedPremisesData.approvedPremises({
  approvedPremisesId: 'SHFAP',
  approvedPremisesName: 'Sheffield Approved Premises',
})
const otherPremises = approvedPremisesData.approvedPremises({
  approvedPremisesId: 'OTHER',
  approvedPremisesName: 'Other approved premises',
})

const deleteCall = { approvedPremisesId: premises.approvedPremisesId, endpoint: '', method: 'DELETE' } as const
const deleteRequests = () => hmppsAgencyRegisterApi.getApprovedPremisesApiRequests(deleteCall)

test.describe('Approved premises register - delete approved premises', () => {
  let details: AgencyDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetAllApprovedPremises([premises, otherPremises]),
      hmppsAgencyRegisterApi.stubGetApprovedPremises(premises),
      hmppsAgencyRegisterApi.stubApprovedPremisesApi({ ...deleteCall, status: 204 }),
    ])
    await signIn(page)
    await page.goto(`/approved-premises-register/details?id=${premises.approvedPremisesId}`)
    details = await AgencyDetailsPage.verifyOnPage(page, premises.approvedPremisesName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows the confirmation page without deleting, and cancels safely', async ({ page }) => {
    const deleteButton = details.link('delete-approved-premises-button')
    await expect(deleteButton).toContainText('Delete approved premises')
    await expect(deleteButton).toContainClass('govuk-button--warning')
    await deleteButton.click()

    const confirmation = await DeleteAgencyPage.verifyOnPage(page, premises.approvedPremisesName)
    await expect(confirmation.agencyDetails).toContainText('SHFAP')
    await expect(confirmation.agencyDetails).toContainText(premises.approvedPremisesName)
    await expect(confirmation.cancelLink).toHaveAttribute('href', '/approved-premises-register/details?id=SHFAP')
    await confirmation.cancelLink.click()
    await AgencyDetailsPage.verifyOnPage(page, premises.approvedPremisesName)
    expect(await deleteRequests()).toEqual([])
  })

  test('deletes the approved premises and returns to the register', async ({ page }) => {
    await details.link('delete-approved-premises-button').click()
    const confirmation = await DeleteAgencyPage.verifyOnPage(page, premises.approvedPremisesName)
    await hmppsAgencyRegisterApi.stubGetAllApprovedPremises([otherPremises])
    await confirmation.deleteButton.click()

    const list = await AgencyListPage.verifyOnPage(page, approvedPremisesRegister)
    await expect(list.viewLink(otherPremises.approvedPremisesId)).toBeVisible()
    await expect(list.viewLink(premises.approvedPremisesId)).toHaveCount(0)
    expect(await deleteRequests()).toHaveLength(1)
  })
})
