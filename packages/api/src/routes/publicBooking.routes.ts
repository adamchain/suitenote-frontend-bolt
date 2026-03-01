import { Router, Request, Response, NextFunction } from 'express';
import { serviceCatalogService } from '../services/serviceCatalog.service';
import { serviceProviderService } from '../services/serviceProvider.service';
import { availabilityService } from '../services/availability.service';
import { appointmentService } from '../services/appointment.service';
import { bookingSettingsService } from '../services/bookingSettings.service';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { LocationModel } from '../models/schemas/location.schema';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';
import { NotFoundError, ValidationError } from '../utils/errors';

const router = Router();

// ============ Helper to get organization by slug ============

async function getOrganizationBySlug(slug: string) {
  // For now, we'll use the organization ID directly or a slug field
  // You may need to add a slug field to the Organization model
  const org = await OrganizationModel.findOne({
    $or: [
      { _id: slug },
      { slug: slug },
    ],
  });

  if (!org) {
    throw new NotFoundError('Organization');
  }

  return org;
}

// ============ Settings & Configuration ============

router.get(
  '/:orgId/settings',
  validate([param('orgId').isString().trim().notEmpty()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const settings = await bookingSettingsService.getPublicSettings(org._id.toString());

      if (!settings.onlineBookingEnabled) {
        throw new ValidationError('Online booking is not enabled for this organization');
      }

      sendSuccess(res, {
        organization: {
          id: org._id,
          name: org.displayName,
        },
        settings,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Locations ============

router.get(
  '/:orgId/locations',
  validate([param('orgId').isString().trim().notEmpty()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);

      const locations = await LocationModel.find({
        organizationId: org._id,
        isActive: true,
      }).select('name address phone email hours');

      sendSuccess(res, locations);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Service Catalog ============

router.get(
  '/:orgId/categories',
  validate([param('orgId').isString().trim().notEmpty()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const categories = await serviceCatalogService.getPublicCategories(org._id.toString());
      sendSuccess(res, categories);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:orgId/services',
  validate([
    param('orgId').isString().trim().notEmpty(),
    query('categoryId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const settings = await bookingSettingsService.getPublicSettings(org._id.toString());

      let services = await serviceCatalogService.getPublicServices(org._id.toString());

      // Filter by category if specified
      if (req.query.categoryId) {
        services = services.filter(
          (s) => s.categoryId?.toString() === req.query.categoryId
        );
      }

      // Optionally hide prices based on settings
      if (!settings.showPrices) {
        services = services.map((s) => ({
          ...s.toObject(),
          price: undefined,
          priceMax: undefined,
        }));
      }

      // Optionally hide duration based on settings
      if (!settings.showDuration) {
        services = services.map((s) => ({
          ...s.toObject(),
          duration: undefined,
          bufferBefore: undefined,
          bufferAfter: undefined,
        }));
      }

      sendSuccess(res, services);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:orgId/services/:serviceId',
  validate([
    param('orgId').isString().trim().notEmpty(),
    param('serviceId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const service = await serviceCatalogService.getServiceById(
        req.params.serviceId,
        org._id.toString()
      );

      if (service.status !== 'active' || !service.allowOnlineBooking) {
        throw new NotFoundError('Service');
      }

      sendSuccess(res, service);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Providers ============

router.get(
  '/:orgId/providers',
  validate([
    param('orgId').isString().trim().notEmpty(),
    query('serviceIds').optional().isString(),
    query('locationId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const settings = await bookingSettingsService.getPublicSettings(org._id.toString());

      const serviceIds = req.query.serviceIds
        ? (req.query.serviceIds as string).split(',')
        : undefined;

      const providers = await serviceProviderService.getPublicProviders(
        org._id.toString(),
        serviceIds,
        req.query.locationId as string
      );

      // Optionally hide bios based on settings
      let result = providers;
      if (!settings.showProviderBios) {
        result = providers.map((p) => ({
          ...p.toObject(),
          bio: undefined,
        }));
      }

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:orgId/providers/:providerId',
  validate([
    param('orgId').isString().trim().notEmpty(),
    param('providerId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const provider = await serviceProviderService.getById(
        req.params.providerId,
        org._id.toString()
      );

      if (provider.status !== 'active' || !provider.allowOnlineBooking) {
        throw new NotFoundError('Provider');
      }

      sendSuccess(res, {
        id: provider._id,
        displayName: provider.displayName,
        title: provider.title,
        bio: provider.bio,
        profileImageUrl: provider.profileImageUrl,
        specialties: provider.specialties,
        credentials: provider.credentials,
        serviceIds: provider.serviceIds,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Availability ============

router.get(
  '/:orgId/availability',
  validate([
    param('orgId').isString().trim().notEmpty(),
    query('serviceIds').isString().notEmpty(),
    query('providerId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('timezone').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const settings = await bookingSettingsService.getPublicSettings(org._id.toString());

      if (!settings.onlineBookingEnabled) {
        throw new ValidationError('Online booking is not enabled');
      }

      const serviceIds = (req.query.serviceIds as string).split(',');

      // Validate date range against settings
      const startDate = req.query.startDate as unknown as Date;
      const endDate = req.query.endDate as unknown as Date;
      const now = new Date();

      const minBookingDate = new Date(
        now.getTime() + (settings.minAdvanceBooking || 1) * 60 * 60 * 1000
      );
      const maxBookingDate = new Date(
        now.getTime() + (settings.maxAdvanceBooking || 60) * 24 * 60 * 60 * 1000
      );

      if (startDate < minBookingDate) {
        throw new ValidationError(
          `Appointments must be booked at least ${settings.minAdvanceBooking} hour(s) in advance`
        );
      }

      if (endDate > maxBookingDate) {
        throw new ValidationError(
          `Appointments cannot be booked more than ${settings.maxAdvanceBooking} days in advance`
        );
      }

      const availability = await availabilityService.getAvailableSlots({
        organizationId: org._id.toString(),
        serviceIds,
        providerId: req.query.providerId as string,
        locationId: req.query.locationId as string,
        startDate,
        endDate,
        timezone: req.query.timezone as string,
      });

      // Calculate total service info for frontend
      const services = await serviceCatalogService.getServicesByIds(serviceIds, org._id.toString());
      let totalDuration = 0;
      let totalPrice = 0;

      for (const service of services) {
        totalDuration += service.bufferBefore + service.duration + service.bufferAfter;
        totalPrice += service.price;
      }

      sendSuccess(res, {
        slots: availability,
        summary: {
          totalDuration,
          totalPrice: settings.showPrices ? totalPrice : undefined,
          services: services.map((s) => ({
            id: s._id,
            name: s.name,
            duration: settings.showDuration ? s.duration : undefined,
            price: settings.showPrices ? s.price : undefined,
          })),
        },
        settings: {
          cancellationPolicy: settings.cancellationPolicy,
          requireDeposit: settings.requireDeposit,
          depositAmount: settings.requireDeposit ? settings.defaultDepositAmount : undefined,
          depositType: settings.requireDeposit ? settings.defaultDepositType : undefined,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Booking ============

router.post(
  '/:orgId/appointments',
  validate([
    param('orgId').isString().trim().notEmpty(),
    body('services').isArray({ min: 1 }),
    body('services.*.serviceId').isMongoId(),
    body('services.*.providerId').optional().isMongoId(),
    body('scheduledStart').isISO8601().toDate(),
    body('locationId').optional().isMongoId(),
    body('customer.firstName').isString().trim().notEmpty(),
    body('customer.lastName').isString().trim().notEmpty(),
    body('customer.email').isEmail().normalizeEmail(),
    body('customer.phone').optional().isString().trim(),
    body('customer.notes').optional().isString().trim(),
    body('customer.customFields').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await getOrganizationBySlug(req.params.orgId);
      const settings = await bookingSettingsService.getPublicSettings(org._id.toString());

      if (!settings.onlineBookingEnabled) {
        throw new ValidationError('Online booking is not enabled');
      }

      if (!settings.allowGuestBooking && settings.requireLogin) {
        throw new ValidationError('Login is required to book an appointment');
      }

      const result = await appointmentService.createFromPublicBooking({
        organizationId: org._id.toString(),
        services: req.body.services,
        scheduledStart: req.body.scheduledStart,
        locationId: req.body.locationId,
        customer: req.body.customer,
      });

      sendCreated(res, {
        appointment: {
          id: result.appointment._id,
          appointmentNumber: result.appointment.appointmentNumber,
          scheduledStart: result.appointment.scheduledStart,
          scheduledEnd: result.appointment.scheduledEnd,
          status: result.appointment.status,
          totalAmount: settings.showPrices ? result.appointment.totalAmount : undefined,
          depositRequired: result.appointment.depositRequired,
        },
        confirmationToken: result.confirmationToken,
        message: 'Appointment booked successfully. You will receive a confirmation email shortly.',
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Appointment Management by Token ============

router.get(
  '/appointments/:token',
  validate([param('token').isString().trim().notEmpty()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.getByToken(req.params.token);

      sendSuccess(res, {
        id: appointment._id,
        appointmentNumber: appointment.appointmentNumber,
        scheduledStart: appointment.scheduledStart,
        scheduledEnd: appointment.scheduledEnd,
        status: appointment.status,
        services: appointment.services.map((s) => ({
          name: s.serviceName,
          duration: s.duration,
        })),
        provider: appointment.primaryProviderId,
        location: appointment.locationId,
        canCancel: ['requested', 'confirmed'].includes(appointment.status),
        canReschedule: ['requested', 'confirmed'].includes(appointment.status),
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/appointments/:token/cancel',
  validate([
    param('token').isString().trim().notEmpty(),
    body('reason').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.cancelByToken(
        req.params.token,
        req.body.reason || 'Cancelled by customer'
      );

      sendSuccess(res, {
        id: appointment._id,
        appointmentNumber: appointment.appointmentNumber,
        status: appointment.status,
        cancellationFee: appointment.cancellationFee,
        message: 'Appointment cancelled successfully.',
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
