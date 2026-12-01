import type { Request, Response } from 'express'
import { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import HMPPSAgencyRegisterApi from '../../services/hmppsAgencyRegisterApi'
import PrisonRegisterController from './prisonRegisterController'
import data from '../testutils/mockPrisonData'

jest.mock('../../services/hmppsAgencyRegisterApi')

describe('Prison Register controller', () => {
  let hmppsAgencyRegisterApiService: jest.Mocked<HMPPSAgencyRegisterApi>
  let controller: PrisonRegisterController
  let req = {
    query: {},
    session: {},
    flash: jest.fn(),
  } as unknown as Request
  let res = {
    locals: {},
    render: jest.fn(),
    redirect: jest.fn(),
  } as unknown as Response

  beforeEach(() => {
    hmppsAgencyRegisterApiService = new HMPPSAgencyRegisterApi(
      {} as AuthenticationClient,
    ) as jest.Mocked<HMPPSAgencyRegisterApi>
    controller = new PrisonRegisterController(hmppsAgencyRegisterApiService)
    req = {
      query: {},
      session: {},
      flash: jest.fn(),
    } as unknown as Request
    res = {
      locals: {},
      render: jest.fn(),
      redirect: jest.fn(),
    } as unknown as Response
  })

  afterEach(jest.resetAllMocks)

  describe('showAllPrisons', () => {
    beforeEach(() => {
      hmppsAgencyRegisterApiService.getPrisonsWithFilter.mockResolvedValue([data.prison({})])
    })

    it('will render all prisons page with prisons', async () => {
      res.locals.user = {
        username: 'tom',
      }
      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({ username: 'tom' }, {})
      expect(res.render).toHaveBeenCalledWith(
        'pages/prison-register/allPrisons',
        expect.objectContaining({
          prisons: [expect.objectContaining({ id: 'ALI' })],
        }),
      )
    })

    it('it will call prison register service with no filter params', async () => {
      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, {})
    })

    it('it will call prison register service with active filter param', async () => {
      req.query.active = 'true'

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, { active: true })
    })

    it('it will call prison register service with textSearch filter param', async () => {
      req.query.textSearch = 'ALI'

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, { textSearch: 'ALI' })
    })

    it('it will call prison register service with female filter param', async () => {
      req.query.genders = ['FEMALE']

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, { genders: ['FEMALE'] })
    })

    it('it will not populate gender filter if both are provided', async () => {
      req.query.genders = ['MALE', 'FEMALE']

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, {})
    })

    it('it will call prison register service with type filter param', async () => {
      req.query.prisonTypeCodes = ['HMP']

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, { prisonTypeCodes: ['HMP'] })
    })

    it('it will call prison register service with lthse filter param', async () => {
      req.query.lthse = 'true'

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith({}, { lthse: true })
    })

    it('it will call prison register service with all filter params', async () => {
      req.query.active = 'true'
      req.query.textSearch = 'ALI'
      req.query.genders = ['MALE']
      req.query.prisonTypeCodes = ['HMP']
      req.query.lthse = 'true'

      await controller.showAllPrisons(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonsWithFilter).toHaveBeenCalledWith(
        {},
        { active: true, textSearch: 'ALI', genders: ['MALE'], prisonTypeCodes: ['HMP'], lthse: true },
      )
    })
    it('will set the list page link in the session', async () => {
      const reqWithQueryParms = {
        query: { active: 'true', textSearch: 'ALI', genders: ['MALE'], prisonTypeCodes: ['HMP'], lthse: 'true' },
        session: {},
        flash: jest.fn(),
      } as unknown as Request
      await controller.showAllPrisons(reqWithQueryParms, res)
      expect(reqWithQueryParms.session.prisonListPageLink).toEqual('/prison-register')
    })
  })

  describe('viewPrison', () => {
    beforeEach(() => {
      hmppsAgencyRegisterApiService.getPrisonDetails.mockResolvedValue(
        data.prisonDetails({ addresses: [data.prisonAddress({})] }),
      )
    })

    it('will request prison for id', async () => {
      req.query.id = 'ALI'
      res.locals.user = {
        username: 'tom',
      }

      await controller.viewPrison(req, res)

      expect(hmppsAgencyRegisterApiService.getPrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'ALI')
    })

    it('will render prison details page', async () => {
      await controller.viewPrison(req, res)

      expect(res.render).toHaveBeenCalledWith('pages/prison-register/prisonDetails', {
        action: 'NONE',
        prisonDetails: expect.objectContaining({ id: 'ALI' }),
        isWelshPrison: false,
      })
    })

    it('will render prison details page with English address only', async () => {
      await controller.viewPrison(req, res)

      expect(res.render).toHaveBeenCalledWith('pages/prison-register/prisonDetails', {
        prisonDetails: expect.objectContaining({
          id: 'ALI',
          name: 'Albany (HMP)',
          active: true,
          female: true,
          male: true,
          addresses: [
            {
              id: 21,
              line1: 'Bawtry Road',
              line2: 'Hatfield Woodhouse',
              town: 'Doncaster',
              country: 'England',
              county: 'South Yorkshire',
              postcode: 'DN7 6BW',
              addresscountryinwelsh: undefined,
              hasWelshAddress: false,
              line1inwelsh: undefined,
              line2inwelsh: undefined,
              addresstowninwelsh: undefined,
            },
          ],
        }),
        isWelshPrison: false,
        action: 'NONE',
      })
    })

    it('will render prison details page with both English and Welsh address', async () => {
      hmppsAgencyRegisterApiService.getPrisonDetails.mockResolvedValue(
        data.prisonDetails({ addresses: [data.combinedEnglishAddWelshAddress({})] }),
      )

      await controller.viewPrison(req, res)

      expect(res.render).toHaveBeenCalledWith('pages/prison-register/prisonDetails', {
        prisonDetails: expect.objectContaining({
          active: true,
          addresses: [
            {
              country: 'Wales',
              addresscountryinwelsh: undefined,
              county: 'Glamorgan',
              hasWelshAddress: true,
              id: 21,
              line1: '2 Knox Road',
              line1inwelsh: 'Heol Knox',
              line2: null,
              line2inwelsh: 'Hollybush',
              postcode: 'CC24 0UG',
              town: 'Cardiff',
              addresstowninwelsh: 'Caerdydd',
              addresscountyinwelsh: 'Glamorgan',
            },
          ],
        }),
        isWelshPrison: true,
        action: 'NONE',
      })
    })
  })

  describe('togglePrisonActive', () => {
    beforeEach(() => {
      hmppsAgencyRegisterApiService = new HMPPSAgencyRegisterApi(
        {} as AuthenticationClient,
      ) as jest.Mocked<HMPPSAgencyRegisterApi>
      controller = new PrisonRegisterController(hmppsAgencyRegisterApiService)
      req.body = {
        id: 'MDI',
        active: 'true',
      }
      res.locals.user = {
        username: 'tom',
      }
    })
    it('will update prison by id', async () => {
      await controller.togglePrisonActive(req, res)

      expect(hmppsAgencyRegisterApiService.updateActivePrisonMarker).toHaveBeenCalledWith(
        { username: 'tom' },
        'MDI',
        true,
      )
    })
    it('will redirect back to prison details view with action', async () => {
      await controller.togglePrisonActive(req, res)

      expect(res.redirect).toHaveBeenCalledWith('/prison-register/details?id=MDI&action=ACTIVATE-PRISON')
    })
    it('can deactivate prison', async () => {
      req.body = {
        id: 'MDI',
        active: 'false',
      }

      await controller.togglePrisonActive(req, res)

      expect(res.redirect).toHaveBeenCalledWith('/prison-register/details?id=MDI&action=DEACTIVATE-PRISON')
    })
  })

  describe('Add new prison flow', () => {
    beforeEach(() => {
      hmppsAgencyRegisterApiService = new HMPPSAgencyRegisterApi(
        {} as AuthenticationClient,
      ) as jest.Mocked<HMPPSAgencyRegisterApi>
      controller = new PrisonRegisterController(hmppsAgencyRegisterApiService)
    })
    describe('addNewPrisonStart', () => {
      it('will clear any existing form', async () => {
        req.session.addNewPrisonForm = {
          id: 'MDI',
        }

        controller.addNewPrisonStart(req, res)

        expect(req.session.addNewPrisonForm).toEqual({})
      })
    })
    describe('addNewPrisonDetails', () => {
      beforeEach(() => {
        hmppsAgencyRegisterApiService.getPrisonOperators.mockResolvedValue([
          { id: 1, name: 'PSP' },
          { id: 2, name: 'Serco' },
        ])
      })

      it('will render prison details page with prison types', async () => {
        req.session.prisonListPageLink = '/prison-register'
        controller.addNewPrisonStart(req, res)
        await controller.addNewPrisonDetails(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addNewPrisonDetails', {
          form: {},
          genderValues: [
            { text: 'Male', value: 'male' },
            { text: 'Female', value: 'female' },
          ],
          prisonTypesValues: [
            { text: "His Majesty's Prison (HMP)", value: 'HMP' },
            { text: "His Majesty's Youth Offender Institution (YOI)", value: 'YOI' },
            { text: 'Immigration Removal Centre (IRC)', value: 'IRC' },
            { text: 'Secure Training Centre (STC)', value: 'STC' },
            { text: 'Youth Custody Service (YCS)', value: 'YCS' },
          ],
          backLink: '/prison-register',
          errors: [],
          operators: [
            { text: 'PSP', value: '1' },
            { text: 'Serco', value: '2' },
          ],
        })
      })
      it('will pass through form to page', async () => {
        req.session.addNewPrisonForm = {
          id: 'MDI',
          type: 'HMP',
        }
        req.session.prisonListPageLink = '/prison-register'
        await controller.addNewPrisonDetails(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addNewPrisonDetails', {
          form: {
            id: 'MDI',
            type: 'HMP',
          },
          genderValues: [
            { text: 'Male', value: 'male' },
            { text: 'Female', value: 'female' },
          ],
          prisonTypesValues: [
            { text: "His Majesty's Prison (HMP)", value: 'HMP' },
            { text: "His Majesty's Youth Offender Institution (YOI)", value: 'YOI' },
            { text: 'Immigration Removal Centre (IRC)', value: 'IRC' },
            { text: 'Secure Training Centre (STC)', value: 'STC' },
            { text: 'Youth Custody Service (YCS)', value: 'YCS' },
          ],
          backLink: '/prison-register',
          errors: [],
          operators: [
            { text: 'PSP', value: '1' },
            { text: 'Serco', value: '2' },
          ],
        })
      })
    })
    describe('addNewPrisonSummary', () => {
      it('will render summary with selected prison type description', async () => {
        req.session.addNewPrisonForm = {
          name: 'Moorland Prison',
          prisonNameInWelsh: undefined,
          prisonTypes: ['HMP'],
          gender: ['male', 'female'],
        }
        req.session.prisonListPageLink = '/prison-register'

        await controller.addNewPrisonSummary(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addNewPrisonSummary', {
          form: {
            name: 'Moorland Prison',
            prisonTypes: ['HMP'],
            gender: ['male', 'female'],
            completed: true,
          },
          gender: ['male', 'female'],
          typeDescription: "His Majesty's Prison (HMP)",
          backLink: '/prison-register',
        })
      })

      it('will render summary will include Welsh prison name if provided', async () => {
        req.session.addNewPrisonForm = {
          name: 'HMP Cadiff',
          prisonNameInWelsh: 'Carchar Caerdydd',
          prisonTypes: ['HMP'],
          gender: ['male', 'female'],
        }
        req.session.prisonListPageLink = '/prison-register'

        await controller.addNewPrisonSummary(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addNewPrisonSummary', {
          form: {
            name: 'HMP Cadiff',
            prisonNameInWelsh: 'Carchar Caerdydd',
            prisonTypes: ['HMP'],
            gender: ['male', 'female'],
            completed: true,
          },
          gender: ['male', 'female'],
          typeDescription: "His Majesty's Prison (HMP)",
          backLink: '/prison-register',
        })
      })

      it('will render summary with selected prison type description and welsh prison name', async () => {
        req.session.addNewPrisonForm = {
          name: 'Cardif',
          prisonNameInWelsh: 'Carchar Caerdydd',
          prisonTypes: ['HMP'],
          gender: ['male', 'female'],
        }
        req.session.prisonListPageLink = '/prison-register'

        await controller.addNewPrisonSummary(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addNewPrisonSummary', {
          form: {
            name: 'Cardif',
            prisonNameInWelsh: 'Carchar Caerdydd',
            prisonTypes: ['HMP'],
            gender: ['male', 'female'],
            completed: true,
          },
          gender: ['male', 'female'],
          typeDescription: "His Majesty's Prison (HMP)",
          backLink: '/prison-register',
        })
      })
    })
  })

  describe('Amend prison flow', () => {
    beforeEach(() => {
      hmppsAgencyRegisterApiService = new HMPPSAgencyRegisterApi(
        {} as AuthenticationClient,
      ) as jest.Mocked<HMPPSAgencyRegisterApi>
      controller = new PrisonRegisterController(hmppsAgencyRegisterApiService)
      hmppsAgencyRegisterApiService.getPrison.mockResolvedValue(
        data.prison({
          prisonId: 'MDI',
          prisonName: 'HMP Moorland',
          prisonNameInWelsh: '',
          active: true,
          male: true,
          female: false,
        }),
      )
      hmppsAgencyRegisterApiService.getPrisonAddress.mockResolvedValue(data.prisonAddress({}))

      hmppsAgencyRegisterApiService.updatePrisonAddress.mockResolvedValue(undefined)
    })

    const operators = [
      { id: 1, name: 'PSP' },
      { id: 2, name: 'G4S' },
    ]

    describe('updatePrisonDetail', () => {
      beforeEach(() => {
        req.query.id = 'MDI'
        res.locals.user = { username: 'tom' }
        hmppsAgencyRegisterApiService.getPrisonOperators.mockResolvedValue(operators)
      })
      it('will request the prison and render the name page prefilled', async () => {
        await controller.updatePrisonDetail(req, res, 'name')

        expect(hmppsAgencyRegisterApiService.getPrison).toHaveBeenCalledWith({ username: 'tom' }, 'MDI')
        expect(res.render).toHaveBeenCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({
            name: 'HMP Moorland',
            field: 'name',
            form: { name: 'HMP Moorland' },
            navigation: { cancelButton: '/prison-register/details?id=MDI' },
            errors: [],
          }),
        )
      })
      it('will prefill gender and prison types from the prison', async () => {
        await controller.updatePrisonDetail(req, res, 'gender')
        expect(res.render).toHaveBeenLastCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({ form: { gender: ['male'] } }),
        )

        await controller.updatePrisonDetail(req, res, 'prisonTypes')
        expect(res.render).toHaveBeenLastCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({ form: { prisonTypes: ['HMP'] } }),
        )
      })
      it('will prefill contracted and default the operator to PSP when none is set', async () => {
        await controller.updatePrisonDetail(req, res, 'contracted')
        expect(res.render).toHaveBeenLastCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({
            form: { contracted: 'no', operator: '1' },
            operators: [
              { text: 'PSP', value: '1' },
              { text: 'G4S', value: '2' },
            ],
          }),
        )
      })
      it('will prefill the current operator', async () => {
        hmppsAgencyRegisterApiService.getPrison.mockResolvedValueOnce(
          data.prison({ prisonId: 'MDI', contracted: true, currentOperator: operators[1] }),
        )
        await controller.updatePrisonDetail(req, res, 'contracted')
        expect(res.render).toHaveBeenLastCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({ form: { contracted: 'yes', operator: '2' } }),
        )
      })
      it('will prefill an empty description', async () => {
        await controller.updatePrisonDetail(req, res, 'description')
        expect(res.render).toHaveBeenLastCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({ form: { description: '' } }),
        )
      })
      it('will prefill an empty Welsh name', async () => {
        await controller.updatePrisonDetail(req, res, 'prisonNameInWelsh')
        expect(res.render).toHaveBeenLastCalledWith(
          'pages/prison-register/updatePrisonDetail',
          expect.objectContaining({ form: { prisonNameInWelsh: '' } }),
        )
      })
    })

    describe('submitUpdatePrisonDetail', () => {
      beforeEach(() => {
        req.query.id = 'MDI'
        res.locals.user = { username: 'tom' }
        hmppsAgencyRegisterApiService.updatePrisonDetails.mockResolvedValue({ success: true })
        hmppsAgencyRegisterApiService.getPrisonOperators.mockResolvedValue(operators)
      })
      const expectedUpdate = {
        prisonName: 'HMP Moorland',
        prisonNameInWelsh: '',
        active: true,
        male: true,
        female: false,
        contracted: false,
        lthse: false,
        prisonTypes: ['HMP'],
        categories: undefined as undefined,
        operator: { id: 1, name: 'PSP' },
      }
      it('will get the prison before putting the single changed field', async () => {
        req.body = { name: 'HMP Moorland New' }
        await controller.submitUpdatePrisonDetail(req, res, 'name')

        expect(hmppsAgencyRegisterApiService.getPrison).toHaveBeenCalledWith({ username: 'tom' }, 'MDI')
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          prisonName: 'HMP Moorland New',
        })
        expect(res.redirect).toHaveBeenCalledWith('/prison-register/details?id=MDI&action=UPDATED')
      })
      it('will get the prison then put the description', async () => {
        req.body = { description: 'A category B prison' }
        await controller.submitUpdatePrisonDetail(req, res, 'description')

        expect(hmppsAgencyRegisterApiService.getPrison).toHaveBeenCalledWith({ username: 'tom' }, 'MDI')
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          prisonDescription: 'A category B prison',
        })
      })
      it('will send null when the description is cleared', async () => {
        req.body = { description: '' }
        await controller.submitUpdatePrisonDetail(req, res, 'description')

        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          prisonDescription: null,
        })
      })
      it('will reject a description over 256 characters', async () => {
        req.body = { description: 'a'.repeat(257) }
        await controller.submitUpdatePrisonDetail(req, res, 'description')

        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).not.toHaveBeenCalled()
        expect(req.flash).toHaveBeenCalledWith('errors', [
          { href: '#description', text: 'Description must be 256 characters or fewer' },
        ])
        expect(res.redirect).toHaveBeenCalledWith('/prison-register/description/update?id=MDI')
      })
      it('will send null when the Welsh name is cleared', async () => {
        req.body = { prisonNameInWelsh: '' }
        await controller.submitUpdatePrisonDetail(req, res, 'prisonNameInWelsh')

        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          prisonNameInWelsh: null,
        })
      })
      it('will update gender, accepting a single value', async () => {
        req.body = { gender: 'female' }
        await controller.submitUpdatePrisonDetail(req, res, 'gender')

        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          male: false,
          female: true,
        })
      })
      it('will update prison types', async () => {
        req.body = { prisonTypes: ['HMP', 'YOI'] }
        await controller.submitUpdatePrisonDetail(req, res, 'prisonTypes')

        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          prisonTypes: ['HMP', 'YOI'],
        })
      })
      it('will update contracted with the selected operator and lthse', async () => {
        req.body = { contracted: 'yes', operator: '2' }
        await controller.submitUpdatePrisonDetail(req, res, 'contracted')
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenLastCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          contracted: true,
          operator: operators[1],
        })

        req.body = { lthse: 'yes' }
        await controller.submitUpdatePrisonDetail(req, res, 'lthse')
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenLastCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          lthse: true,
        })
      })
      it('will send PSP as the operator when not contracted', async () => {
        req.body = { contracted: 'no', operator: '2' }
        await controller.submitUpdatePrisonDetail(req, res, 'contracted')
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).toHaveBeenLastCalledWith({ username: 'tom' }, 'MDI', {
          ...expectedUpdate,
          contracted: false,
          operator: operators[0],
        })
      })
      it('will require a valid operator when contracted', async () => {
        req.body = { contracted: 'yes', operator: '99' }
        await controller.submitUpdatePrisonDetail(req, res, 'contracted')
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).not.toHaveBeenCalled()
        expect(req.flash).toHaveBeenCalledWith('errors', [
          { href: '#operator', text: 'Select the operator of the prison' },
        ])
      })
      it('will not call the API when validation fails', async () => {
        req.body = { name: 'A' }
        await controller.submitUpdatePrisonDetail(req, res, 'name')

        expect(hmppsAgencyRegisterApiService.getPrison).not.toHaveBeenCalled()
        expect(hmppsAgencyRegisterApiService.updatePrisonDetails).not.toHaveBeenCalled()
        expect(req.flash).toHaveBeenCalledWith('errors', [
          { text: 'Enter a prison name between 3 and 80 characters', href: '#name' },
        ])
        expect(res.redirect).toHaveBeenCalledWith('/prison-register/name/update?id=MDI')
      })
      it('will flash API errors and return to the update page', async () => {
        hmppsAgencyRegisterApiService.updatePrisonDetails.mockResolvedValue({ success: false, userMessage: 'Nope' })
        req.body = { name: 'HMP Moorland New' }
        await controller.submitUpdatePrisonDetail(req, res, 'name')

        expect(req.flash).toHaveBeenCalledWith('errors', [{ href: '#name', text: 'Nope' }])
        expect(res.redirect).toHaveBeenCalledWith('/prison-register/name/update?id=MDI')
      })
    })

    describe('addPrisonAddressStart', () => {
      beforeEach(() => {
        req.query.prisonId = 'MDI'
        res.locals.user = {
          username: 'tom',
        }
      })

      it('will render add prison address page', async () => {
        await controller.addPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addPrisonAddress', {
          form: expect.objectContaining({}),
          errors: [],
        })
      })
      it('will create form and pass through to page', async () => {
        await controller.addPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addPrisonAddress', {
          form: {
            prisonId: 'MDI',
          },
          errors: [],
        })
      })
    })

    describe('deletePrisonAddressStart', () => {
      beforeEach(() => {
        req.query.prisonId = 'MDI'
        req.query.addressId = '21'
        res.locals.user = {
          username: 'tom',
        }
        hmppsAgencyRegisterApiService.getPrisonAddress.mockResolvedValue(data.prisonAddress({}))
      })

      it('will render delete prison address page', async () => {
        await controller.deletePrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/deletePrisonAddress', {
          form: expect.objectContaining({
            addresscountry: 'England',
            addresscounty: 'South Yorkshire',
            addressline1: 'Bawtry Road',
            addressline2: 'Hatfield Woodhouse',
            addresspostcode: 'DN7 6BW',
            addresstown: 'Doncaster',
            id: '21',
            prisonId: 'MDI',
          }),
          errors: [],
        })
      })
    })

    describe('submitDeletePrisonAddress', () => {
      beforeEach(() => {
        req.body = {
          id: '21',
          prisonId: 'MDI',
        }

        res.locals.user = {
          username: 'tom',
        }
      })

      it('will delete prison address', async () => {
        await controller.submitDeletePrisonAddress(req, res)

        expect(hmppsAgencyRegisterApiService.deletePrisonAddress).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', '21')
      })

      it('will redirect to prison register details', async () => {
        await controller.submitDeletePrisonAddress(req, res)

        expect(res.redirect).toHaveBeenCalledWith(`/prison-register/details?id=${req.body.prisonId}&action=UPDATED`)
      })
    })

    describe('addPrisonAddress', () => {
      beforeEach(() => {
        req.session.addPrisonAddressForm = {
          prisonId: 'MDI',
          addressline1: 'Bawtry Road',
          addressline2: 'Hatfield Woodhouse',
          addresstown: 'Doncaster',
          addresscounty: 'South Yorkshire',
          addresspostcode: 'DN7 6BW',
          addresscountry: 'England',
        }

        res.locals.user = {
          username: 'tom',
        }
      })
      it('will render add prison address page', async () => {
        await controller.addPrisonAddress(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addPrisonAddress', {
          form: expect.objectContaining({}),
          errors: [],
        })
      })
      it('will pass through form to page', async () => {
        await controller.addPrisonAddress(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addPrisonAddress', {
          form: {
            prisonId: 'MDI',
            addressline1: 'Bawtry Road',
            addressline2: 'Hatfield Woodhouse',
            addresstown: 'Doncaster',
            addresscounty: 'South Yorkshire',
            addresspostcode: 'DN7 6BW',
            addresscountry: 'England',
          },
          errors: [],
        })
      })
    })

    describe('submitAddPrisonAddress', () => {
      beforeEach(() => {
        req.session.addPrisonAddressForm = {
          prisonId: 'MDI',
          addressline1: 'Bawtry Road',
          addressline2: 'Hatfield Woodhouse',
          addresstown: 'Doncaster',
          addresscounty: 'South Yorkshire',
          addresspostcode: 'DN7 6BW',
          addresscountry: 'England',
        }
        req.body = {
          ...req.session.addPrisonAddressForm,
        }

        res.locals.user = {
          username: 'tom',
        }
      })
      it('will add prison address', async () => {
        await controller.submitAddPrisonAddress(req, res)

        expect(hmppsAgencyRegisterApiService.addPrisonAddress).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', {
          addressLine1: 'Bawtry Road',
          addressLine2: 'Hatfield Woodhouse',
          town: 'Doncaster',
          county: 'South Yorkshire',
          postcode: 'DN7 6BW',
          country: 'England',
        })
      })
      it('will render prison details page', async () => {
        await controller.submitAddPrisonAddress(req, res)

        expect(res.redirect).toHaveBeenCalledWith('/prison-register/details?id=MDI&action=UPDATED')
      })
    })

    describe('submitAddWelshPrisonAddress', () => {
      beforeEach(() => {
        req.session.addWelshPrisonAddressForm = {
          addressline1inwelsh: 'line 1',
          addressline2inwelsh: 'line 2',
          addresscountyinwelsh: 'Galmorgan',
          addresstowninwelsh: 'Carchar Caerdydd',
        }
        req.body = {
          prisonId: 'CFI',
          addressId: '123',
          ...req.session.addWelshPrisonAddressForm,
        }

        res.locals.user = {
          username: 'tom',
        }
      })
      it('will add welsh prison address', async () => {
        await controller.submitAddWelshPrisonAddress(req, res)

        expect(hmppsAgencyRegisterApiService.updateAddressWithWelshPrisonAddress).toHaveBeenCalledWith(
          { username: 'tom' },
          'CFI',
          '123',
          {
            addressLine1InWelsh: 'line 1',
            addressLine2InWelsh: 'line 2',
            countryInWelsh: 'Cymru',
            countyInWelsh: 'Galmorgan',
            townInWelsh: 'Carchar Caerdydd',
          },
        )
      })
      it('will render prison details page', async () => {
        await controller.submitAddWelshPrisonAddress(req, res)

        expect(res.redirect).toHaveBeenCalledWith('/prison-register/details?id=CFI&action=UPDATED')
      })
    })

    describe('amendPrisonAddressStart', () => {
      beforeEach(() => {
        req.query.prisonId = 'MDI'
        req.query.addressId = '21'
        res.locals.user = {
          username: 'tom',
        }
      })

      it('will request prison address', async () => {
        await controller.amendPrisonAddressStart(req, res)

        expect(hmppsAgencyRegisterApiService.getPrisonAddress).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', '21')
      })
      it('will render prison address page', async () => {
        await controller.amendPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/amendPrisonAddress', {
          form: expect.objectContaining({}),
          errors: [],
        })
      })
      it('will create form and pass through to page', async () => {
        await controller.amendPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/amendPrisonAddress', {
          form: {
            prisonId: 'MDI',
            id: '21',
            addressline1: 'Bawtry Road',
            addressline2: 'Hatfield Woodhouse',
            addresstown: 'Doncaster',
            addresscounty: 'South Yorkshire',
            addresspostcode: 'DN7 6BW',
            addresscountry: 'England',
          },
          errors: [],
        })
      })
    })
    describe('amendPrisonAddress', () => {
      beforeEach(() => {
        req.session.amendPrisonAddressForm = {
          prisonId: 'MDI',
          id: 21,
          addressline1: 'Bawtry Road',
          addressline2: 'Hatfield Woodhouse',
          addresstown: 'Doncaster',
          addresscounty: 'South Yorkshire',
          addresspostcode: 'DN7 6BW',
          addresscountry: 'England',
        }
        req.body = {}

        res.locals.user = {
          username: 'tom',
        }
      })
      it('will not request prison address', async () => {
        await controller.amendPrisonAddress(req, res)

        expect(hmppsAgencyRegisterApiService.getPrisonAddress).not.toHaveBeenCalled()
      })
      it('will render prison address page', async () => {
        await controller.amendPrisonAddress(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/amendPrisonAddress', {
          form: expect.objectContaining({}),
          errors: [],
        })
      })
      it('will pass through form to page', async () => {
        await controller.amendPrisonAddress(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/amendPrisonAddress', {
          form: {
            prisonId: 'MDI',
            id: 21,
            addressline1: 'Bawtry Road',
            addressline2: 'Hatfield Woodhouse',
            addresstown: 'Doncaster',
            addresscounty: 'South Yorkshire',
            addresspostcode: 'DN7 6BW',
            addresscountry: 'England',
          },
          errors: [],
        })
      })
    })

    describe('submitAmendPrisonAddress', () => {
      beforeEach(() => {
        req.session.amendPrisonAddressForm = {
          prisonId: 'MDI',
          id: 21,
          addressline1: 'Bawtry Road',
          addressline2: 'Hatfield Woodhouse',
          addresstown: 'Doncaster',
          addresscounty: 'South Yorkshire',
          addresspostcode: 'DN7 6BW',
          addresscountry: 'England',
        }
        req.body = {
          ...req.session.amendPrisonAddressForm,
        }

        res.locals.user = {
          username: 'tom',
        }
      })
      it('will call service with valid form data', async () => {
        await controller.submitAmendPrisonAddress(req, res)
        expect(hmppsAgencyRegisterApiService.updatePrisonAddress).toHaveBeenCalledWith({ username: 'tom' }, 'MDI', 21, {
          addressLine1: 'Bawtry Road',
          addressLine2: 'Hatfield Woodhouse',
          town: 'Doncaster',
          county: 'South Yorkshire',
          postcode: 'DN7 6BW',
          country: 'England',
        })
      })
    })
  })
  describe('Welsh prison address', () => {
    const welshAddressDto = {
      addressLine1InWelsh: 'Heol Knox',
      addressLine2InWelsh: 'Holly',
      townInWelsh: 'Caerdydd',
      countyInWelsh: 'Glamorgan',
      countryInWelsh: 'Cymru',
    }

    beforeEach(() => {
      hmppsAgencyRegisterApiService.getPrisonAddress = jest.fn().mockResolvedValue(welshAddressDto)
      req.query = { prisonId: 'CFI', addressId: '123' }
      res.locals.user = {
        username: 'tom',
      }
    })
    describe('add new  Welsh prison address', () => {
      it("will render 'Add Welsh prison address' start page", async () => {
        await controller.addWelshPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addWelshPrisonAddress', {
          form: expect.objectContaining({}),
          errors: [],
        })
      })
      it('will create form and pass through to page', async () => {
        await controller.addWelshPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addWelshPrisonAddress', {
          form: {
            prisonId: 'CFI',
            addressId: '123',
          },
          errors: [],
        })
      })
      it('will render Add prison address page', async () => {
        await controller.addWelshPrisonAddressStart(req, res)
        expect(res.render).toHaveBeenCalledWith('pages/prison-register/addWelshPrisonAddress', {
          form: expect.objectContaining({ addressId: '123', prisonId: 'CFI' }),
          errors: [],
        })
      })

      it('will submit new Welsh address details', async () => {
        hmppsAgencyRegisterApiService.updateAddressWithWelshPrisonAddress = jest.fn()
        req.body = {
          prisonId: 'CFI',
          addressId: '123',
          addressline1inwelsh: welshAddressDto.addressLine1InWelsh,
          addressline2inwelsh: welshAddressDto.addressLine2InWelsh,
          addresstowninwelsh: welshAddressDto.townInWelsh,
          addresscountyinwelsh: welshAddressDto.countyInWelsh,
        }
        await controller.submitAddWelshPrisonAddress(req, res)
        expect(hmppsAgencyRegisterApiService.updateAddressWithWelshPrisonAddress).toHaveBeenCalledWith(
          {
            username: 'tom',
          },
          'CFI',
          '123',
          welshAddressDto,
        )
      })
    })
    describe('amend Welsh prison address', () => {
      it('Should get prison address from prison register', async () => {
        await controller.amendWelshPrisonAddressStart(req, res)
        expect(hmppsAgencyRegisterApiService.getPrisonAddress).toHaveBeenCalledWith(
          {
            username: 'tom',
          },
          'CFI',
          '123',
        )
      })
      it('will render Amend Welsh prison address page', async () => {
        await controller.amendWelshPrisonAddressStart(req, res)

        expect(res.render).toHaveBeenCalledWith('pages/prison-register/amendWelshPrisonAddress', {
          errors: [],
          form: expect.objectContaining({
            addressId: '123',
            prisonId: 'CFI',
            addressline1inwelsh: 'Heol Knox',
            addressline2inwelsh: 'Holly',
            addresstowninwelsh: 'Caerdydd',
            addresscountyinwelsh: 'Glamorgan',
          }),
        })
      })

      it('Will redirect back to /amend-welsh-prison-address with errors', async () => {
        req.body = {}
        await controller.submitAmendWelshPrisonAddress(req, res)
        expect(res.redirect).toHaveBeenCalledWith('/prison-register/amend-welsh-prison-address')
        expect(req.flash).toHaveBeenCalledWith('errors', [
          { href: '#addresstowninwelsh', text: 'Enter the town or city' },
        ])
      })

      it('Will update prison register with amended address', async () => {
        req.body = {
          prisonId: 'CFI',
          addressId: '123',
          addressline1inwelsh: 'Heol Knox',
          addressline2inwelsh: 'Holly',
          addresstowninwelsh: 'Caerdydd',
          addresscountyinwelsh: 'Glamorgan',
          addresscountryinwelsh: 'Cymru',
        }
        await controller.submitAmendWelshPrisonAddress(req, res)
        expect(hmppsAgencyRegisterApiService.updateAddressWithWelshPrisonAddress).toHaveBeenCalledWith(
          {
            username: 'tom',
          },
          'CFI',
          '123',
          welshAddressDto,
        )
      })
    })
    describe('delete Welsh prison address', () => {
      it('Should get prison address from prison register', async () => {
        await controller.deleteWelshPrisonAddressStart(req, res)
        expect(hmppsAgencyRegisterApiService.getPrisonAddress).toHaveBeenCalledWith(
          {
            username: 'tom',
          },
          'CFI',
          '123',
        )
      })
      it('will render Delete Welsh address page', async () => {
        await controller.deleteWelshPrisonAddressStart(req, res)
        expect(res.render).toHaveBeenCalledWith('pages/prison-register/deleteWelshPrisonAddress', {
          errors: [],
          form: expect.objectContaining({
            addressId: '123',
            prisonId: 'CFI',
            addressline1inwelsh: 'Heol Knox',
            addressline2inwelsh: 'Holly',
            addresstowninwelsh: 'Caerdydd',
            addresscountyinwelsh: 'Glamorgan',
          }),
        })
      })

      it('Will update prison register with deleted address', async () => {
        req.body = {
          prisonId: 'CFI',
          addressId: '123',
        }
        await controller.submitDeleteWelshPrisonAddress(req, res)
        expect(hmppsAgencyRegisterApiService.updateAddressWithWelshPrisonAddress).toHaveBeenCalledWith(
          {
            username: 'tom',
          },
          'CFI',
          '123',
          {
            addressLine1InWelsh: null,
            addressLine2InWelsh: null,
            townInWelsh: null,
            countyInWelsh: null,
            countryInWelsh: null,
          },
        )
      })

      it('will redirect to prison register details once the address is updated', async () => {
        req.body = {
          prisonId: 'CFI',
          addressId: '123',
        }
        await controller.submitDeleteWelshPrisonAddress(req, res)
        expect(res.redirect).toHaveBeenCalledWith('/prison-register/details?id=CFI&action=UPDATED')
      })

      it('will not confirm the update if the prison register rejects it', async () => {
        req.body = {
          prisonId: 'CFI',
          addressId: '123',
        }
        hmppsAgencyRegisterApiService.updateAddressWithWelshPrisonAddress.mockRejectedValue(new Error('Bad request'))

        await expect(controller.submitDeleteWelshPrisonAddress(req, res)).rejects.toThrow('Bad request')
        expect(res.redirect).not.toHaveBeenCalled()
      })
    })
  })
})
