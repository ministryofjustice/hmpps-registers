import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { policeCustodySuiteRegister } from '../pages/components/agencyListPage'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AddAgencyStepPage, {
  type AddAgencyReferenceField,
  sharedStepTitles,
} from '../pages/components/create/addAgencyStepPage'
import AddAgencyCheckAnswersPage from '../pages/components/create/addAgencyCheckAnswersPage'
import policeCustodySuiteData from '../../server/routes/testutils/mockPoliceCustodySuiteData'
import { PoliceCustodySuite } from '../../server/@types/prisonRegister'

const existingSuite = policeCustodySuiteData.policeCustodySuite({
  policeCustodySuiteId: 'SHFPCS',
  policeCustodySuiteName: 'Sheffield Police Custody Suite',
})

const detailsTitle = 'Enter police custody suite details'

type ReferenceAnswer = { search: string; code: string; description: string }
type ReferenceAnswers = Partial<Record<AddAgencyReferenceField, ReferenceAnswer>>
type Answers = {
  policeCustodySuiteId: string
  policeCustodySuiteName: string
  description?: string
  cjitCode?: string
} & ReferenceAnswers

const fullAnswers: Answers = {
  policeCustodySuiteId: 'NEWPCS',
  policeCustodySuiteName: 'New Police Custody Suite',
  description: 'A brand new police custody suite',
  cjitCode: 'C00NW00',
  area: { search: 'South', code: 'SY', description: 'South Yorkshire' },
  region: { search: 'North', code: 'NE', description: 'North East' },
  geographicalArea: { search: 'West', code: 'SW', description: 'South West' },
  localAuthority: { search: 'Leeds', code: 'LEED', description: 'Leeds' },
  payrollRegion: { search: 'North', code: 'NE', description: 'North East' },
}

const fullPayload = {
  policeCustodySuiteId: 'NEWPCS',
  policeCustodySuiteName: 'New Police Custody Suite',
  description: 'A brand new police custody suite',
  active: true,
  cjitCode: 'C00NW00',
  areaCode: 'SY',
  regionCode: 'NE',
  geographicalAreaCode: 'SW',
  localAuthorityCode: 'LEED',
  payrollRegionCode: 'NE',
  addresses: [],
  emailAddresses: [],
  phoneNumbers: [],
}

const createdSuite = (policeCustodySuiteId: string, policeCustodySuiteName: string): PoliceCustodySuite =>
  policeCustodySuiteData.policeCustodySuite({
    policeCustodySuiteId,
    policeCustodySuiteName,
    active: true,
    addresses: [],
    emailAddresses: [],
    phoneNumbers: [],
  })

const createRequests = () => hmppsAgencyRegisterApi.getCreatedPoliceCustodySuites()

/** Makes the ID free until the police custody suite is created, after which it can be read back */
const stubNewSuite = async (policeCustodySuiteId: string, policeCustodySuiteName: string) => {
  const suite = createdSuite(policeCustodySuiteId, policeCustodySuiteName)
  await hmppsAgencyRegisterApi.stubPoliceCustodySuiteIdAvailable(suite)
  await hmppsAgencyRegisterApi.stubCreatePoliceCustodySuite(suite)
}

const verifyCheckAnswers = (page: Page) =>
  AddAgencyCheckAnswersPage.verifyOnPage(
    page,
    'Check your answers before adding a police custody suite',
    'create-police-custody-suite-button',
  )

const journeyPath = (journeyId: string, step: string) => `/police-custody-suite-register/create/${journeyId}/${step}`

const expectPath = (page: Page, pathname: string) => expect.poll(() => new URL(page.url()).pathname).toBe(pathname)

/** Starts a new journey from the register and returns its ID, which is part of every step's URL */
const startJourney = async (page: Page): Promise<string> => {
  await page.goto('/police-custody-suite-register')
  await (await AgencyListPage.verifyOnPage(page, policeCustodySuiteRegister)).addLink.click()
  await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await expect(page).toHaveURL(/\/police-custody-suite-register\/create\/[0-9a-f-]{36}\/details$/)
  return new URL(page.url()).pathname.split('/')[3]
}

const enterDetails = async (
  page: Page,
  answers: Pick<Answers, 'policeCustodySuiteId' | 'policeCustodySuiteName' | 'description'>,
) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await step.input('policeCustodySuiteId').fill(answers.policeCustodySuiteId)
  await step.input('policeCustodySuiteName').fill(answers.policeCustodySuiteName)
  await step.input('description').fill(answers.description ?? '')
  await step.continueButton.click()
}

const enterCjitCode = async (page: Page, value?: string) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)
  await step.input('cjitCode').fill(value ?? '')
  await step.continueButton.click()
}

/** Chooses a suggestion from the autocomplete, or leaves the field empty when there is no answer */
const selectReference = async (page: Page, field: AddAgencyReferenceField, answer?: ReferenceAnswer) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles[field])
  const reference = step.reference(field)
  await reference.input.clear()
  if (answer) {
    await reference.input.pressSequentially(answer.search)
    await reference.suggestion(answer.description).click()
    await expect(reference.code).toHaveValue(answer.code)
  }
  await step.continueButton.click()
}

const selectReferences = async (page: Page, answers: ReferenceAnswers) => {
  await selectReference(page, 'area', answers.area)
  await selectReference(page, 'region', answers.region)
  await selectReference(page, 'geographicalArea', answers.geographicalArea)
  await selectReference(page, 'localAuthority', answers.localAuthority)
  await selectReference(page, 'payrollRegion', answers.payrollRegion)
}

const completeJourney = async (page: Page, answers: Answers) => {
  await enterDetails(page, answers)
  await enterCjitCode(page, answers.cjitCode)
  await selectReferences(page, answers)
  return verifyCheckAnswers(page)
}

test.describe('Police custody suite register - add police custody suite', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetPoliceCustodySuites([existingSuite]),
      hmppsAgencyRegisterApi.stubGetPoliceCustodySuite(existingSuite),
      hmppsAgencyRegisterApi.stubAgencyIdUsed({
        agencyId: existingSuite.policeCustodySuiteId,
        name: existingSuite.policeCustodySuiteName,
        legacyType: 'POLICE_CUSTODY_SUITE',
      }),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubGetRegions(regions),
      hmppsAgencyRegisterApi.stubGetLocalAuthorities(localAuthorities),
      hmppsAgencyRegisterApi.stubGetPayrollRegions(payrollRegions),
    ])
    await stubNewSuite('NEWPCS', 'New Police Custody Suite')
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will add a police custody suite with every field and show the created suite', async ({ page }) => {
    await page.goto('/police-custody-suite-register')
    const list = await AgencyListPage.verifyOnPage(page, policeCustodySuiteRegister)
    await expect(list.addLink).toHaveAttribute('href', '/police-custody-suite-register/create/start')
    const journeyId = await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await expectPath(page, journeyPath(journeyId, 'check-answers'))

    await expect(checkAnswers.value('policeCustodySuiteId')).toContainText('NEWPCS')
    await expect(checkAnswers.value('policeCustodySuiteName')).toContainText('New Police Custody Suite')
    await expect(checkAnswers.value('description')).toContainText('A brand new police custody suite')
    await expect(checkAnswers.value('cjitCode')).toContainText('C00NW00')
    await expect(checkAnswers.value('area')).toContainText('South Yorkshire')
    await expect(checkAnswers.value('region')).toContainText('North East')
    await expect(checkAnswers.value('geographicalArea')).toContainText('South West')
    await expect(checkAnswers.value('localAuthority')).toContainText('Leeds')
    await expect(checkAnswers.value('payrollRegion')).toContainText('North East')
    expect(await createRequests()).toEqual([])

    await expect(checkAnswers.createButton).toContainText('Confirm and add police custody suite')
    await checkAnswers.createButton.click()

    const details = await AgencyDetailsPage.verifyOnPage(page, 'New Police Custody Suite')
    await expect(page).toHaveURL(/\/police-custody-suite-register\/details\?id=NEWPCS&action=CREATED/)
    await expect(details.createdConfirmation).toContainText('Police custody suite has been added successfully')
    await expect(details.link('add-address-link')).toBeVisible()
    await expect(details.link('add-phone-number-link')).toBeVisible()
    expect(await createRequests()).toEqual([fullPayload])
  })

  test('will omit optional answers from the create request', async ({ page }) => {
    await stubNewSuite('NEWL', 'New Local Suite')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, {
      policeCustodySuiteId: 'NEWL',
      policeCustodySuiteName: 'New Local Suite',
    })
    await expect(checkAnswers.value('cjitCode')).toContainText('Not provided')
    await checkAnswers.createButton.click()

    await AgencyDetailsPage.verifyOnPage(page, 'New Local Suite')
    expect(await createRequests()).toEqual([
      {
        policeCustodySuiteId: 'NEWL',
        policeCustodySuiteName: 'New Local Suite',
        active: true,
        addresses: [],
        emailAddresses: [],
        phoneNumbers: [],
      },
    ])
  })

  test('will prefill answers from change links and return directly to check answers', async ({ page }) => {
    await stubNewSuite('NEWM', 'Changed Suite Name')
    const journeyId = await startJourney(page)
    await completeJourney(page, fullAnswers)
    const backOnCheckAnswers = async () => {
      await expectPath(page, journeyPath(journeyId, 'check-answers'))
      return verifyCheckAnswers(page)
    }

    await (await verifyCheckAnswers(page)).changeLink('policeCustodySuiteId').click()
    await expect((await AddAgencyStepPage.verifyOnPage(page, detailsTitle)).input('policeCustodySuiteId')).toHaveValue(
      'NEWPCS',
    )
    await enterDetails(page, {
      policeCustodySuiteId: 'NEWM',
      policeCustodySuiteName: 'Changed Suite Name',
      description: 'Changed description',
    })
    await expect((await backOnCheckAnswers()).value('policeCustodySuiteName')).toContainText('Changed Suite Name')

    await (await verifyCheckAnswers(page)).changeLink('area').click()
    const area = (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.area)).reference('area')
    await expect(area.input).toHaveValue('South Yorkshire')
    await expect(area.code).toHaveValue('SY')
    await selectReference(page, 'area', { search: 'West', code: 'SW', description: 'South West' })
    await expect((await backOnCheckAnswers()).value('area')).toContainText('South West')

    await (await verifyCheckAnswers(page)).createButton.click()
    await AgencyDetailsPage.verifyOnPage(page, 'Changed Suite Name')
    expect(await createRequests()).toEqual([
      {
        ...fullPayload,
        policeCustodySuiteId: 'NEWM',
        policeCustodySuiteName: 'Changed Suite Name',
        description: 'Changed description',
        areaCode: 'SW',
      },
    ])
  })

  test('will preserve answers when navigating back and can be cancelled', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)
    await (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)).backLink.click()

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await expect(details.input('policeCustodySuiteId')).toHaveValue('NEWPCS')
    await expect(details.input('policeCustodySuiteName')).toHaveValue('New Police Custody Suite')

    await details.cancelLink.click()
    await AgencyListPage.verifyOnPage(page, policeCustodySuiteRegister)
    expect(await createRequests()).toEqual([])
  })

  test('will validate police custody suite details and retain entered values', async ({ page }) => {
    await startJourney(page)
    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await details.continueButton.click()

    await expect(details.errorSummary).toBeVisible()
    await expect(details.error('policeCustodySuiteId')).toBeVisible()
    await expect(details.error('policeCustodySuiteName')).toBeVisible()
    await expect(details.error('description')).toHaveCount(0)

    await details.input('policeCustodySuiteId').fill('A')
    await details.input('policeCustodySuiteName').fill('N'.repeat(41))
    await details.input('description').fill('D'.repeat(3001))
    await details.continueButton.click()

    // the description error is only on the page shown after this submission
    await expect(details.error('description')).toBeVisible()
    await expect(details.error('policeCustodySuiteId')).toBeVisible()
    await expect(details.error('policeCustodySuiteName')).toBeVisible()
    await expect(details.input('policeCustodySuiteId')).toHaveValue('A')

    await enterDetails(page, { policeCustodySuiteId: 'NEWPCS', policeCustodySuiteName: 'N'.repeat(40) })
    await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)
  })

  test('will reject an ID already in use and show the agency name', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, {
      policeCustodySuiteId: existingSuite.policeCustodySuiteId,
      policeCustodySuiteName: 'Duplicate Suite',
    })

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    const message = `This police custody suite ID is already used by ${existingSuite.policeCustodySuiteName}`
    await expect(details.error('policeCustodySuiteId')).toContainText(message)
    await expect(details.errorSummary).toContainText(message)
    await expect(details.input('policeCustodySuiteName')).toHaveValue('Duplicate Suite')
    expect(await createRequests()).toEqual([])
  })

  test('will validate CJIT code and reference data selections', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)

    const cjit = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)
    await cjit.input('cjitCode').fill('12345678')
    await cjit.continueButton.click()
    await expect(cjit.error('cjitCode')).toContainText('CJIT code must be 7 characters or fewer')
    await enterCjitCode(page, '1234567')

    const area = await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.area)
    await area.reference('area').input.pressSequentially('Not a real area')
    await area.continueButton.click()
    await expect(area.reference('area').error).toContainText('Select a valid area from the suggestions')
  })

  test('will redirect to the first incomplete step when skipping ahead', async ({ page }) => {
    const journeyId = await startJourney(page)
    await page.goto(journeyPath(journeyId, 'check-answers'))
    await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await expectPath(page, journeyPath(journeyId, 'details'))
  })

  test('will show an API error on check answers and keep the answers', async ({ page }) => {
    await hmppsAgencyRegisterApi.stubCreatePoliceCustodySuiteError('Police custody suite could not be created')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await checkAnswers.createButton.click()

    await expect(checkAnswers.errorSummary).toContainText('Police custody suite could not be created')
    await verifyCheckAnswers(page)
    await expect(checkAnswers.value('policeCustodySuiteName')).toContainText('New Police Custody Suite')
  })
})
