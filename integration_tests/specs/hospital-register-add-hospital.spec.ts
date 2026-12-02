import { expect, test, type Page } from '@playwright/test'
import hmppsAgencyRegisterApi from '../mockApis/hmppsAgencyRegisterApi'
import { areas, localAuthorities, payrollRegions, regions } from '../mockApis/referenceData'
import { resetStubs, signIn } from '../testUtils'
import AgencyListPage, { hospitalRegister } from '../pages/components/agencyListPage'
import AgencyDetailsPage from '../pages/components/agencyDetailsPage'
import AddAgencyStepPage, {
  type AddAgencyReferenceField,
  sharedStepTitles,
} from '../pages/components/create/addAgencyStepPage'
import AddAgencyCheckAnswersPage from '../pages/components/create/addAgencyCheckAnswersPage'
import hospitalData from '../../server/routes/testutils/mockHospitalData'
import { Hospital } from '../../server/@types/prisonRegister'

const existingHospital = hospitalData.hospital({ hospitalId: 'SHEFH', hospitalName: 'Sheffield Hospital' })

const detailsTitle = 'Enter hospital details'
const highSecurityTitle = 'Select high security'

type ReferenceAnswer = { search: string; code: string; description: string }
type ReferenceAnswers = Partial<Record<AddAgencyReferenceField, ReferenceAnswer>>
type Answers = {
  hospitalId: string
  hospitalName: string
  description?: string
  highSecurity: 'true' | 'false'
  cjitCode?: string
} & ReferenceAnswers

const fullAnswers: Answers = {
  hospitalId: 'NEWH',
  hospitalName: 'New Hospital',
  description: 'A brand new hospital',
  highSecurity: 'true',
  cjitCode: 'C00NW00',
  area: { search: 'South', code: 'SY', description: 'South Yorkshire' },
  region: { search: 'North', code: 'NE', description: 'North East' },
  geographicalArea: { search: 'West', code: 'SW', description: 'South West' },
  localAuthority: { search: 'Leeds', code: 'LEED', description: 'Leeds' },
  payrollRegion: { search: 'North', code: 'NE', description: 'North East' },
}

const fullPayload = {
  hospitalId: 'NEWH',
  hospitalName: 'New Hospital',
  description: 'A brand new hospital',
  active: true,
  highSecurity: true,
  cjitCode: 'C00NW00',
  areaCode: 'SY',
  regionCode: 'NE',
  geographicalAreaCode: 'SW',
  localAuthorityCode: 'LEED',
  payrollRegionCode: 'NE',
  addresses: [],
  phoneNumbers: [],
}

const createdHospital = (hospitalId: string, hospitalName: string): Hospital =>
  hospitalData.hospital({ hospitalId, hospitalName, active: true, addresses: [], phoneNumbers: [] })

const createRequests = () => hmppsAgencyRegisterApi.getCreatedHospitals()

/** Makes the ID free until the hospital is created, after which it can be read back */
const stubNewHospital = async (hospitalId: string, hospitalName: string) => {
  const hospital = createdHospital(hospitalId, hospitalName)
  await hmppsAgencyRegisterApi.stubHospitalIdAvailable(hospital)
  await hmppsAgencyRegisterApi.stubCreateHospital(hospital)
}

const verifyCheckAnswers = (page: Page) =>
  AddAgencyCheckAnswersPage.verifyOnPage(page, 'Check your answers before adding a hospital', 'create-hospital-button')

const journeyPath = (journeyId: string, step: string) => `/hospital-register/create/${journeyId}/${step}`

const expectPath = (page: Page, pathname: string) => expect.poll(() => new URL(page.url()).pathname).toBe(pathname)

/** Starts a new journey from the register and returns its ID, which is part of every step's URL */
const startJourney = async (page: Page): Promise<string> => {
  await page.goto('/hospital-register')
  await (await AgencyListPage.verifyOnPage(page, hospitalRegister)).addLink.click()
  await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await expect(page).toHaveURL(/\/hospital-register\/create\/[0-9a-f-]{36}\/details$/)
  return new URL(page.url()).pathname.split('/')[3]
}

const enterDetails = async (page: Page, answers: Pick<Answers, 'hospitalId' | 'hospitalName' | 'description'>) => {
  const step = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
  await step.input('hospitalId').fill(answers.hospitalId)
  await step.input('hospitalName').fill(answers.hospitalName)
  await step.input('description').fill(answers.description ?? '')
  await step.continueButton.click()
}

const selectHighSecurity = async (page: Page, value: 'true' | 'false') => {
  const step = await AddAgencyStepPage.verifyOnPage(page, highSecurityTitle)
  await step.option('highSecurity', value).check()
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
  await selectHighSecurity(page, answers.highSecurity)
  await enterCjitCode(page, answers.cjitCode)
  await selectReferences(page, answers)
  return verifyCheckAnswers(page)
}

test.describe('Hospital register - add hospital', () => {
  test.beforeEach(async ({ page }) => {
    await Promise.all([
      hmppsAgencyRegisterApi.stubGetHospitals([existingHospital]),
      hmppsAgencyRegisterApi.stubGetHospital(existingHospital),
      hmppsAgencyRegisterApi.stubAgencyIdUsed({
        agencyId: existingHospital.hospitalId,
        name: existingHospital.hospitalName,
        legacyType: 'HOSPITAL',
      }),
      hmppsAgencyRegisterApi.stubGetAreas(areas),
      hmppsAgencyRegisterApi.stubGetRegions(regions),
      hmppsAgencyRegisterApi.stubGetLocalAuthorities(localAuthorities),
      hmppsAgencyRegisterApi.stubGetPayrollRegions(payrollRegions),
    ])
    await stubNewHospital('NEWH', 'New Hospital')
    await signIn(page)
  })

  test.afterEach(async () => {
    await resetStubs()
  })

  test('will add a hospital with every field and show the created hospital', async ({ page }) => {
    await page.goto('/hospital-register')
    const list = await AgencyListPage.verifyOnPage(page, hospitalRegister)
    await expect(list.addLink).toHaveAttribute('href', '/hospital-register/create/start')
    const journeyId = await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await expectPath(page, journeyPath(journeyId, 'check-answers'))

    await expect(checkAnswers.value('hospitalId')).toContainText('NEWH')
    await expect(checkAnswers.value('hospitalName')).toContainText('New Hospital')
    await expect(checkAnswers.value('description')).toContainText('A brand new hospital')
    await expect(checkAnswers.value('highSecurity')).toContainText('Yes')
    await expect(checkAnswers.value('cjitCode')).toContainText('C00NW00')
    await expect(checkAnswers.value('area')).toContainText('South Yorkshire')
    await expect(checkAnswers.value('region')).toContainText('North East')
    await expect(checkAnswers.value('geographicalArea')).toContainText('South West')
    await expect(checkAnswers.value('localAuthority')).toContainText('Leeds')
    await expect(checkAnswers.value('payrollRegion')).toContainText('North East')
    expect(await createRequests()).toEqual([])

    await expect(checkAnswers.createButton).toContainText('Confirm and add hospital')
    await checkAnswers.createButton.click()

    const details = await AgencyDetailsPage.verifyOnPage(page, 'New Hospital')
    await expect(page).toHaveURL(/\/hospital-register\/details\?id=NEWH&action=CREATED/)
    await expect(details.createdConfirmation).toContainText('Hospital has been added successfully')
    await expect(details.link('add-address-link')).toBeVisible()
    await expect(details.link('add-phone-number-link')).toBeVisible()
    expect(await createRequests()).toEqual([fullPayload])
  })

  test('will omit optional answers from the create request', async ({ page }) => {
    await stubNewHospital('NEWL', 'New Local Hospital')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, {
      hospitalId: 'NEWL',
      hospitalName: 'New Local Hospital',
      highSecurity: 'false',
    })
    await expect(checkAnswers.value('cjitCode')).toContainText('Not provided')
    await checkAnswers.createButton.click()

    await AgencyDetailsPage.verifyOnPage(page, 'New Local Hospital')
    expect(await createRequests()).toEqual([
      {
        hospitalId: 'NEWL',
        hospitalName: 'New Local Hospital',
        active: true,
        highSecurity: false,
        addresses: [],
        phoneNumbers: [],
      },
    ])
  })

  test('will prefill answers from change links and return directly to check answers', async ({ page }) => {
    await stubNewHospital('NEWM', 'Changed Hospital Name')
    const journeyId = await startJourney(page)
    await completeJourney(page, fullAnswers)
    const backOnCheckAnswers = async () => {
      await expectPath(page, journeyPath(journeyId, 'check-answers'))
      return verifyCheckAnswers(page)
    }

    await (await verifyCheckAnswers(page)).changeLink('hospitalId').click()
    await expect((await AddAgencyStepPage.verifyOnPage(page, detailsTitle)).input('hospitalId')).toHaveValue('NEWH')
    await enterDetails(page, {
      hospitalId: 'NEWM',
      hospitalName: 'Changed Hospital Name',
      description: 'Changed description',
    })
    await expect((await backOnCheckAnswers()).value('hospitalName')).toContainText('Changed Hospital Name')

    await (await verifyCheckAnswers(page)).changeLink('highSecurity').click()
    await expect(
      (await AddAgencyStepPage.verifyOnPage(page, highSecurityTitle)).option('highSecurity', 'true'),
    ).toBeChecked()
    await selectHighSecurity(page, 'false')
    await expect((await backOnCheckAnswers()).value('highSecurity')).toContainText('No')

    await (await verifyCheckAnswers(page)).changeLink('area').click()
    const area = (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.area)).reference('area')
    await expect(area.input).toHaveValue('South Yorkshire')
    await expect(area.code).toHaveValue('SY')
    await selectReference(page, 'area', { search: 'West', code: 'SW', description: 'South West' })
    await expect((await backOnCheckAnswers()).value('area')).toContainText('South West')

    await (await verifyCheckAnswers(page)).createButton.click()
    await AgencyDetailsPage.verifyOnPage(page, 'Changed Hospital Name')
    expect(await createRequests()).toEqual([
      {
        ...fullPayload,
        hospitalId: 'NEWM',
        hospitalName: 'Changed Hospital Name',
        description: 'Changed description',
        highSecurity: false,
        areaCode: 'SW',
      },
    ])
  })

  test('will preserve answers when navigating back and can be cancelled', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)
    await selectHighSecurity(page, 'true')
    await (await AddAgencyStepPage.verifyOnPage(page, sharedStepTitles.cjitCode)).backLink.click()

    const highSecurity = await AddAgencyStepPage.verifyOnPage(page, highSecurityTitle)
    await expect(highSecurity.option('highSecurity', 'true')).toBeChecked()
    await highSecurity.backLink.click()
    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await expect(details.input('hospitalId')).toHaveValue('NEWH')
    await expect(details.input('hospitalName')).toHaveValue('New Hospital')

    await details.cancelLink.click()
    await AgencyListPage.verifyOnPage(page, hospitalRegister)
    expect(await createRequests()).toEqual([])
  })

  test('will validate hospital details and retain entered values', async ({ page }) => {
    await startJourney(page)
    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    await details.continueButton.click()

    await expect(details.errorSummary).toBeVisible()
    await expect(details.error('hospitalId')).toBeVisible()
    await expect(details.error('hospitalName')).toBeVisible()
    await expect(details.error('description')).toHaveCount(0)

    await details.input('hospitalId').fill('A')
    await details.input('hospitalName').fill('N'.repeat(41))
    await details.input('description').fill('D'.repeat(3001))
    await details.continueButton.click()

    // the description error is only on the page shown after this submission
    await expect(details.error('description')).toBeVisible()
    await expect(details.error('hospitalId')).toBeVisible()
    await expect(details.error('hospitalName')).toBeVisible()
    await expect(details.input('hospitalId')).toHaveValue('A')

    await enterDetails(page, { hospitalId: 'NEWH', hospitalName: 'N'.repeat(40) })
    await AddAgencyStepPage.verifyOnPage(page, highSecurityTitle)
  })

  test('will reject an ID already in use and show the agency name', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, { hospitalId: existingHospital.hospitalId, hospitalName: 'Duplicate Hospital' })

    const details = await AddAgencyStepPage.verifyOnPage(page, detailsTitle)
    const message = `This hospital ID is already used by ${existingHospital.hospitalName}`
    await expect(details.error('hospitalId')).toContainText(message)
    await expect(details.errorSummary).toContainText(message)
    await expect(details.input('hospitalName')).toHaveValue('Duplicate Hospital')
    expect(await createRequests()).toEqual([])
  })

  test('will validate high security, CJIT code and reference data selections', async ({ page }) => {
    await startJourney(page)
    await enterDetails(page, fullAnswers)

    const highSecurity = await AddAgencyStepPage.verifyOnPage(page, highSecurityTitle)
    await highSecurity.continueButton.click()
    await expect(highSecurity.error('highSecurity')).toContainText('Select whether the hospital is high security')
    await selectHighSecurity(page, 'true')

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
    await hmppsAgencyRegisterApi.stubCreateHospitalError('Hospital could not be created')
    await startJourney(page)
    const checkAnswers = await completeJourney(page, fullAnswers)
    await checkAnswers.createButton.click()

    await expect(checkAnswers.errorSummary).toContainText('Hospital could not be created')
    await verifyCheckAnswers(page)
    await expect(checkAnswers.value('hospitalName')).toContainText('New Hospital')
  })
})
