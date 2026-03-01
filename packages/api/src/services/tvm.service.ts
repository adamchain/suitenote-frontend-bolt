/**
 * Time Value of Money (TVM) Calculation Service
 *
 * Provides financial calculations for:
 * - Payment calculations (PMT)
 * - Present Value (PV)
 * - Future Value (FV)
 * - Interest Rate solving
 * - Number of periods solving
 * - Full amortization schedule generation
 * - IRR/NPV calculations
 */

import {
  type AmortizationSchedule,
  type AmortizationEvent,
  type ComputedPayment,
  type CompoundingPeriod,
  type DayCountConvention,
  type PaymentPeriod,
} from '../models/schemas/amortizationSchedule.schema';

// Helper: Get periods per year for a given compounding period
export function getPeriodsPerYear(period: CompoundingPeriod | PaymentPeriod): number {
  switch (period) {
    case 'daily':
      return 365;
    case 'monthly':
      return 12;
    case 'quarterly':
      return 4;
    case 'semi_annual':
      return 2;
    case 'annual':
      return 1;
    default:
      return 12;
  }
}

// Helper: Add months to a date
function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

// Helper: Add days to a date
function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Helper: Calculate next payment date based on period
function getNextPaymentDate(currentDate: Date, period: PaymentPeriod): Date {
  switch (period) {
    case 'monthly':
      return addMonths(currentDate, 1);
    case 'quarterly':
      return addMonths(currentDate, 3);
    case 'semi_annual':
      return addMonths(currentDate, 6);
    case 'annual':
      return addMonths(currentDate, 12);
    default:
      return addMonths(currentDate, 1);
  }
}

// Day count convention calculations
function daysBetween(
  startDate: Date,
  endDate: Date,
  convention: DayCountConvention
): { days: number; yearFraction: number } {
  const start = new Date(startDate);
  const end = new Date(endDate);

  switch (convention) {
    case '30_360': {
      // 30/360 convention
      let d1 = start.getDate();
      let d2 = end.getDate();
      const m1 = start.getMonth();
      const m2 = end.getMonth();
      const y1 = start.getFullYear();
      const y2 = end.getFullYear();

      // Adjust day counts per 30/360 rules
      if (d1 === 31) d1 = 30;
      if (d2 === 31 && d1 >= 30) d2 = 30;

      const days = (y2 - y1) * 360 + (m2 - m1) * 30 + (d2 - d1);
      return { days, yearFraction: days / 360 };
    }
    case 'actual_360': {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { days, yearFraction: days / 360 };
    }
    case 'actual_365': {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { days, yearFraction: days / 365 };
    }
    case 'actual_actual': {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      // Determine if leap year affects the calculation
      const yearDays = isLeapYear(start.getFullYear()) ? 366 : 365;
      return { days, yearFraction: days / yearDays };
    }
    default: {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { days, yearFraction: days / 360 };
    }
  }
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

class TVMService {
  /**
   * Calculate payment amount (PMT)
   * PMT = P * [r(1+r)^n] / [(1+r)^n - 1]
   *
   * @param principal - Principal amount in cents
   * @param annualRate - Annual interest rate as percentage (e.g., 4.5 for 4.5%)
   * @param periods - Number of payment periods
   * @param periodsPerYear - Number of periods per year (12 for monthly)
   * @returns Payment amount in cents
   */
  calculatePayment(
    principal: number,
    annualRate: number,
    periods: number,
    periodsPerYear: number = 12
  ): number {
    if (periods <= 0) return 0;
    if (annualRate === 0) return Math.round(principal / periods);

    const r = annualRate / 100 / periodsPerYear;
    const n = periods;

    const numerator = r * Math.pow(1 + r, n);
    const denominator = Math.pow(1 + r, n) - 1;

    return Math.round(principal * (numerator / denominator));
  }

  /**
   * Calculate present value (PV)
   * PV = PMT * [(1 - (1+r)^-n) / r]
   */
  calculatePresentValue(
    payment: number,
    annualRate: number,
    periods: number,
    periodsPerYear: number = 12
  ): number {
    if (periods <= 0) return 0;
    if (annualRate === 0) return payment * periods;

    const r = annualRate / 100 / periodsPerYear;
    const n = periods;

    return Math.round(payment * ((1 - Math.pow(1 + r, -n)) / r));
  }

  /**
   * Calculate future value (FV)
   * FV = PV * (1+r)^n + PMT * [((1+r)^n - 1) / r]
   */
  calculateFutureValue(
    presentValue: number,
    payment: number,
    annualRate: number,
    periods: number,
    periodsPerYear: number = 12
  ): number {
    if (periods <= 0) return presentValue;
    if (annualRate === 0) return presentValue + payment * periods;

    const r = annualRate / 100 / periodsPerYear;
    const n = periods;

    const pvFuture = presentValue * Math.pow(1 + r, n);
    const pmtFuture = payment * ((Math.pow(1 + r, n) - 1) / r);

    return Math.round(pvFuture + pmtFuture);
  }

  /**
   * Solve for interest rate using Newton-Raphson method
   */
  calculateRate(
    presentValue: number,
    payment: number,
    periods: number,
    periodsPerYear: number = 12,
    guess: number = 0.1
  ): number {
    if (periods <= 0 || payment === 0) return 0;

    let rate = guess / periodsPerYear;
    const maxIterations = 100;
    const tolerance = 1e-10;

    for (let i = 0; i < maxIterations; i++) {
      // PV function: PV = PMT * [(1 - (1+r)^-n) / r]
      const f = payment * ((1 - Math.pow(1 + rate, -periods)) / rate) - presentValue;

      // Derivative of PV function
      const df =
        payment *
        ((periods * Math.pow(1 + rate, -periods - 1)) / rate -
          (1 - Math.pow(1 + rate, -periods)) / (rate * rate));

      const newRate = rate - f / df;

      if (Math.abs(newRate - rate) < tolerance) {
        return newRate * periodsPerYear * 100; // Return as annual percentage
      }

      rate = newRate;
    }

    return rate * periodsPerYear * 100;
  }

  /**
   * Calculate number of periods
   * n = -log(1 - PV*r/PMT) / log(1+r)
   */
  calculatePeriods(
    presentValue: number,
    payment: number,
    annualRate: number,
    periodsPerYear: number = 12
  ): number {
    if (annualRate === 0) return Math.ceil(presentValue / payment);

    const r = annualRate / 100 / periodsPerYear;
    const ratio = presentValue * r / payment;

    if (ratio >= 1) {
      // Payment too small to ever pay off principal
      return Infinity;
    }

    return Math.ceil(-Math.log(1 - ratio) / Math.log(1 + r));
  }

  /**
   * Calculate Internal Rate of Return (IRR) using Newton-Raphson
   */
  calculateIRR(cashFlows: number[], guess: number = 0.1): number {
    if (cashFlows.length < 2) return 0;

    // Check if there are both positive and negative cash flows
    const hasPositive = cashFlows.some(cf => cf > 0);
    const hasNegative = cashFlows.some(cf => cf < 0);
    if (!hasPositive || !hasNegative) return 0;

    let rate = guess;
    const maxIterations = 100;
    const tolerance = 1e-10;
    const minRate = -0.99; // Prevent rate from going below -99%
    const maxRate = 10;    // Cap at 1000% periodic rate

    for (let i = 0; i < maxIterations; i++) {
      let npv = 0;
      let dnpv = 0;

      for (let t = 0; t < cashFlows.length; t++) {
        const factor = Math.pow(1 + rate, t);
        if (!isFinite(factor) || factor === 0) break;
        npv += cashFlows[t] / factor;
        dnpv -= t * cashFlows[t] / (factor * (1 + rate));
      }

      if (Math.abs(dnpv) < tolerance || !isFinite(dnpv)) break;

      const newRate = rate - npv / dnpv;

      // Bound the rate to prevent divergence
      const boundedRate = Math.max(minRate, Math.min(maxRate, newRate));

      if (Math.abs(boundedRate - rate) < tolerance) {
        return boundedRate * 100; // Return as percentage
      }

      rate = boundedRate;
    }

    // Validate final result
    if (!isFinite(rate) || rate > maxRate || rate < minRate) {
      return 0;
    }

    return rate * 100;
  }

  /**
   * Calculate Net Present Value (NPV)
   */
  calculateNPV(cashFlows: number[], annualRate: number, periodsPerYear: number = 12): number {
    const r = annualRate / 100 / periodsPerYear;

    return Math.round(
      cashFlows.reduce((sum, cf, t) => sum + cf / Math.pow(1 + r, t), 0)
    );
  }

  /**
   * Generate full amortization schedule from events
   */
  generateAmortizationSchedule(schedule: AmortizationSchedule): ComputedPayment[] {
    const results: ComputedPayment[] = [];
    let balance = 0;
    let currentRate = schedule.nominalAnnualRate;
    let paymentNumber = 0;
    const periodsPerYear = getPeriodsPerYear(schedule.compoundingPeriod);

    // Sort events by date
    const sortedEvents = [...schedule.events].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    for (const event of sortedEvents) {
      const eventDate = new Date(event.date);

      switch (event.eventType) {
        case 'lease':
        case 'loan': {
          // Initial principal - increases balance
          balance += event.amount;
          paymentNumber++;
          results.push({
            paymentNumber,
            date: eventDate,
            payment: 0,
            principal: -event.amount, // Negative because it's borrowed
            interest: 0,
            balance,
            eventType: event.eventType,
            memo: event.memo,
          });
          break;
        }

        case 'commission': {
          // One-time fee - adds to balance (financed)
          balance += event.amount;
          paymentNumber++;
          results.push({
            paymentNumber,
            date: eventDate,
            payment: 0,
            principal: -event.amount,
            interest: 0,
            balance,
            eventType: event.eventType,
            memo: event.memo,
          });
          break;
        }

        case 'payment': {
          // Recurring payments
          const numPayments = event.numberOfPayments || 1;
          const period = event.period || 'monthly';
          const paymentPeriodsPerYear = getPeriodsPerYear(period);
          let currentPaymentDate = new Date(eventDate);

          for (let i = 0; i < numPayments && balance > 0; i++) {
            paymentNumber++;

            // Calculate interest for this period
            const periodicRate = currentRate / 100 / paymentPeriodsPerYear;
            const interest = Math.round(balance * periodicRate);

            // Determine payment amount
            let payment = event.amount;

            // If this is the last payment or payment exceeds balance + interest
            if (payment > balance + interest) {
              payment = balance + interest;
            }

            const principal = payment - interest;
            balance = Math.max(0, balance - principal);

            results.push({
              paymentNumber,
              date: new Date(currentPaymentDate),
              payment,
              principal,
              interest,
              balance,
              eventType: event.eventType,
              memo: event.memo,
            });

            // Move to next payment date
            if (i < numPayments - 1) {
              currentPaymentDate = getNextPaymentDate(currentPaymentDate, period);
            }
          }
          break;
        }

        case 'balloon': {
          // Lump sum payment at specified date
          paymentNumber++;
          const periodicRate = currentRate / 100 / periodsPerYear;
          const interest = Math.round(balance * periodicRate);
          const payment = event.amount || balance + interest;
          const principal = payment - interest;
          balance = Math.max(0, balance - principal);

          results.push({
            paymentNumber,
            date: eventDate,
            payment,
            principal,
            interest,
            balance,
            eventType: event.eventType,
            memo: event.memo,
          });
          break;
        }

        case 'rate_change': {
          // Change the interest rate going forward
          if (event.newRate !== undefined) {
            currentRate = event.newRate;
          }
          paymentNumber++;
          results.push({
            paymentNumber,
            date: eventDate,
            payment: 0,
            principal: 0,
            interest: 0,
            balance,
            eventType: event.eventType,
            memo: `Rate changed to ${currentRate}%`,
          });
          break;
        }

        case 'skip': {
          // Skip payment - interest accrues
          const numSkips = event.numberOfPayments || 1;
          const period = event.period || 'monthly';
          const paymentPeriodsPerYear = getPeriodsPerYear(period);
          let currentSkipDate = new Date(eventDate);

          for (let i = 0; i < numSkips; i++) {
            paymentNumber++;
            const periodicRate = currentRate / 100 / paymentPeriodsPerYear;
            const interest = Math.round(balance * periodicRate);
            balance += interest; // Interest capitalizes

            results.push({
              paymentNumber,
              date: new Date(currentSkipDate),
              payment: 0,
              principal: 0,
              interest: -interest, // Negative because it's accruing
              balance,
              eventType: event.eventType,
              memo: event.memo || 'Payment skipped - interest capitalized',
            });

            if (i < numSkips - 1) {
              currentSkipDate = getNextPaymentDate(currentSkipDate, period);
            }
          }
          break;
        }
      }
    }

    return results;
  }

  /**
   * Solve for unknown variable in a schedule
   */
  solveForUnknown(
    schedule: AmortizationSchedule,
    solveFor: 'payment' | 'rate' | 'term' | 'principal' | 'balloon'
  ): number {
    // Get principal from lease/loan events
    const principalEvents = schedule.events.filter(
      e => e.eventType === 'lease' || e.eventType === 'loan'
    );
    const totalPrincipal = principalEvents.reduce((sum, e) => sum + e.amount, 0);

    // Get payment events
    const paymentEvents = schedule.events.filter(e => e.eventType === 'payment');
    const paymentEvent = paymentEvents[0];

    // Get balloon event if exists
    const balloonEvent = schedule.events.find(e => e.eventType === 'balloon');

    const periodsPerYear = getPeriodsPerYear(
      paymentEvent?.period || schedule.compoundingPeriod
    );
    const totalPayments = paymentEvent?.numberOfPayments || 1;

    switch (solveFor) {
      case 'payment': {
        // Calculate payment given principal, rate, and term
        const balloonAmount = balloonEvent?.amount || 0;
        const adjustedPrincipal = totalPrincipal - this.calculatePresentValue(
          balloonAmount,
          schedule.nominalAnnualRate,
          totalPayments,
          periodsPerYear
        );
        return this.calculatePayment(
          adjustedPrincipal,
          schedule.nominalAnnualRate,
          totalPayments,
          periodsPerYear
        );
      }

      case 'rate': {
        // Solve for rate given principal, payment, and term
        const payment = paymentEvent?.amount || 0;
        return this.calculateRate(
          totalPrincipal,
          payment,
          totalPayments,
          periodsPerYear
        );
      }

      case 'term': {
        // Calculate number of payments given principal, payment, and rate
        const payment = paymentEvent?.amount || 0;
        return this.calculatePeriods(
          totalPrincipal,
          payment,
          schedule.nominalAnnualRate,
          periodsPerYear
        );
      }

      case 'principal': {
        // Calculate principal given payment, rate, and term
        const payment = paymentEvent?.amount || 0;
        return this.calculatePresentValue(
          payment,
          schedule.nominalAnnualRate,
          totalPayments,
          periodsPerYear
        );
      }

      case 'balloon': {
        // Calculate balloon payment needed to close out loan
        const payment = paymentEvent?.amount || 0;
        const pvOfPayments = this.calculatePresentValue(
          payment,
          schedule.nominalAnnualRate,
          totalPayments,
          periodsPerYear
        );
        const remainingPrincipal = totalPrincipal - pvOfPayments;
        // Future value of remaining principal
        return this.calculateFutureValue(
          remainingPrincipal,
          0,
          schedule.nominalAnnualRate,
          totalPayments,
          periodsPerYear
        );
      }

      default:
        return 0;
    }
  }

  /**
   * Calculate schedule totals
   */
  calculateTotals(computedSchedule: ComputedPayment[]): {
    totalPayments: number;
    totalInterest: number;
    totalPrincipal: number;
  } {
    let totalPayments = 0;
    let totalInterest = 0;
    let totalPrincipal = 0;

    for (const payment of computedSchedule) {
      // Only count actual payments (not loan/lease originations)
      if (payment.eventType === 'payment' || payment.eventType === 'balloon') {
        totalPayments += payment.payment;
        totalInterest += Math.max(0, payment.interest);
        totalPrincipal += Math.max(0, payment.principal); // Principal paid down
      }
    }

    return { totalPayments, totalInterest, totalPrincipal };
  }

  /**
   * Calculate effective annual rate (APR) from cash flows
   */
  calculateEffectiveRate(
    computedSchedule: ComputedPayment[],
    periodsPerYear: number = 12
  ): number {
    // Build cash flow array
    const cashFlows: number[] = [];

    for (const payment of computedSchedule) {
      if (payment.eventType === 'lease' || payment.eventType === 'loan' || payment.eventType === 'commission') {
        // Loan/lease is positive cash inflow (money received)
        cashFlows.push(Math.abs(payment.principal));
      } else if (payment.eventType === 'payment' || payment.eventType === 'balloon') {
        // Payment is negative cash outflow (money paid out)
        cashFlows.push(-payment.payment);
      }
    }

    // Need at least a loan and multiple payments for meaningful APR
    if (cashFlows.length < 3) return 0;

    // Calculate periodic IRR and annualize
    const periodicIRR = this.calculateIRR(cashFlows) / 100;

    // Guard against invalid IRR results
    if (!isFinite(periodicIRR) || periodicIRR <= -1) return 0;

    const effectiveAnnualRate = (Math.pow(1 + periodicIRR, periodsPerYear) - 1) * 100;

    // Guard against unreasonable results (APR should be between 0% and 100% for most loans)
    if (!isFinite(effectiveAnnualRate) || effectiveAnnualRate > 100 || effectiveAnnualRate < 0) {
      return 0;
    }

    return Math.round(effectiveAnnualRate * 1000) / 1000; // Round to 3 decimal places
  }
}

export const tvmService = new TVMService();
