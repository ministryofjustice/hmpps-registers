import { expect, test } from '@playwright/test'
import hmppsAgencyRegisterApi, { albanyPrison, cardiffPrison, moorlandPrison } from '../mockApis/hmppsAgencyRegisterApi'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'

test.describe('Prison register - prison details navigation', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([albanyPrison, moorlandPrison, cardiffPrison]),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(moorlandPrison),
      hmppsAgencyRegisterApi.stubGetPrisonDetails(albanyPrison),
    ])
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('Will display prison details', async ({ page }) => {
    const { prisonDetailsSection } = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)

    await expect(prisonDetailsSection).toContainText(moorlandPrison.prisonId)
    await expect(prisonDetailsSection).toContainText(moorlandPrison.prisonName)
    await expect(prisonDetailsSection).toContainText('Active')
    await expect(prisonDetailsSection).not.toContainText('Male')
    await expect(prisonDetailsSection).toContainText('Female')
    await expect(prisonDetailsSection).toContainText('Contracted')
    await expect(prisonDetailsSection).toContainText('Operator')
    await expect(prisonDetailsSection).toContainText('G4S')
    await expect(prisonDetailsSection).toContainText('Prison types')
    await expect(prisonDetailsSection).toContainText('His Majesty’s Prison,')
    await expect(prisonDetailsSection).toContainText('His Majesty’s Youth Offender Institution')
  })

  test('Will display departments with change, delete and add links', async ({ page }) => {
    const details = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)

    await expect(details.departmentsSection).toContainText('Departments')
    await expect(details.departmentsSection).toContainText('Social visits')
    await expect(details.departmentsSection).toContainText('social.visits@moorland.example.com')
    await expect(details.departmentsSection).toContainText('01302 111111')
    await expect(details.departmentsSection).toContainText('https://www.example.com/moorland/visits')
    await expect(details.departmentsSection).toContainText('Offender management unit')
    await expect(details.updateDepartmentLink('SOCIAL_VISIT')).toHaveAttribute(
      'href',
      '/prison-register/department/update?id=MDI&departmentType=SOCIAL_VISIT',
    )
    await expect(details.deleteDepartmentLink('SOCIAL_VISIT')).toHaveAttribute(
      'href',
      '/prison-register/department/delete?id=MDI&departmentType=SOCIAL_VISIT',
    )
    await expect(details.addDepartmentLink).toHaveAttribute('href', '/prison-register/department/create?id=MDI')
  })

  test('Will display prison address details without link to add welsh address', async ({ page }) => {
    const details = await PrisonDetailsPage.openFromHomePage(page, moorlandPrison)
    const [address] = moorlandPrison.addresses
    const section = details.addressDetailsSection('21')

    await expect(section).not.toContainText(String(address.id))
    await expect(section).toContainText(address.addressLine1)
    await expect(section).toContainText(address.addressLine2)
    await expect(section).toContainText(address.town)
    await expect(section).toContainText(address.county)
    await expect(section).toContainText(address.postcode)
    await expect(section).toContainText(address.country)
    await expect(details.addWelshAddressLink('21')).toHaveCount(0)
  })

  test('Will display prison address with link to add welsh address', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubGetPrisonDetails(cardiffPrison)

    const details = await PrisonDetailsPage.openFromHomePage(page, cardiffPrison)

    await expect(details.addWelshAddressLink('16')).toHaveCount(1)
  })

  test('Will not display prison types when none present', async ({ page }) => {
    const { prisonDetailsSection } = await PrisonDetailsPage.openFromHomePage(page, albanyPrison)

    await expect(prisonDetailsSection).not.toContainText('Type(s)')
  })

  test('Will not show the operator when not contracted', async ({ page }) => {
    const { prisonDetailsSection } = await PrisonDetailsPage.openFromHomePage(page, albanyPrison)

    await expect(prisonDetailsSection).toContainText('Contracted')
    await expect(prisonDetailsSection).not.toContainText('Operator')
  })
})
