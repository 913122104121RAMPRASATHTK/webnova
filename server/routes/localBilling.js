import { Router } from 'express';
import { excelDatabase } from '../services/excelDatabase.js';

const router = Router();
router.get('/local-products', async (req, res, next) => {
  try {
    res.json(await excelDatabase.readProducts());
  } catch (error) {
    next(error);
  }
});

router.get('/local-orders', async (req, res, next) => {
  try {
    res.json(await excelDatabase.readOrders());
  } catch (error) {
    next(error);
  }
});

router.post('/local-orders', async (req, res, next) => {
  try {
    const order = await excelDatabase.appendOrder(req.body);
    res.status(201).json(order);
  } catch (error) {
    next(error);
  }
});

export default router;
