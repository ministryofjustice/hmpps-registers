import { expect, test, type Locator, type Page } from '@playwright/test'
import { type SuperAgentRequest } from 'superagent'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import PrisonDetailsPage from '../pages/prison-register/prisonDetailsPage'
import UpdateAgencyReferencePage, { type ReferenceField } from '../pages/components/edit/updateAgencyReferencePage'
import prisonData from '../../server/routes/testutils/mockPrisonData'
import { CodeDescription } from '../../server/@types/prisonRegister'

const prison = prisonData.prisonDetails({
  prisonId: 'MDI',
  prisonName: 'HMP Moorland',
  cjitCode: 'C00MD00',
  area: areas[0],
  region: regions[0],
  geographicalArea: areas[1],
  localAuthority: localAuthorities[0],
  payrollRegion: payrollRegions[0],
})

const unchangedFields: Record<string, string> = {
  cjitCode: 'C00MD00',
  areaCode: areas[0].code,
  regionCode: regions[0].code,
  geographicalAreaCode: areas[1].code,
  localAuthorityCode: localAuthorities[0].code,
  payrollRegionCode: payrollRegions[0].code,
}

type Field = ReferenceField & {
  prisonKey: string
  path: string
  link: (details: PrisonDetailsPage) => Locator
  stub: (items: CodeDescription[]) => SuperAgentRequest
  items: CodeDescription[]
  /** the front end's own search endpoint that the autocomplete calls */
  searchPath: string
  search: string
  expected: CodeDescription
  dtoKey: string
  currentCode: string
}

const fields: Field[] = [
  {
    id: 'area',
    label: 'area',
    prisonKey: 'area',
    path: 'area',
    link: details => details.updateAreaLink,
    stub: hmppsAgencyRegisterApi.stubGetAreas,
    items: areas,
    searchPath: '/api/search-area?',
    search: 'sOuTh',
    expected: areas[2],
    dtoKey: 'areaCode',
    currentCode: 'YH',
  },
  {
    id: 'region',
    label: 'region',
    prisonKey: 'region',
    path: 'region',
    link: details => details.updateRegionLink,
    stub: hmppsAgencyRegisterApi.stubGetRegions,
    items: regions,
    searchPath: '/api/search-region?',
    search: 'nOrTh',
    expected: regions[1],
    dtoKey: 'regionCode',
    currentCode: 'YH',
  },
  {
    id: 'geographicalArea',
    label: 'geographical area',
    prisonKey: 'geographicalArea',
    path: 'geographical-area',
    link: details => details.updateGeographicalAreaLink,
    stub: hmppsAgencyRegisterApi.stubGetAreas,
    items: areas,
    searchPath: '/api/search-area?',
    search: 'wEsT',
    expected: areas[2],
    dtoKey: 'geographicalAreaCode',
    currentCode: 'SY',
  },
  {
    id: 'localAuthority',
    label: 'local authority',
    prisonKey: 'localAuthority',
    path: 'local-authority',
    link: details => details.updateLocalAuthorityLink,
    stub: hmppsAgencyRegisterApi.stubGetLocalAuthorities,
    items: localAuthorities,
    searchPath: '/api/search-local-authority?',
    search: 'lEe',
    expected: localAuthorities[1],
    dtoKey: 'localAuthorityCode',
    currentCode: 'SHEF',
  },
  {
    id: 'payrollRegion',
    label: 'payroll region',
    prisonKey: 'payrollRegion',
    path: 'payroll-region',
    link: details => details.updatePayrollRegionLink,
    stub: hmppsAgencyRegisterApi.stubGetPayrollRegions,
    items: payrollRegions,
    searchPath: '/api/search-payroll-region?',
    search: 'nOrTh',
    expected: payrollRegions[1],
    dtoKey: 'payrollRegionCode',
    currentCode: 'YH',
  },
]

const updatedPrisonAreas = () => hmppsAgencyRegisterApi.getUpdatedPrisonAreas(prison.prisonId)

fields.forEach(f => {
  test.describe(`Prison register - update ${f.label}`, () => {
    let details: PrisonDetailsPage

    test.beforeEach(async ({ page }) => {
      await Promise.all([
        hmppsAgencyRegisterApi.stubGetPrisonsWithFilter([prison]),
        hmppsAgencyRegisterApi.stubGetPrisonDetails(prison),
        hmppsAgencyRegisterApi.stubUpdatePrisonArea(prison.prisonId),
        f.stub(f.items),
      ])
      await signIn(page)
      details = await PrisonDetailsPage.openFromHomePage(page, prison)
    })

    test.afterEach(async () => {
      await resetStubs()
    })

    const openUpdatePage = async (page: Page) => {
      await f.link(details).click()
      return UpdateAgencyReferencePage.verifyOnPage(page, f, prison.prisonName)
    }

    /** Types into the autocomplete as a user would, so that it searches */
    const typeSearch = async (updatePage: UpdateAgencyReferencePage, text: string) => {
      await updatePage.input.clear()
      await updatePage.input.pressSequentially(text)
    }

    test('will link to the update page and prefill the current value', async ({ page }) => {
      await expect(f.link(details)).toHaveAttribute('href', `/prison-register/${f.path}/update?id=MDI`)
      const updatePage = await openUpdatePage(page)
      await expect(updatePage.input).toHaveValue(f.items.find(i => i.code === f.currentCode).description)
      await expect(updatePage.code).toHaveValue(f.currentCode)
      await expect(updatePage.cancelLink).toHaveAttribute('href', '/prison-register/details?id=MDI')
    })

    test('will prefill empty when none is assigned', async ({ page }) => {
      await hmppsAgencyRegisterApi.stubGetPrisonDetails({ ...prison, [f.prisonKey]: null })
      const updatePage = await openUpdatePage(page)
      await expect(updatePage.input).toHaveValue('')
      await expect(updatePage.code).toHaveValue('')
    })

    test('will search, submit the selected code and keep the other fields unchanged', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      const searched = page.waitForResponse(response => response.url().includes(f.searchPath))
      await typeSearch(updatePage, f.search)
      await searched
      await expect(updatePage.suggestionList).not.toContainText(f.expected.code)
      await updatePage.suggestion(f.expected.description).click()
      await expect(updatePage.code).toHaveValue(f.expected.code)
      await updatePage.saveButton.click()

      await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
      await expect(page).toHaveURL(/\/prison-register\/details\?id=MDI&action=UPDATED/)
      expect(await updatedPrisonAreas()).toEqual([{ ...unchangedFields, [f.dtoKey]: f.expected.code }])
    })

    test('will clear an existing value', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await updatePage.input.clear()
      await updatePage.saveButton.click()

      await PrisonDetailsPage.verifyOnPage(page, prison.prisonName)
      const { [f.dtoKey]: removed, ...others } = unchangedFields
      expect(await updatedPrisonAreas()).toEqual([others])
    })

    test('will reject unselected free text and retain it', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await typeSearch(updatePage, 'Not a real value')
      await updatePage.saveButton.click()

      const withErrors = await UpdateAgencyReferencePage.verifyOnPage(page, f, prison.prisonName)
      await expect(withErrors.error).toContainText(`Select a valid ${f.label} from the suggestions`)
      await expect(withErrors.input).toHaveValue('Not a real value')
      expect(await updatedPrisonAreas()).toEqual([])
    })

    test('will retain the selected value when the API rejects the update', async ({ page }) => {
      await hmppsAgencyRegisterApi.stubUpdatePrisonAreaError({
        prisonId: prison.prisonId,
        userMessage: `${f.label} could not be updated`,
      })
      const updatePage = await openUpdatePage(page)
      await typeSearch(updatePage, f.search)
      await updatePage.suggestion(f.expected.description).click()
      await updatePage.saveButton.click()

      const withErrors = await UpdateAgencyReferencePage.verifyOnPage(page, f, prison.prisonName)
      await expect(withErrors.error).toContainText(`${f.label} could not be updated`)
      await expect(withErrors.input).toHaveValue(f.expected.description)
      await expect(withErrors.code).toHaveValue(f.expected.code)
    })
  })
})
