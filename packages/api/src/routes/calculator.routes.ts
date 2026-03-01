import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middleware/auth';
import { sendSuccess, sendCreated } from '../utils/response';
import { CalculatorTemplateModel } from '../models/schemas/calculatorTemplate.schema';
import { ContactModel } from '../models/schemas/contact.schema';

const router = Router();

router.use(authenticate);

// Get all calculator templates
router.get('/templates', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const templates = await CalculatorTemplateModel.find({
      organizationId: req.auth!.organizationId,
      $or: [{ isShared: true }, { createdBy: req.auth!.userId }],
    })
      .sort({ category: 1, name: 1 })
      .lean();

    sendSuccess(res, templates);
  } catch (error) {
    next(error);
  }
});

// Get single template
router.get('/templates/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = await CalculatorTemplateModel.findOne({
      _id: req.params.id,
      organizationId: req.auth!.organizationId,
    }).lean();

    if (!template) {
      return res.status(404).json({ success: false, error: { message: 'Template not found' } });
    }

    sendSuccess(res, template);
  } catch (error) {
    next(error);
  }
});

// Create template
router.post('/templates', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = await CalculatorTemplateModel.create({
      organizationId: req.auth!.organizationId,
      createdBy: req.auth!.userId,
      name: req.body.name,
      description: req.body.description,
      category: req.body.category,
      fields: req.body.fields || [],
      isShared: req.body.isShared ?? true,
    });

    sendCreated(res, template);
  } catch (error) {
    next(error);
  }
});

// Update template
router.put('/templates/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = await CalculatorTemplateModel.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.auth!.organizationId,
      },
      {
        name: req.body.name,
        description: req.body.description,
        category: req.body.category,
        fields: req.body.fields,
        isShared: req.body.isShared,
      },
      { new: true }
    );

    if (!template) {
      return res.status(404).json({ success: false, error: { message: 'Template not found' } });
    }

    sendSuccess(res, template);
  } catch (error) {
    next(error);
  }
});

// Delete template
router.delete('/templates/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = await CalculatorTemplateModel.findOneAndDelete({
      _id: req.params.id,
      organizationId: req.auth!.organizationId,
    });

    if (!template) {
      return res.status(404).json({ success: false, error: { message: 'Template not found' } });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Get contact data for calculator (to pull in fields)
router.get('/contact-data/:contactId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contact = await ContactModel.findOne({
      _id: req.params.contactId,
      organizationId: req.auth!.organizationId,
    })
      .select('attributes contactType')
      .lean();

    if (!contact) {
      return res.status(404).json({ success: false, error: { message: 'Contact not found' } });
    }

    // Flatten attributes for easy access
    const data: Record<string, unknown> = {
      contactType: contact.contactType,
    };

    if (contact.attributes) {
      Object.entries(contact.attributes).forEach(([key, value]) => {
        if (key === 'customFields' && typeof value === 'object' && value !== null) {
          Object.entries(value as Record<string, unknown>).forEach(([cfKey, cfValue]) => {
            data[`customFields.${cfKey}`] = cfValue;
          });
        } else {
          data[key] = value;
        }
      });
    }

    sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
});

// Get preset templates (common financial calculations)
router.get('/presets', async (_req: Request, res: Response) => {
  const presets = [
    {
      id: 'loan-payment',
      name: 'Loan Payment Calculator',
      description: 'Calculate monthly payment for a loan',
      category: 'Loans',
      fields: [
        { key: 'principal', label: 'Loan Amount', type: 'currency', defaultValue: 10000 },
        { key: 'rate', label: 'Annual Interest Rate', type: 'percentage', defaultValue: 5 },
        { key: 'term', label: 'Term (months)', type: 'number', defaultValue: 60 },
        { key: 'monthlyPayment', label: 'Monthly Payment', type: 'formula', formula: '(principal * (rate/100/12)) / (1 - Math.pow(1 + rate/100/12, -term))', format: 'currency' },
        { key: 'totalPayment', label: 'Total Payment', type: 'formula', formula: 'monthlyPayment * term', format: 'currency' },
        { key: 'totalInterest', label: 'Total Interest', type: 'formula', formula: 'totalPayment - principal', format: 'currency' },
      ],
    },
    {
      id: 'roi',
      name: 'ROI Calculator',
      description: 'Calculate return on investment',
      category: 'Investment',
      fields: [
        { key: 'initialInvestment', label: 'Initial Investment', type: 'currency', defaultValue: 1000 },
        { key: 'finalValue', label: 'Final Value', type: 'currency', defaultValue: 1200 },
        { key: 'roi', label: 'ROI', type: 'formula', formula: '((finalValue - initialInvestment) / initialInvestment) * 100', format: 'percentage' },
        { key: 'profit', label: 'Profit/Loss', type: 'formula', formula: 'finalValue - initialInvestment', format: 'currency' },
      ],
    },
    {
      id: 'markup',
      name: 'Markup & Margin Calculator',
      description: 'Calculate markup percentage and profit margin',
      category: 'Pricing',
      fields: [
        { key: 'cost', label: 'Cost', type: 'currency', defaultValue: 50 },
        { key: 'sellingPrice', label: 'Selling Price', type: 'currency', defaultValue: 75 },
        { key: 'markup', label: 'Markup %', type: 'formula', formula: '((sellingPrice - cost) / cost) * 100', format: 'percentage' },
        { key: 'margin', label: 'Profit Margin %', type: 'formula', formula: '((sellingPrice - cost) / sellingPrice) * 100', format: 'percentage' },
        { key: 'profit', label: 'Profit', type: 'formula', formula: 'sellingPrice - cost', format: 'currency' },
      ],
    },
    {
      id: 'commission',
      name: 'Sales Commission Calculator',
      description: 'Calculate commission based on sales',
      category: 'Sales',
      fields: [
        { key: 'salesAmount', label: 'Sales Amount', type: 'currency', defaultValue: 10000 },
        { key: 'commissionRate', label: 'Commission Rate', type: 'percentage', defaultValue: 10 },
        { key: 'commission', label: 'Commission Earned', type: 'formula', formula: 'salesAmount * (commissionRate / 100)', format: 'currency' },
        { key: 'netToCompany', label: 'Net to Company', type: 'formula', formula: 'salesAmount - commission', format: 'currency' },
      ],
    },
    {
      id: 'break-even',
      name: 'Break-Even Analysis',
      description: 'Calculate break-even point',
      category: 'Business',
      fields: [
        { key: 'fixedCosts', label: 'Fixed Costs', type: 'currency', defaultValue: 5000 },
        { key: 'pricePerUnit', label: 'Price per Unit', type: 'currency', defaultValue: 25 },
        { key: 'costPerUnit', label: 'Cost per Unit', type: 'currency', defaultValue: 10 },
        { key: 'breakEvenUnits', label: 'Break-Even Units', type: 'formula', formula: 'fixedCosts / (pricePerUnit - costPerUnit)', format: 'number', decimals: 0 },
        { key: 'breakEvenRevenue', label: 'Break-Even Revenue', type: 'formula', formula: 'breakEvenUnits * pricePerUnit', format: 'currency' },
        { key: 'contributionMargin', label: 'Contribution Margin', type: 'formula', formula: 'pricePerUnit - costPerUnit', format: 'currency' },
      ],
    },
    {
      id: 'discount',
      name: 'Discount Calculator',
      description: 'Calculate discounted price and savings',
      category: 'Pricing',
      fields: [
        { key: 'originalPrice', label: 'Original Price', type: 'currency', defaultValue: 100 },
        { key: 'discountPercent', label: 'Discount %', type: 'percentage', defaultValue: 20 },
        { key: 'discountAmount', label: 'Discount Amount', type: 'formula', formula: 'originalPrice * (discountPercent / 100)', format: 'currency' },
        { key: 'finalPrice', label: 'Final Price', type: 'formula', formula: 'originalPrice - discountAmount', format: 'currency' },
      ],
    },
    {
      id: 'compound-interest',
      name: 'Compound Interest',
      description: 'Calculate compound interest growth',
      category: 'Investment',
      fields: [
        { key: 'principal', label: 'Principal', type: 'currency', defaultValue: 1000 },
        { key: 'rate', label: 'Annual Rate', type: 'percentage', defaultValue: 5 },
        { key: 'years', label: 'Years', type: 'number', defaultValue: 10 },
        { key: 'compoundsPerYear', label: 'Compounds per Year', type: 'number', defaultValue: 12 },
        { key: 'futureValue', label: 'Future Value', type: 'formula', formula: 'principal * Math.pow(1 + (rate/100)/compoundsPerYear, compoundsPerYear * years)', format: 'currency' },
        { key: 'totalInterest', label: 'Total Interest Earned', type: 'formula', formula: 'futureValue - principal', format: 'currency' },
      ],
    },
    {
      id: 'hourly-rate',
      name: 'Hourly Rate Calculator',
      description: 'Calculate hourly rate from salary or vice versa',
      category: 'Business',
      fields: [
        { key: 'annualSalary', label: 'Annual Salary', type: 'currency', defaultValue: 60000 },
        { key: 'hoursPerWeek', label: 'Hours per Week', type: 'number', defaultValue: 40 },
        { key: 'weeksPerYear', label: 'Weeks per Year', type: 'number', defaultValue: 52 },
        { key: 'hourlyRate', label: 'Hourly Rate', type: 'formula', formula: 'annualSalary / (hoursPerWeek * weeksPerYear)', format: 'currency' },
        { key: 'monthlyIncome', label: 'Monthly Income', type: 'formula', formula: 'annualSalary / 12', format: 'currency' },
        { key: 'weeklyIncome', label: 'Weekly Income', type: 'formula', formula: 'annualSalary / weeksPerYear', format: 'currency' },
      ],
    },
  ];

  sendSuccess(res, presets);
});

export default router;
