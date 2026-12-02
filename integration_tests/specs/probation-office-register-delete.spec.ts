import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AgencyListPage, { probationOfficeRegister } from '../pages/components/agencyListPage'
import DeleteAgencyPage from '../pages/components/edit/deleteAgencyPage'
import probationOfficeData from '../../server/routes/testutils/mockProbationOfficeData'

const office = probationOfficeData.probationOffice({
  probationOfficeId: 'SHFPO',
  probationOfficeName: 'Sheffield Probation Office',
})
const otherOffice = probationOfficeData.probationOffice({
  probationOfficeId: 'OTHER',
  probationOfficeName: 'Other probation office',
})

const deleteCall = { probationOfficeId: office.probationOfficeId, endpoint: '', method: 'DELETE' } as const
const deleteRequests = () => hmppsAgencyRegisterApi.getProbationOfficeApiRequests(deleteCall)

test.describe('Probation office register - delete probation office', () => {
  let details: AgencyDetailsPage

  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetProbationOffices([office, otherOffice]),
      hmppsAgencyRegisterApi.stubGetProbationOffice(office),
      hmppsAgencyRegisterApi.stubProbationOfficeApi({ ...deleteCall, status: 204 }),
    ])
    await signIn(page)
    await page.goto(`/probation-office-register/details?id=${office.probationOfficeId}`)
    details = await AgencyDetailsPage.verifyOnPage(page, office.probationOfficeName)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('shows the confirmation page without deleting, and cancels safely', async ({ page }) => {
    const deleteButton = details.link('delete-probation-office-button')
    await expect(deleteButton).toContainText('Delete probation office')
    await expect(deleteButton).toContainClass('govuk-button--warning')
    await deleteButton.click()

    const confirmation = await DeleteAgencyPage.verifyOnPage(page, office.probationOfficeName)
    await expect(confirmation.agencyDetails).toContainText('SHFPO')
    await expect(confirmation.agencyDetails).toContainText(office.probationOfficeName)
    await expect(confirmation.cancelLink).toHaveAttribute('href', '/probation-office-register/details?id=SHFPO')
    await confirmation.cancelLink.click()
    await AgencyDetailsPage.verifyOnPage(page, office.probationOfficeName)
    expect(await deleteRequests()).toEqual([])
  })

  test('deletes the probation office and returns to the register', async ({ page }) => {
    await details.link('delete-probation-office-button').click()
    const confirmation = await DeleteAgencyPage.verifyOnPage(page, office.probationOfficeName)
    await hmppsAgencyRegisterApi.stubGetProbationOffices([otherOffice])
    await confirmation.deleteButton.click()

    const list = await AgencyListPage.verifyOnPage(page, probationOfficeRegister)
    await expect(list.viewLink(otherOffice.probationOfficeId)).toBeVisible()
    await expect(list.viewLink(office.probationOfficeId)).toHaveCount(0)
    expect(await deleteRequests()).toHaveLength(1)
  })
})
