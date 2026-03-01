import { Router } from 'express';
import employeesRoutes from './employees.routes';
import departmentsRoutes from './departments.routes';
import recruitingRoutes from './recruiting.routes';
import performanceRoutes from './performance.routes';
import timeOffRoutes from './timeOff.routes';

const router = Router();

// Mount HR sub-routes
router.use('/employees', employeesRoutes);
router.use('/departments', departmentsRoutes);
router.use('/recruiting', recruitingRoutes);
router.use('/performance', performanceRoutes);
router.use('/time-off', timeOffRoutes);

export default router;
