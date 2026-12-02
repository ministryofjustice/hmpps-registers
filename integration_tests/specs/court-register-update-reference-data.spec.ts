import { expect, test, type Page } from '@playwright/test'
import { type SuperAgentRequest } from 'superagent'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import CourtDetailsPage from '../pages/court-register/courtDetailsPage'
import UpdateAgencyReferencePage, { type ReferenceField } from '../pages/components/edit/updateAgencyReferencePage'
import courtData from '../../server/routes/testutils/mockCourtData'
import { CodeDescription } from '../../server/@types/prisonRegister'

const court = courtData.court({
  courtId: 'SHFCC',
  courtName: 'Sheffield Crown Court',
  active: false,
  inactiveDate: '2024-01-31',
  area: areas[0],
  region: regions[0],
  geographicalArea: areas[0],
  localAuthority: localAuthorities[0],
  payrollRegion: payrollRegions[0],
})

/** What the update sends when nothing is changed */
const unchangedCourt: Record<string, unknown> = {
  courtName: court.courtName,
  description: court.description,
  active: false,
  inactiveDate: '2024-01-31',
  cjitCode: court.cjitCode,
  accessibleAccess: court.accessibleAccess,
  courtTypeCode: court.courtType.code,
  areaCode: areas[0].code,
  regionCode: regions[0].code,
  geographicalAreaCode: areas[0].code,
  localAuthorityCode: localAuthorities[0].code,
  payrollRegionCode: payrollRegions[0].code,
}

type Field = ReferenceField & {
  courtKey: 'area' | 'region' | 'geographicalArea' | 'localAuthority' | 'payrollRegion'
  /** the field's part of the update page URL, which is also part of its update link's test ID */
  path: string
  stub: (items: CodeDescription[]) => SuperAgentRequest
  items: CodeDescription[]
  /** the front end's own search endpoint that the autocomplete calls */
  searchPath: string
  /** mixed case, to show the search ignores case */
  search: string
  /** what the search finds, the first of which is the one chosen */
  matches: CodeDescription[]
  dtoKey: string
  failureMessage: string
}

const fields: Field[] = [
  {
    id: 'area',
    label: 'area',
    courtKey: 'area',
    path: 'area',
    stub: hmppsAgencyRegisterApi.stubGetAreas,
    items: areas,
    searchPath: '/api/search-area',
    search: 'sOuTh',
    matches: [areas[1], areas[2]],
    dtoKey: 'areaCode',
    failureMessage: 'Unable to load areas. Try searching again.',
  },
  {
    id: 'region',
    label: 'region',
    courtKey: 'region',
    path: 'region',
    stub: hmppsAgencyRegisterApi.stubGetRegions,
    items: regions,
    searchPath: '/api/search-region',
    search: 'nOrTh',
    matches: [regions[1]],
    dtoKey: 'regionCode',
    failureMessage: 'Unable to load regions. Try searching again.',
  },
  {
    id: 'geographicalArea',
    label: 'geographical area',
    courtKey: 'geographicalArea',
    path: 'geographical-area',
    stub: hmppsAgencyRegisterApi.stubGetAreas,
    items: areas,
    searchPath: '/api/search-area',
    search: 'sOuTh',
    matches: [areas[1], areas[2]],
    dtoKey: 'geographicalAreaCode',
    failureMessage: 'Unable to load geographical areas. Try searching again.',
  },
  {
    id: 'localAuthority',
    label: 'local authority',
    courtKey: 'localAuthority',
    path: 'local-authority',
    stub: hmppsAgencyRegisterApi.stubGetLocalAuthorities,
    items: localAuthorities,
    searchPath: '/api/search-local-authority',
    search: 'lEe',
    matches: [localAuthorities[1]],
    dtoKey: 'localAuthorityCode',
    failureMessage: 'Unable to load local authorities. Try searching again.',
  },
  {
    id: 'payrollRegion',
    label: 'payroll region',
    courtKey: 'payrollRegion',
    path: 'payroll-region',
    stub: hmppsAgencyRegisterApi.stubGetPayrollRegions,
    items: payrollRegions,
    searchPath: '/api/search-payroll-region',
    search: 'nOrTh',
    matches: [payrollRegions[1]],
    dtoKey: 'payrollRegionCode',
    failureMessage: 'Unable to load payroll regions. Try searching again.',
  },
]

const updatedCourts = () => hmppsAgencyRegisterApi.getUpdatedCourts(court.courtId)

/** Matches the autocomplete's searches, or only those for the given text */
const searchesFor = (f: Field, text?: string) => (url: URL) =>
  url.pathname === f.searchPath && (text === undefined || url.searchParams.get('searchString') === text)

fields.forEach(f => {
  const current = court[f.courtKey]
  const [expected] = f.matches

  test.describe(`Court register - update ${f.label}`, () => {
    let details: CourtDetailsPage

    test.beforeEach(async ({ page }) => {
      await Promise.all([
        hmppsAgencyRegisterApi.stubGetCourts([court]),
        hmppsAgencyRegisterApi.stubGetCourt(court),
        hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId),
        f.stub(f.items),
      ])
      await signIn(page)
      details = await CourtDetailsPage.openFromHomePage(page, court)
    })

    test.afterEach(async () => {
      await resetStubs()
    })

    const openUpdatePage = async (page: Page) => {
      await (await CourtDetailsPage.verifyOnPage(page, court.courtName)).updateLink(f.path).click()
      return UpdateAgencyReferencePage.verifyOnPage(page, f, court.courtName)
    }

    /** Types into the autocomplete as a user would, so that it searches */
    const typeSearch = async (updatePage: UpdateAgencyReferencePage, text: string) => {
      await updatePage.input.clear()
      await updatePage.input.pressSequentially(text)
    }

    const chooseExpected = async (updatePage: UpdateAgencyReferencePage) => {
      await typeSearch(updatePage, f.search)
      await updatePage.suggestion(expected.description).click()
      await expect(updatePage.code).toHaveValue(expected.code)
    }

    test('will link to the update page and prefill the current value', async ({ page }) => {
      await expect(details.updateLink(f.path)).toHaveAttribute('href', `/court-register/${f.path}/update?id=SHFCC`)
      const updatePage = await openUpdatePage(page)
      await expect(updatePage.input).toHaveValue(current.description)
      await expect(updatePage.code).toHaveValue(current.code)
      await expect(updatePage.cancelLink).toHaveAttribute('href', '/court-register/details?id=SHFCC')
    })

    test('will prefill empty when none is assigned', async ({ page }) => {
      await hmppsAgencyRegisterApi.stubGetCourt({ ...court, [f.courtKey]: null })
      const updatePage = await openUpdatePage(page)
      await expect(updatePage.input).toHaveValue('')
      await expect(updatePage.code).toHaveValue('')
    })

    test('will cancel without saving and show the current value again', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await updatePage.input.clear()
      await updatePage.cancelLink.click()

      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      expect(await updatedCourts()).toEqual([])
      await expect((await openUpdatePage(page)).input).toHaveValue(current.description)
    })

    test('will search ignoring case, show only descriptions and submit only the selected code', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      const searched = page.waitForResponse(response => searchesFor(f, f.search)(new URL(response.url())))
      await typeSearch(updatePage, f.search)
      expect(await (await searched).json()).toEqual(f.matches)
      await expect(updatePage.suggestionList.getByRole('option')).toHaveCount(f.matches.length)
      await expect(updatePage.suggestionList).not.toContainText(expected.code)
      await updatePage.suggestion(expected.description).click()
      await expect(updatePage.input).toHaveValue(expected.description)
      await expect(updatePage.code).toHaveValue(expected.code)
      await updatePage.saveButton.click()

      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      await expect(page).toHaveURL(/\/court-register\/details\?id=SHFCC&action=UPDATED/)
      expect(await updatedCourts()).toEqual([{ ...unchangedCourt, [f.dtoKey]: expected.code }])
    })

    test('will keep the current value when saved unchanged', async ({ page }) => {
      await (await openUpdatePage(page)).saveButton.click()

      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      expect(await updatedCourts()).toEqual([unchangedCourt])
    })

    test('will select a suggestion using the keyboard', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await typeSearch(updatePage, f.search)
      await expect(updatePage.suggestionList.getByRole('option')).toHaveCount(f.matches.length)
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await expect(updatePage.code).toHaveValue(expected.code)
      await updatePage.saveButton.click()

      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      expect(await updatedCourts()).toEqual([{ ...unchangedCourt, [f.dtoKey]: expected.code }])
    })

    test('will clear an existing value', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await updatePage.input.clear()
      await updatePage.saveButton.click()

      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      const { [f.dtoKey]: removed, ...others } = unchangedCourt
      expect(await updatedCourts()).toEqual([others])
    })

    test('will reject unselected free text, retain it and allow correction', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      const freeText = `Not a real ${f.label}`
      await typeSearch(updatePage, freeText)
      await updatePage.saveButton.click()

      await expect(updatePage.error).toContainText(`Select a valid ${f.label} from the suggestions`)
      await expect(updatePage.input).toHaveValue(freeText)
      await expect(updatePage.input).toHaveClass(/govuk-input--error/)
      await expect(updatePage.input).toHaveAttribute('aria-describedby', new RegExp(`${f.id}-error`))
      await expect(updatePage.code).toHaveValue('')
      expect(await updatedCourts()).toEqual([])

      await chooseExpected(updatePage)
      await updatePage.saveButton.click()
      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      expect(await updatedCourts()).toEqual([{ ...unchangedCourt, [f.dtoKey]: expected.code }])
    })

    test('will forget the selected code when the description is edited afterwards', async ({ page }) => {
      const updatePage = await openUpdatePage(page)
      await chooseExpected(updatePage)
      await updatePage.input.press('End')
      await updatePage.input.pressSequentially(' invalid')
      await expect(updatePage.code).toHaveValue('')
      await updatePage.saveButton.click()

      await expect(updatePage.error).toContainText(`Select a valid ${f.label} from the suggestions`)
      expect(await updatedCourts()).toEqual([])
    })

    test('will retain the selected value when the API rejects the update and allow a retry', async ({ page }) => {
      await hmppsAgencyRegisterApi.stubCourtMutationError({
        courtId: court.courtId,
        endpoint: '',
        method: 'PUT',
        userMessage: `${f.label} could not be updated`,
      })
      const updatePage = await openUpdatePage(page)
      await chooseExpected(updatePage)
      await updatePage.saveButton.click()

      await expect(updatePage.error).toContainText(`${f.label} could not be updated`)
      await expect(updatePage.input).toHaveValue(expected.description)
      await expect(updatePage.code).toHaveValue(expected.code)

      await hmppsAgencyRegisterApi.stubUpdateCourt(court.courtId)
      await updatePage.saveButton.click()
      await CourtDetailsPage.verifyOnPage(page, court.courtName)
      const sent = { ...unchangedCourt, [f.dtoKey]: expected.code }
      expect(await updatedCourts()).toEqual([sent, sent])
    })

    test('will show a search failure and recover when searching again', async ({ page }) => {
      let searchFails = true
      await page.route(searchesFor(f), route => (searchFails ? route.fulfill({ status: 503 }) : route.continue()))
      const updatePage = await openUpdatePage(page)
      await typeSearch(updatePage, f.search)
      await expect(updatePage.searchStatus).toContainText(f.failureMessage)

      searchFails = false
      await typeSearch(updatePage, f.search)
      await updatePage.suggestion(expected.description).click()
      await expect(updatePage.searchStatus).toHaveText('')
      await expect(updatePage.code).toHaveValue(expected.code)
    })

    test('will ignore an older search response and show suggestion markup as text', async ({ page }) => {
      const markup = { code: 'X1', description: 'Other <strong>escaped</strong>' }
      // the first search is held back until the test releases it, so its reply always arrives after the second's
      const slowSearch: { release?: () => void } = {}
      const slowSearchReleased = new Promise<void>(resolve => {
        slowSearch.release = resolve
      })
      await page.route(searchesFor(f, f.search), async route => {
        await slowSearchReleased
        await route.fulfill({ json: f.matches })
      })
      await page.route(searchesFor(f, 'Other'), route => route.fulfill({ json: [markup] }))
      const updatePage = await openUpdatePage(page)

      const slowSearchStarted = page.waitForRequest(request => searchesFor(f, f.search)(new URL(request.url())))
      const slowSearchFinished = page.waitForResponse(response => searchesFor(f, f.search)(new URL(response.url())))
      await typeSearch(updatePage, f.search)
      await slowSearchStarted
      const latestSearch = page.waitForResponse(response => searchesFor(f, 'Other')(new URL(response.url())))
      await typeSearch(updatePage, 'Other')
      await latestSearch
      slowSearch.release?.()
      await slowSearchFinished

      const options = updatePage.suggestionList.getByRole('option')
      await expect(options).toHaveCount(1)
      await expect(options).toHaveText(markup.description)
      await expect(options.locator('strong')).toHaveCount(0)
    })
  })
})
