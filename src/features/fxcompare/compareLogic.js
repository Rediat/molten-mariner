import { calculateLoan } from '../../utils/financial-utils';

export const TENURES = [28, 91, 182, 364];

/**
 * Returns YYYY-MM-DD in local time
 */
function toLocalISO(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function getMonthKey(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

export function calculateMaturityDate(date, tenureDays) {
    const d = new Date(date);
    if (typeof date === 'string' && date.includes('-')) {
        const [y, m, day] = date.split('-').map(Number);
        d.setFullYear(y, m - 1, day);
    }
    d.setDate(d.getDate() + tenureDays);
    return toLocalISO(d);
}

// Auction Schedule Logic (Wednesday every 2 weeks)
const AUCTION_REF_DATE = new Date(2026, 3, 1); // April 01, 2026 (Wednesday)
const AUCTION_INTERVAL_DAYS = 14;

/**
 * Finds the next available auction date on or after fromDate.
 * @param {Date} fromDate The starting date to search from.
 * @param {boolean} strictlyAfter If true, the auction must be strictly after fromDate.
 */
function getNextAuctionDate(fromDate, strictlyAfter = false) {
    const refTs = AUCTION_REF_DATE.getTime();
    const fromTs = fromDate.getTime();
    const intervalMs = AUCTION_INTERVAL_DAYS * 24 * 60 * 60 * 1000;
    
    // Calculate intervals since reference
    const diff = fromTs - refTs;
    let n = Math.ceil(diff / intervalMs);
    if (n < 0) n = 0;
    
    let auctionTs = refTs + n * intervalMs;
    
    // Ensure it's strictly after if requested
    if (strictlyAfter && auctionTs <= fromTs) {
        auctionTs += intervalMs;
    }
    
    return new Date(auctionTs);
}

/**
 * Finds the FX rate for a given currency and month.
 * If data is missing, it looks back at previous months.
 */
export function getFxRateWithFallback(fxDataObj, currency, targetMonth) {
    const monthlyPrices = fxDataObj.monthlyPrices;
    
    // Sort months descending to make searching backwards easier
    const sortedMonths = [...monthlyPrices].sort((a, b) => b.month.localeCompare(a.month));
    
    // Find the index of the target month or the first month before it
    let startIndex = sortedMonths.findIndex(m => m.month <= targetMonth);
    
    if (startIndex === -1) return null;

    // Look back up to 12 months for a valid rate
    for (let i = startIndex; i < Math.min(startIndex + 12, sortedMonths.length); i++) {
        const entry = sortedMonths[i];
        if (entry.value[currency] != null) {
            return {
                rate: entry.value[currency],
                monthUsed: entry.month,
                isFallback: entry.month !== targetMonth
            };
        }
    }
    
    return null;
}

export function compareReturns(budget, tbillAuction, fxDataObj, currency, brokerageRate = 0.105) {
    const startMonth = getMonthKey(tbillAuction.timestamp);
    const issueDateStr = toLocalISO(tbillAuction.timestamp);
    
    // Check if start month FX data exists (with fallback)
    const startRateInfo = getFxRateWithFallback(fxDataObj, currency, startMonth);
    if (!startRateInfo) {
        return { error: `No FX data for ${currency} available on or before ${startMonth}` };
    }
    const fxStartRate = startRateInfo.rate;
    const startMonthUsed = startRateInfo.monthUsed;
    const startIsFallback = startRateInfo.isFallback;

    const results = {};

    TENURES.forEach(tenure => {
        const yieldKey = `${tenure}_days`;
        const yieldAnnual = tbillAuction.weightedAverageYields[yieldKey];
        
        if (yieldAnnual == null) {
            results[tenure] = { error: `No T-Bill yield for ${tenure} days` };
            return;
        }

        const maturityDate = calculateMaturityDate(issueDateStr, tenure);
        const endMonth = getMonthKey(maturityDate);

        const endRateInfo = getFxRateWithFallback(fxDataObj, currency, endMonth);
        if (!endRateInfo) {
            results[tenure] = { error: `No FX data for ${currency} available on or before ${endMonth}` };
            return;
        }
        const fxEndRate = endRateInfo.rate;
        const endMonthUsed = endRateInfo.monthUsed;
        const endIsFallback = endRateInfo.isFallback;

        // T-Bill Logic
        const UNIT_FV = 5000;
        const unitPrice = UNIT_FV / (1 + (yieldAnnual / 100) * (tenure / 365));
        const unitPriceInclBrok = unitPrice * (1 + (brokerageRate / 100));
        
        const quantity = Math.floor(budget / unitPriceInclBrok);
        if (quantity === 0) {
             results[tenure] = { error: `Budget too low to buy 1 unit` };
             return;
        }

        const tbillInvestment = quantity * unitPriceInclBrok;
        const tbillEndValue = quantity * UNIT_FV;
        const tbillProfit = tbillEndValue - tbillInvestment;

        // FX Logic (investing the exact same amount actually spent on T-Bills)
        const fxUnitsBought = tbillInvestment / fxStartRate;
        const fxEndValue = fxUnitsBought * fxEndRate;
        const fxProfit = fxEndValue - tbillInvestment;

        const tbillROI = (tbillProfit / tbillInvestment) * 100;
        const tbillEffectiveYield = (tbillProfit / tbillInvestment) * (365 / tenure) * 100;
        const fxROI = (fxProfit / tbillInvestment) * 100;

        results[tenure] = {
            maturityDate,
            tbillInvestment,
            tbillEndValue,
            tbillProfit,
            tbillROI,
            tbillEffectiveYield,
            tbillYield: yieldAnnual,
            tbillCutOffYield: (tbillAuction.cutOffYields && tbillAuction.cutOffYields[yieldKey]) || 
                              (tbillAuction.cutOffYield && tbillAuction.cutOffYield[yieldKey]) || 
                              null,
            fxStartRate,
            fxEndRate,
            fxUnitsBought,
            fxEndValue,
            fxProfit,
            fxROI,
            startMonthUsed,
            startIsFallback,
            endMonthUsed,
            endIsFallback,
            winner: fxEndValue > tbillEndValue ? 'FX' : 'T-BILL',
            diffAmount: Math.abs(fxEndValue - tbillEndValue),
            diffROI: Math.abs(tbillROI - fxROI)
        };
    });

    return {
        issueDate: issueDateStr,
        currency,
        startMonth,
        results
    };
}

/**
 * Rolling T-Bill reinvestment comparison.
 * Simulates reinvesting matured T-Bill proceeds into the next available auction
 * repeatedly, and compares cumulative returns vs holding FX over the full period.
 */
export function compareRollingReturns(budget, startAuction, tbillDataAll, fxDataObj, currency, brokerageRate, selectedTenure) {
    const UNIT_FV = 5000;
    const yieldKey = `${selectedTenure}_days`;

    const startMonth = getMonthKey(startAuction.timestamp);
    const issueDateStr = toLocalISO(startAuction.timestamp);

    // Check start month FX data (with fallback)
    const startRateInfo = getFxRateWithFallback(fxDataObj, currency, startMonth);
    if (!startRateInfo) {
        return { error: `No FX data for ${currency} available on or before ${startMonth}` };
    }
    const fxStartRate = startRateInfo.rate;
    const startMonthUsed = startRateInfo.monthUsed;
    const startIsFallback = startRateInfo.isFallback;

    // Sort auctions chronologically
    const sortedAuctions = [...tbillDataAll].sort((a, b) => a.timestamp - b.timestamp);

    const rounds = [];
    let currentCash = budget;
    let currentAuction = startAuction;
    let totalInvested = budget; // original budget

    /* eslint-disable-next-line no-constant-condition */
    while (true) {
        const auctionDateStr = toLocalISO(currentAuction.timestamp);
        const yieldAnnual = currentAuction.weightedAverageYields[yieldKey];
        const cutOffYield = (currentAuction.cutOffYields && currentAuction.cutOffYields[yieldKey]) || null;

        // Check if this auction has a valid yield for selected tenure
        if (yieldAnnual == null) {
            // Skip this auction, find next one
            const nextAuction = sortedAuctions.find(a => a.timestamp > currentAuction.timestamp);
            if (!nextAuction) break;
            currentAuction = nextAuction;
            continue;
        }

        const maturityDate = calculateMaturityDate(auctionDateStr, selectedTenure);
        const endMonth = getMonthKey(maturityDate);

        // Stop if maturity month has no FX data available (even with lookback)
        const checkEndRate = getFxRateWithFallback(fxDataObj, currency, endMonth);
        if (!checkEndRate) {
            break;
        }

        // Buy T-Bill units
        const unitPrice = UNIT_FV / (1 + (yieldAnnual / 100) * (selectedTenure / 365));
        const unitPriceInclBrok = unitPrice * (1 + (brokerageRate / 100));
        const quantity = Math.floor(currentCash / unitPriceInclBrok);

        if (quantity === 0) {
            // Can't buy any units, chain ends
            break;
        }

        const invested = quantity * unitPriceInclBrok;
        const leftover = currentCash - invested;
        const endValue = quantity * UNIT_FV;
        const profit = endValue - invested;

        rounds.push({
            auctionNo: currentAuction.auctionNo,
            auctionDate: currentAuction.date,
            maturityDate,
            yield: yieldAnnual,
            cutOffYield,
            quantity,
            invested,
            endValue,
            profit,
            leftover,
            roi: (profit / invested) * 100
        });

        // Proceeds = matured value + leftover cash
        currentCash = endValue + leftover;

        // Find next auction on or after maturity
        // Use a 00:00:00 Local interpretation for comparison
        const [y, m, day] = maturityDate.split('-').map(Number);
        const maturityTs = new Date(y, m - 1, day).getTime();
        const nextAuction = sortedAuctions.find(a => a.timestamp >= maturityTs);

        if (!nextAuction) break;
        currentAuction = nextAuction;
    }

    if (rounds.length === 0) {
        return { error: `No valid auctions found for ${selectedTenure}-day tenure with FX data coverage` };
    }

    // firstRound intentionally removed to fix lint warning
    const lastRound = rounds[rounds.length - 1];
    const tbillFinalValue = lastRound.endValue + lastRound.leftover;
    const tbillTotalProfit = tbillFinalValue - totalInvested;
    const tbillTotalROI = (tbillTotalProfit / totalInvested) * 100;

    // Calculate total days for annualized ROI
    // Note: use local dates for totalDays consistency
    const [sy, sm, sd] = issueDateStr.split('-').map(Number);
    const startDate = new Date(sy, sm - 1, sd);
    const [ey, em, ed] = lastRound.maturityDate.split('-').map(Number);
    const endDate = new Date(ey, em - 1, ed);
    const totalDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24));
    const tbillAnnualizedROI = totalDays > 0 ? (tbillTotalProfit / totalInvested) * (365 / totalDays) * 100 : 0;

    // FX comparison: buy at start, hold till final maturity, sell (with fallback)
    const finalMonth = getMonthKey(lastRound.maturityDate);
    const endRateInfo = getFxRateWithFallback(fxDataObj, currency, finalMonth);
    
    const fxEndRate = endRateInfo ? endRateInfo.rate : fxStartRate;
    const endMonthUsed = endRateInfo ? endRateInfo.monthUsed : startMonthUsed;
    const endIsFallback = endRateInfo ? endRateInfo.isFallback : false;

    const fxUnitsBought = totalInvested / fxStartRate;
    const fxEndValue = fxUnitsBought * fxEndRate;
    const fxProfit = fxEndValue - totalInvested;
    const fxROI = (fxProfit / totalInvested) * 100;
    const fxAnnualizedROI = totalDays > 0 ? (fxProfit / totalInvested) * (365 / totalDays) * 100 : 0;

    return {
        issueDate: issueDateStr,
        currency,
        startMonth,
        finalMaturityDate: lastRound.maturityDate,
        totalRounds: rounds.length,
        totalDays,
        rounds,
        tbillFinalValue,
        tbillTotalProfit,
        tbillTotalROI,
        tbillAnnualizedROI,
        fxStartRate,
        fxEndRate,
        fxUnitsBought,
        fxEndValue,
        fxProfit,
        fxROI,
        fxAnnualizedROI,
        startMonthUsed,
        startIsFallback,
        endMonthUsed,
        endIsFallback,
        winner: fxEndValue > tbillFinalValue ? 'FX' : 'T-BILL',
        diffAmount: Math.abs(fxEndValue - tbillFinalValue),
        diffROI: Math.abs(tbillTotalROI - fxROI)
    };
}

function getLeverageFinalValue(budget, yieldAnnual, loanYears, brokerageRate, selectedTenure, leverageAsset = 'tbill', reinvestmentPercentage = 100, depositInterestType = 'compounding', depositCompoundingFreq = 0, depositTaxRate = 0, reinvestmentType = 'percentage', reinvestmentFixedAmount = 0, reinvestmentDeduction = 0, reinvestmentFixedSubMode = 'reinvest', depositPayoutTiming = 'maturity') {
    const UNIT_FV = 5000;
    const startDate = new Date(2026, 3, 29); // Base simulation on current date (Apr 29, 2026)
    const endDate = new Date(startDate);
    endDate.setFullYear(endDate.getFullYear() + loanYears);
    
    let currentCash = budget;
    let totalWithdrawn = 0;
    
    if (leverageAsset === 'deposit') {
        const isFullTerm = selectedTenure === 'full';
        let currentRoundDate = new Date(startDate);
        while (true) {
            const maturityDate = new Date(currentRoundDate);
            if (isFullTerm) {
                maturityDate.setFullYear(startDate.getFullYear() + loanYears);
            } else {
                maturityDate.setDate(maturityDate.getDate() + selectedTenure);
            }
            if (maturityDate > endDate && !isFullTerm) break;
            
            const t = isFullTerm ? loanYears : selectedTenure / 365;
            const taxRate = depositTaxRate;
            let fc = depositCompoundingFreq;
            let n = 0;
            let ratePerPeriod = 0;
            
            if (fc === 0) {
                n = 1;
                ratePerPeriod = (yieldAnnual / 100) * t;
            } else {
                n = fc * t;
                ratePerPeriod = (yieldAnnual / 100) / fc;
            }

            const wholePeriods = Math.floor(n);
            const fractionalPeriod = n - wholePeriods;

            let roundBalance = currentCash;
            let roundNetInterest = 0;
            let roundWithdrawn = 0;

            const runPeriod = (p, rate, fraction = 1) => {
                const grossRate = rate * fraction;

                if (depositPayoutTiming === 'compounding' && reinvestmentType === 'fixed' && reinvestmentFixedSubMode === 'deduction') {
                    // Deduct fixed amount from principal FIRST, then compute net interest on remaining principal
                    const periodDeduction = Math.max(0, (reinvestmentDeduction || 0) * fraction);
                    const pocketed = Math.min(p, periodDeduction);
                    const principalAfterDeduction = p - pocketed;
                    const baseP = depositInterestType === 'simple'
                        ? Math.max(0, currentCash - pocketed)
                        : principalAfterDeduction;
                    const grossInterest = baseP * grossRate;
                    const taxPaid = grossInterest * (taxRate / 100);
                    const netInterest = grossInterest - taxPaid;
                    const reinvested = netInterest - pocketed;
                    return { netInterest, reinvested, pocketed };
                }

                const baseP = depositInterestType === 'simple' ? currentCash : p;
                const grossInterest = baseP * grossRate;
                const taxPaid = grossInterest * (taxRate / 100);
                const netInterest = grossInterest - taxPaid;

                if (depositPayoutTiming === 'compounding') {
                    let pocketed = 0;
                    let reinvested = 0;
                    if (reinvestmentType === 'fixed') {
                        const periodTarget = (reinvestmentFixedAmount || 0) * fraction;
                        reinvested = Math.min(netInterest, Math.max(0, periodTarget));
                        pocketed = netInterest - reinvested;
                    } else {
                        pocketed = netInterest * (1 - (reinvestmentPercentage ?? 100) / 100);
                        reinvested = netInterest - pocketed;
                    }
                    return { netInterest, reinvested, pocketed };
                }

                return { netInterest, reinvested: netInterest, pocketed: 0 };
            };

            for (let i = 0; i < wholePeriods; i++) {
                const res = runPeriod(roundBalance, ratePerPeriod, 1);
                roundBalance += res.reinvested;
                roundNetInterest += res.netInterest;
                roundWithdrawn += res.pocketed;
            }
            if (fractionalPeriod > 1e-6) {
                const res = runPeriod(roundBalance, ratePerPeriod, fractionalPeriod);
                roundBalance += res.reinvested;
                roundNetInterest += res.netInterest;
                roundWithdrawn += res.pocketed;
            }

            if (depositPayoutTiming === 'maturity') {
                // At round maturity, apply reinvestment / pocketing strategy
                let pocketed = 0;
                let reinvested = 0;
                if (reinvestmentType === 'fixed') {
                    if (reinvestmentFixedSubMode === 'deduction') {
                        const deduction = Math.max(0, reinvestmentDeduction || 0);
                        pocketed = Math.min(roundNetInterest, deduction);
                        reinvested = roundNetInterest - pocketed;
                    } else {
                        const targetReinvest = Math.max(0, reinvestmentFixedAmount || 0);
                        reinvested = Math.min(roundNetInterest, targetReinvest);
                        pocketed = roundNetInterest - reinvested;
                    }
                } else {
                    pocketed = roundNetInterest * (1 - (reinvestmentPercentage ?? 100) / 100);
                    reinvested = roundNetInterest - pocketed;
                }
                totalWithdrawn += pocketed;
                currentCash += reinvested;
            } else {
                totalWithdrawn += roundWithdrawn;
                currentCash = roundBalance;
            }

            if (isFullTerm) break;
            currentRoundDate = maturityDate;
        }
        return currentCash + totalWithdrawn;
    }

    const tbillTenure = selectedTenure === 'full' ? 364 : selectedTenure;
    let currentRoundDate = getNextAuctionDate(startDate, false); 

    // Skip the first auction if it's less than 1 day away from simulation start (ignoring hours)
    const startDateClean = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const auctionDateClean = new Date(currentRoundDate.getFullYear(), currentRoundDate.getMonth(), currentRoundDate.getDate());
    const firstAuctionGapDays = Math.round((auctionDateClean - startDateClean) / (1000 * 60 * 60 * 24));
    
    if (firstAuctionGapDays < 1) {
        currentRoundDate = getNextAuctionDate(currentRoundDate, true);
    }

    while (true) {
        const maturityDate = new Date(currentRoundDate);
        maturityDate.setDate(maturityDate.getDate() + tbillTenure);
        
        if (maturityDate > endDate) break;
        
        const unitPrice = UNIT_FV / (1 + (yieldAnnual / 100) * (tbillTenure / 365));
        const unitPriceInclBrok = unitPrice * (1 + (brokerageRate / 100));
        
        const quantity = Math.floor(currentCash / unitPriceInclBrok);
        if (quantity === 0) break;

        const invested = quantity * unitPriceInclBrok;
        const leftover = currentCash - invested;
        const endValue = quantity * UNIT_FV;
        const profit = endValue - invested;

        let reinvested = 0;
        let withdrawn = 0;
        if (reinvestmentType === 'fixed') {
            if (reinvestmentFixedSubMode === 'deduction') {
                const deduction = Math.max(0, reinvestmentDeduction || 0);
                withdrawn = Math.min(profit, deduction);
                reinvested = profit - withdrawn;
            } else {
                const targetReinvest = Math.max(0, reinvestmentFixedAmount || 0);
                reinvested = Math.min(profit, targetReinvest);
                withdrawn = profit - reinvested;
            }
        } else {
            withdrawn = profit * (1 - (reinvestmentPercentage ?? 100) / 100);
            reinvested = profit - withdrawn;
        }

        totalWithdrawn += withdrawn;
        currentCash = endValue - withdrawn + leftover;
        
        // Find next auction strictly AFTER maturity
        currentRoundDate = getNextAuctionDate(maturityDate, true);
    }
    return currentCash + totalWithdrawn;
}

export function findBreakEvenTbillRate(budget, loanRate, loanYears, loanFrequency, brokerageRate, selectedTenure, leverageAsset = 'tbill', reinvestmentPercentage = 100, depositInterestType = 'compounding', depositCompoundingFreq = 0, depositTaxRate = 0, reinvestmentType = 'percentage', reinvestmentFixedAmount = 0, reinvestmentDeduction = 0, reinvestmentFixedSubMode = 'reinvest', depositPayoutTiming = 'maturity', loanExtraPayment = 0) {
    const effectiveExtraPayment = leverageAsset === 'deposit' ? Math.max(0, loanExtraPayment || 0) : 0;
    const loanResult = calculateLoan(budget, loanRate, loanYears, 0, loanFrequency, effectiveExtraPayment);
    const targetValue = loanResult.totalPayment;
    
    let low = 0;
    let high = 100; // 100% is a safe upper bound for T-bills
    let breakEven = 0;
    
    for (let i = 0; i < 20; i++) {
        let mid = (low + high) / 2;
        let fv = getLeverageFinalValue(budget, mid, loanYears, brokerageRate, selectedTenure, leverageAsset, reinvestmentPercentage, depositInterestType, depositCompoundingFreq, depositTaxRate, reinvestmentType, reinvestmentFixedAmount, reinvestmentDeduction, reinvestmentFixedSubMode, depositPayoutTiming);
        if (fv >= targetValue) {
            breakEven = mid;
            high = mid;
        } else {
            low = mid;
        }
    }
    return breakEven;
}

function calculateRealLoanTotalPayment(amount, rate, termYears, frequency = 12, extraPayment = 0, inflationRate = 0) {
    const n = termYears * frequency;
    if (!amount || amount <= 0 || !n || n <= 0) return 0;
    const pi = Math.max(0, Number(inflationRate) || 0) / 100;
    const r = rate / 100 / frequency;
    const extra = Math.max(0, Number(extraPayment) || 0);

    const payment = r === 0
        ? amount / n
        : amount * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    if (extra <= 0) {
        let realTotal = 0;
        for (let k = 1; k <= n; k++) {
            const t = k / frequency;
            realTotal += payment / Math.pow(1 + pi, t);
        }
        return realTotal;
    }

    const scheduledTotal = payment + extra;
    let balance = amount;
    let realTotal = 0;

    for (let k = 1; k <= n && balance > 1e-6; k++) {
        const interest = balance * r;
        let actualPayment = scheduledTotal;
        let principalPaid = actualPayment - interest;

        if (principalPaid >= balance) {
            principalPaid = balance;
            actualPayment = balance + interest;
            balance = 0;
        } else {
            balance -= principalPaid;
        }

        const t = k / frequency;
        realTotal += actualPayment / Math.pow(1 + pi, t);
    }

    return realTotal;
}

export function compareLeverageReturns(budget, loanRate, loanYears, loanFrequency, customTbillRate, brokerageRate, selectedTenure, leverageAsset = 'tbill', reinvestmentPercentage = 100, depositInterestType = 'compounding', depositCompoundingFreq = 0, depositTaxRate = 0, reinvestmentType = 'percentage', reinvestmentFixedAmount = 0, reinvestmentDeduction = 0, reinvestmentFixedSubMode = 'reinvest', depositPayoutTiming = 'maturity', loanExtraPayment = 0, inflationRate = 0) {
    const UNIT_FV = 5000;
    const yieldAnnual = customTbillRate;

    if (yieldAnnual == null || isNaN(yieldAnnual) || yieldAnnual <= 0) {
        return { error: `Please provide a valid rate.` };
    }

    // 1. Loan Calculation
    const effectiveExtraPayment = leverageAsset === 'deposit' ? Math.max(0, loanExtraPayment || 0) : 0;
    const loanResult = calculateLoan(budget, loanRate, loanYears, 0, loanFrequency, effectiveExtraPayment);
    
    // 2. Future Rolling T-Bill Simulation
    const startDate = new Date(2026, 3, 29); // Base simulation on current date (Apr 29, 2026)
    const endDate = new Date(startDate);
    endDate.setFullYear(endDate.getFullYear() + loanYears);
    
    let currentCash = budget;
    const totalInvested = budget;
    const rounds = [];
    let accumulatedTaxPaid = 0;
    
    if (leverageAsset === 'deposit') {
        const isFullTerm = selectedTenure === 'full';
        let currentRoundDate = new Date(startDate);
        while (true) {
            const maturityDate = new Date(currentRoundDate);
            if (isFullTerm) {
                maturityDate.setFullYear(startDate.getFullYear() + loanYears);
            } else {
                maturityDate.setDate(maturityDate.getDate() + selectedTenure);
            }
            
            // Cannot mature after loan term
            if (maturityDate > endDate && !isFullTerm) break;

            const t = isFullTerm ? loanYears : selectedTenure / 365;
            const taxRate = depositTaxRate;
            let fc = depositCompoundingFreq;
            let n = 0;
            let ratePerPeriod = 0;
            
            if (fc === 0) {
                n = 1;
                ratePerPeriod = (yieldAnnual / 100) * t;
            } else {
                n = fc * t;
                ratePerPeriod = (yieldAnnual / 100) / fc;
            }

            const wholePeriods = Math.floor(n);
            const fractionalPeriod = n - wholePeriods;

            const startRoundCash = currentCash;
            let roundBalance = currentCash;
            let roundGrossInterest = 0;
            let roundTaxPaid = 0;
            let roundNetInterest = 0;
            let roundWithdrawn = 0;

            const runPeriod = (p, rate, fraction = 1) => {
                const grossRate = rate * fraction;

                if (depositPayoutTiming === 'compounding' && reinvestmentType === 'fixed' && reinvestmentFixedSubMode === 'deduction') {
                    // Deduct fixed amount from principal FIRST, then compute net interest on remaining principal
                    const periodDeduction = Math.max(0, (reinvestmentDeduction || 0) * fraction);
                    const pocketed = Math.min(p, periodDeduction);
                    const principalAfterDeduction = p - pocketed;
                    const baseP = depositInterestType === 'simple'
                        ? Math.max(0, currentCash - pocketed)
                        : principalAfterDeduction;
                    const grossInterest = baseP * grossRate;
                    const taxPaid = grossInterest * (taxRate / 100);
                    const netInterest = grossInterest - taxPaid;
                    const reinvested = netInterest - pocketed;
                    return { grossInterest, taxPaid, netInterest, reinvested, pocketed };
                }

                const baseP = depositInterestType === 'simple' ? currentCash : p;
                const grossInterest = baseP * grossRate;
                const taxPaid = grossInterest * (taxRate / 100);
                const netInterest = grossInterest - taxPaid;

                if (depositPayoutTiming === 'compounding') {
                    let pocketed = 0;
                    let reinvested = 0;
                    if (reinvestmentType === 'fixed') {
                        const periodTarget = (reinvestmentFixedAmount || 0) * fraction;
                        reinvested = Math.min(netInterest, Math.max(0, periodTarget));
                        pocketed = netInterest - reinvested;
                    } else {
                        pocketed = netInterest * (1 - (reinvestmentPercentage ?? 100) / 100);
                        reinvested = netInterest - pocketed;
                    }
                    return { grossInterest, taxPaid, netInterest, reinvested, pocketed };
                }

                return { grossInterest, taxPaid, netInterest, reinvested: netInterest, pocketed: 0 };
            };

            for (let i = 0; i < wholePeriods; i++) {
                const res = runPeriod(roundBalance, ratePerPeriod, 1);
                roundBalance += res.reinvested;
                roundGrossInterest += res.grossInterest;
                roundTaxPaid += res.taxPaid;
                roundNetInterest += res.netInterest;
                roundWithdrawn += res.pocketed;
            }
            if (fractionalPeriod > 1e-6) {
                const res = runPeriod(roundBalance, ratePerPeriod, fractionalPeriod);
                roundBalance += res.reinvested;
                roundGrossInterest += res.grossInterest;
                roundTaxPaid += res.taxPaid;
                roundNetInterest += res.netInterest;
                roundWithdrawn += res.pocketed;
            }

            accumulatedTaxPaid += roundTaxPaid;

            let roundPocketed = 0;
            let roundReinvested = 0;

            if (depositPayoutTiming === 'maturity') {
                // Apply reinvestment / pocketing strategy at ROUND MATURITY
                if (reinvestmentType === 'fixed') {
                    if (reinvestmentFixedSubMode === 'deduction') {
                        const deduction = Math.max(0, reinvestmentDeduction || 0);
                        roundPocketed = Math.min(roundNetInterest, deduction);
                        roundReinvested = roundNetInterest - roundPocketed;
                    } else {
                        const targetReinvest = Math.max(0, reinvestmentFixedAmount || 0);
                        roundReinvested = Math.min(roundNetInterest, targetReinvest);
                        roundPocketed = roundNetInterest - roundReinvested;
                    }
                } else {
                    roundPocketed = roundNetInterest * (1 - (reinvestmentPercentage ?? 100) / 100);
                    roundReinvested = roundNetInterest - roundPocketed;
                }
                currentCash = startRoundCash + roundReinvested;
            } else {
                roundPocketed = roundWithdrawn;
                roundReinvested = roundBalance - startRoundCash;
                currentCash = roundBalance;
            }

            rounds.push({
                roundNo: rounds.length + 1,
                auctionDate: toLocalISO(currentRoundDate),
                maturityDate: toLocalISO(maturityDate),
                yield: yieldAnnual,
                quantity: 1,
                invested: startRoundCash,
                endValue: roundBalance,
                profit: roundNetInterest,
                reinvested: roundReinvested,
                withdrawn: roundPocketed,
                leftover: 0,
                roi: (roundNetInterest / startRoundCash) * 100,
                taxPaid: roundTaxPaid,
                grossInterest: roundGrossInterest,
                depositPayoutTiming,
                reinvestmentType,
                reinvestmentFixedSubMode,
                deduction: (reinvestmentType === 'fixed' && reinvestmentFixedSubMode === 'deduction') ? (reinvestmentDeduction || 0) : 0,
                fixedAmount: (reinvestmentType === 'fixed' && reinvestmentFixedSubMode === 'reinvest') ? (reinvestmentFixedAmount || 0) : 0
            });

            if (isFullTerm) break;
            currentRoundDate = maturityDate;
        }
    } else {
        const tbillTenure = selectedTenure === 'full' ? 364 : selectedTenure;
        // Start with the first available auction on or after simulation start
        let currentRoundDate = getNextAuctionDate(startDate, false); 
        
        // Skip the first auction if it's less than 1 day away from simulation start (ignoring hours)
        const startDateClean = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
        const auctionDateClean = new Date(currentRoundDate.getFullYear(), currentRoundDate.getMonth(), currentRoundDate.getDate());
        const firstAuctionGapDays = Math.round((auctionDateClean - startDateClean) / (1000 * 60 * 60 * 24));
        
        if (firstAuctionGapDays < 1) {
            currentRoundDate = getNextAuctionDate(currentRoundDate, true);
        }
        
        while (true) {
            const maturityDate = new Date(currentRoundDate);
            maturityDate.setDate(maturityDate.getDate() + tbillTenure);
            
            // Cannot mature after loan term
            if (maturityDate > endDate) break;

            const unitPrice = UNIT_FV / (1 + (yieldAnnual / 100) * (tbillTenure / 365));
            const unitPriceInclBrok = unitPrice * (1 + (brokerageRate / 100));

            const quantity = Math.floor(currentCash / unitPriceInclBrok);
            if (quantity === 0) break; // Can't buy any more units

            const invested = quantity * unitPriceInclBrok;
            const leftover = currentCash - invested;
            const endValue = quantity * UNIT_FV;
            const profit = endValue - invested;

            let reinvested = 0;
            let withdrawn = 0;
            if (reinvestmentType === 'fixed') {
                if (reinvestmentFixedSubMode === 'deduction') {
                    const deduction = Math.max(0, reinvestmentDeduction || 0);
                    withdrawn = Math.min(profit, deduction);
                    reinvested = profit - withdrawn;
                } else {
                    const targetReinvest = Math.max(0, reinvestmentFixedAmount || 0);
                    reinvested = Math.min(profit, targetReinvest);
                    withdrawn = profit - reinvested;
                }
            } else {
                withdrawn = profit * (1 - (reinvestmentPercentage ?? 100) / 100);
                reinvested = profit - withdrawn;
            }

            rounds.push({
                roundNo: rounds.length + 1,
                auctionDate: toLocalISO(currentRoundDate),
                maturityDate: toLocalISO(maturityDate),
                yield: yieldAnnual,
                quantity,
                invested,
                endValue,
                profit,
                reinvested,
                withdrawn,
                leftover,
                roi: (profit / invested) * 100,
                reinvestmentType,
                reinvestmentFixedSubMode,
                deduction: (reinvestmentType === 'fixed' && reinvestmentFixedSubMode === 'deduction') ? (reinvestmentDeduction || 0) : 0,
                fixedAmount: (reinvestmentType === 'fixed' && reinvestmentFixedSubMode === 'reinvest') ? (reinvestmentFixedAmount || 0) : 0
            });

            currentCash = endValue - withdrawn + leftover;
            
            // Find next auction strictly AFTER maturity
            currentRoundDate = getNextAuctionDate(maturityDate, true);
        }
    }

    if (rounds.length === 0) {
        return { error: `Budget too low to buy 1 unit or loan term too short.` };
    }

    const totalWithdrawn = rounds.reduce((sum, r) => sum + r.withdrawn, 0);
    const lastRound = rounds[rounds.length - 1];
    const tbillFinalValue = currentCash + totalWithdrawn;
    const tbillTotalProfit = tbillFinalValue - totalInvested;
    const tbillTotalROI = (tbillTotalProfit / totalInvested) * 100;
    
    const netProfit = tbillFinalValue - loanResult.totalPayment;
    const isProfitable = netProfit > 0;

    const breakEvenTbillRate = findBreakEvenTbillRate(budget, loanRate, loanYears, loanFrequency, brokerageRate, selectedTenure, leverageAsset, reinvestmentPercentage, depositInterestType, depositCompoundingFreq, depositTaxRate, reinvestmentType, reinvestmentFixedAmount, reinvestmentDeduction, reinvestmentFixedSubMode, depositPayoutTiming, effectiveExtraPayment);

    // Calculate actual days from simulation start to final maturity
    const finalMaturityDate = new Date(lastRound.maturityDate.split('-')[0], lastRound.maturityDate.split('-')[1]-1, lastRound.maturityDate.split('-')[2]);
    const accumulatedDays = Math.round((finalMaturityDate - startDate) / (1000 * 60 * 60 * 24));

    const effectiveInflationRate = Math.max(0, Number(inflationRate) || 0);
    let real = null;
    if (effectiveInflationRate > 0) {
        const pi = effectiveInflationRate / 100;
        const realLoanTotalPayment = calculateRealLoanTotalPayment(
            budget,
            loanRate,
            loanYears,
            loanFrequency,
            effectiveExtraPayment,
            effectiveInflationRate
        );

        let realTotalWithdrawn = 0;
        rounds.forEach((r) => {
            const [ry, rm, rd] = r.maturityDate.split('-').map(Number);
            const roundMatDate = new Date(ry, rm - 1, rd);
            const roundDays = Math.max(0, Math.round((roundMatDate - startDate) / (1000 * 60 * 60 * 24)));
            const df = Math.pow(1 + pi, roundDays / 365);
            r.realEndValue = r.endValue / df;
            r.realWithdrawn = r.withdrawn / df;
            realTotalWithdrawn += r.realWithdrawn;
        });

        const tEnd = Math.max(0, accumulatedDays / 365);
        const realFinalValue = (currentCash / Math.pow(1 + pi, tEnd)) + realTotalWithdrawn;
        const realTotalProfit = realFinalValue - totalInvested;
        const realTotalROI = totalInvested > 0 ? (realTotalProfit / totalInvested) * 100 : 0;
        const realNetProfit = realFinalValue - realLoanTotalPayment;
        const realNetROI = totalInvested > 0 ? (realNetProfit / totalInvested) * 100 : 0;

        real = {
            inflationRate: effectiveInflationRate,
            finalValue: realFinalValue,
            totalProfit: realTotalProfit,
            totalROI: realTotalROI,
            loanTotalPayment: realLoanTotalPayment,
            netProfit: realNetProfit,
            netROI: realNetROI,
            isProfitable: realNetProfit > 0,
            totalWithdrawn: realTotalWithdrawn,
        };
    }

    return {
        loanResult,
        tbillFinalValue,
        tbillTotalProfit,
        tbillTotalROI,
        netProfit,
        isProfitable,
        breakEvenTbillRate,
        totalWithdrawn,
        rounds,
        totalRounds: rounds.length,
        accumulatedDays,
        accumulatedTaxPaid,
        depositPayoutTiming,
        reinvestmentType,
        reinvestmentFixedSubMode,
        reinvestmentPercentage,
        reinvestmentFixedAmount,
        reinvestmentDeduction,
        real,
        startDate: toLocalISO(startDate),
        endDate: toLocalISO(endDate)
    };
}
export function compareDepositReturns(
    budget,
    startMonth,
    endMonth,
    fxDataObj,
    currency,
    foreignApr = 14,
    foreignCompoundingFreq = 12,
    foreignTaxRate = 0,
    foreignReinvestRate = 100,
    localApr = 22,
    localCompoundingFreq = 365,
    localTaxRate = 0,
    localReinvestRate = 100
) {
    // Check start month FX data (with fallback)
    const startRateInfo = getFxRateWithFallback(fxDataObj, currency, startMonth);
    if (!startRateInfo) {
        return { error: `No FX data for ${currency} available on or before ${startMonth}` };
    }
    const fxStartRate = startRateInfo.rate;
    const startMonthUsed = startRateInfo.monthUsed;
    const startIsFallback = startRateInfo.isFallback;

    // The end date is the latest date in fxDataObj
    const endRateInfo = getFxRateWithFallback(fxDataObj, currency, endMonth);
    if (!endRateInfo) {
        return { error: `No FX data for ${currency} available on or before ${endMonth}` };
    }
    const fxEndRate = endRateInfo.rate;
    const endMonthUsed = endRateInfo.monthUsed;
    const endIsFallback = endRateInfo.isFallback;

    // Calculate total days between start date and end date
    const [sy, sm] = startMonth.split('-').map(Number);
    const startDate = new Date(sy, sm - 1, 1);
    
    const [ey, em] = endMonth.split('-').map(Number);
    const endDate = new Date(ey, em - 1, 1);
    
    const totalDays = Math.round((endDate - startDate) / (1000 * 60 * 60 * 24));
    if (totalDays <= 0) {
        return { error: `Start month ${startMonth} must be strictly before end month ${endMonth}` };
    }


    const t = totalDays / 365;

    // Helper simulation function
    const simulateDeposit = (principal, apr, compoundingFreq, taxRate, reinvestRate) => {
        let fc = compoundingFreq;
        let n = 0;
        let ratePerPeriod = 0;
        
        if (fc === 0) { // At Maturity
            n = 1;
            ratePerPeriod = (apr / 100) * t;
        } else {
            n = fc * t;
            ratePerPeriod = (apr / 100) / fc;
        }
        
        let currentCash = principal;
        let totalPocketed = 0;
        let totalTaxPaid = 0;
        
        const wholePeriods = Math.floor(n);
        const fractionalPeriod = n - wholePeriods;
        
        const runPeriod = (p, rate, fraction = 1) => {
            const grossRate = rate * fraction;
            const grossInterest = p * grossRate;
            const taxPaid = grossInterest * (taxRate / 100);
            const netInterest = grossInterest - taxPaid;
            const pocketed = netInterest * (1 - reinvestRate / 100);
            const reinvested = netInterest - pocketed;
            return { reinvested, pocketed, taxPaid };
        };

        for (let i = 0; i < wholePeriods; i++) {
            const { reinvested, pocketed, taxPaid } = runPeriod(currentCash, ratePerPeriod);
            currentCash += reinvested;
            totalPocketed += pocketed;
            totalTaxPaid += taxPaid;
        }
        
        if (fractionalPeriod > 0) {
            const { reinvested, pocketed, taxPaid } = runPeriod(currentCash, ratePerPeriod, fractionalPeriod);
            currentCash += reinvested;
            totalPocketed += pocketed;
            totalTaxPaid += taxPaid;
        }
        
        return {
            finalBalance: currentCash,
            pocketedValue: totalPocketed,
            totalTaxPaid: totalTaxPaid,
            totalValue: currentCash + totalPocketed
        };
    };

    // USD/Foreign Strategy:
    const fxUnitsBought = budget / fxStartRate;
    const foreignResult = simulateDeposit(
        fxUnitsBought,
        foreignApr,
        foreignCompoundingFreq,
        foreignTaxRate,
        foreignReinvestRate
    );

    const usdEndValueInUsd = foreignResult.totalValue;
    const usdEndValueInEtb = usdEndValueInUsd * fxEndRate;
    const usdProfit = usdEndValueInEtb - budget;
    const usdROI = (usdProfit / budget) * 100;

    // ETB/Local Strategy:
    const localResult = simulateDeposit(
        budget,
        localApr,
        localCompoundingFreq,
        localTaxRate,
        localReinvestRate
    );

    const etbEndValue = localResult.totalValue;
    const etbProfit = etbEndValue - budget;
    const etbROI = (etbProfit / budget) * 100;

    return {
        issueDate: toLocalISO(startDate),
        endDate: toLocalISO(endDate),
        currency,
        startMonth,
        endMonth,
        totalDays,
        fxStartRate,
        fxEndRate,
        fxUnitsBought,
        usdEndValueInUsd,
        usdEndValueInEtb,
        usdProfit,
        usdROI,
        foreignResult,
        etbEndValue,
        etbProfit,
        etbROI,
        localResult,
        startMonthUsed,
        startIsFallback,
        endMonthUsed,
        endIsFallback,
        winner: usdEndValueInEtb > etbEndValue ? currency : 'ETB',
        diffAmount: Math.abs(usdEndValueInEtb - etbEndValue),
        diffROI: Math.abs(usdROI - etbROI)
    };
}
