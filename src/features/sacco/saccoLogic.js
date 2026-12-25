// Yehulu SACCO Multi-Account Projection Engine

export const INTEREST_TAX_RATE = 0.10; // 10% withholding tax on savings interest
export const DIVIDEND_TAX_RATE = 0.15; // 15% dividend tax (Proclamation No. 1395/2025)
export const REGULAR_NOMINAL_RATE = 0.10; // 10% compounded semi-annually
export const DAILY_SHARE_SWEEP = 150; // 150 ETB/day -> 4,500 ETB/mo
export const DAILY_REGULAR_SWEEP = 100; // 100 ETB/day -> 3,000 ETB/mo
export const MONTHLY_SHARE_SWEEP = DAILY_SHARE_SWEEP * 30; // 4,500 ETB/mo
export const MONTHLY_REGULAR_SWEEP = DAILY_REGULAR_SWEEP * 30; // 3,000 ETB/mo
export const TOTAL_MONTHLY_SWEEP = MONTHLY_SHARE_SWEEP + MONTHLY_REGULAR_SWEEP; // 7,500 ETB/mo

export const REGULAR_NET_EAR = Math.pow(1 + (REGULAR_NOMINAL_RATE * (1 - INTEREST_TAX_RATE)) / 2, 2) - 1; // ~9.2025%

export const SACCO_CLASSES = [
    { id: 'F', apr: 25, shareDenominator: 60, regularMinRatio: 0.01 },
    { id: 'E', apr: 30, shareDenominator: 50, regularMinRatio: 0.01 },
    { id: 'D', apr: 35, shareDenominator: 40, regularMinRatio: 0.01 },
    { id: 'C', apr: 40, shareDenominator: 30, regularMinRatio: 0.01 },
    { id: 'B', apr: 45, shareDenominator: 20, regularMinRatio: 0.01 },
    { id: 'A', apr: 50, shareDenominator: 10, regularMinRatio: 0.01 },
];

export function getDigitalNetDailyRate(aprPct) {
    return ((aprPct / 100) * (1 - INTEREST_TAX_RATE)) / 365;
}

export function getDigitalGrossEar(aprPct) {
    return Math.pow(1 + (aprPct / 100) / 365, 365) - 1;
}

export function getDigitalNetEar(aprPct) {
    return Math.pow(1 + getDigitalNetDailyRate(aprPct), 365) - 1;
}

export function getShareNetYield(grossDividendPct, dividendDestination = 'digital') {
    if (dividendDestination === 'share') {
        return grossDividendPct / 100; // 15% dividend tax exempt when reinvested in Share
    }
    return (grossDividendPct / 100) * (1 - DIVIDEND_TAX_RATE);
}

export function getClassForApr(aprPct) {
    if (aprPct < SACCO_CLASSES[0].apr) return null;
    for (let i = SACCO_CLASSES.length - 1; i >= 0; i--) {
        if (aprPct >= SACCO_CLASSES[i].apr) {
            return SACCO_CLASSES[i];
        }
    }
    return SACCO_CLASSES[0];
}

export function getQualifiedClass(digitalBalance, shareBalance, regularBalance) {
    if (digitalBalance <= 0) {
        return SACCO_CLASSES[SACCO_CLASSES.length - 1]; // Class A if no digital balance constraint
    }
    const shareRatio = shareBalance / digitalBalance;
    const regularRatio = regularBalance / digitalBalance;

    // Must meet >= 1% regular saving for all classes
    if (regularRatio < 0.01) {
        return null;
    }

    // Highest class from A down to F where shareRatio >= 1 / shareDenominator
    for (let i = SACCO_CLASSES.length - 1; i >= 0; i--) {
        const cls = SACCO_CLASSES[i];
        if (shareRatio >= 1 / cls.shareDenominator) {
            return cls;
        }
    }
    return null;
}

export function getClassHierarchyTable(grossDividendPct, dividendDestination = 'digital') {
    const shareNet = getShareNetYield(grossDividendPct, dividendDestination);
    return SACCO_CLASSES.map(cls => {
        const digitalGrossEar = getDigitalGrossEar(cls.apr);
        const digitalNetEar = getDigitalNetEar(cls.apr);
        const sharePer100 = 100 / cls.shareDenominator;
        const regularPer100 = 100 * cls.regularMinRatio;
        const totalDeployed = 100 + sharePer100 + regularPer100;
        const totalNetProfit = (100 * digitalNetEar) + (sharePer100 * shareNet) + (regularPer100 * REGULAR_NET_EAR);
        const blendedNetEar = totalNetProfit / totalDeployed;

        return {
            ...cls,
            shareRatioPct: (1 / cls.shareDenominator) * 100,
            digitalGrossEarPct: digitalGrossEar * 100,
            digitalNetEarPct: digitalNetEar * 100,
            blendedNetEarPct: blendedNetEar * 100,
            totalDeployed,
            totalNetProfit,
        };
    });
}

export function simulateSaccoProjection({
    startingDigital = 50000,
    startingShare = 10000,
    startingRegular = 5000,
    monthlyDeposit = 8000,
    digitalApr = 40,
    shareGrossDividend = 54,
    years = 3,
    dailyShareSweep = DAILY_SHARE_SWEEP,
    dailyRegularSweep = DAILY_REGULAR_SWEEP,
    dividendDestination = 'share', // 'share' (reinvest) | 'digital' (transfer to digital)
}) {
    const totalMonths = Math.max(1, Math.round(years)) * 12;

    const monthlyShareSweep = dailyShareSweep * 30;
    const monthlyRegularSweep = dailyRegularSweep * 30;
    const totalMonthlySweep = monthlyShareSweep + monthlyRegularSweep;

    const digitalNetEar = getDigitalNetEar(digitalApr);
    const digitalDailyRate = getDigitalNetDailyRate(digitalApr);

    const shareNetYield = getShareNetYield(shareGrossDividend, dividendDestination);
    const shareMonthlyRate = Math.pow(1 + shareNetYield, 1 / 12) - 1;

    const regularMonthlyRate = Math.pow(1 + REGULAR_NET_EAR, 1 / 12) - 1;

    const netMonthlyDigitalCash = monthlyDeposit - totalMonthlySweep;

    let digital = startingDigital;
    let share = startingShare;
    let regular = startingRegular;
    let digitalDrained = false;
    let classAMonth = null;

    const checkClassA = (m, d, s, r) => {
        if (classAMonth === null) {
            const q = getQualifiedClass(d, s, r);
            if (q && q.id === 'A') {
                classAMonth = m;
            }
        }
    };

    checkClassA(0, digital, share, regular);

    const startingTotal = startingDigital + startingShare + startingRegular;

    const yearlyPoints = [
        {
            year: 0,
            digital,
            share,
            regular,
            total: startingTotal,
            contributed: startingTotal,
            netProfit: 0,
            shareToDigitalPct: digital > 0 ? (share / digital) * 100 : 0,
            regularToDigitalPct: digital > 0 ? (regular / digital) * 100 : 0,
            qualifiedClass: getQualifiedClass(digital, share, regular),
        },
    ];

    const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // 365 days/year
    const dailySweepOut = dailyShareSweep + dailyRegularSweep;

    for (let m = 1; m <= totalMonths; m++) {
        // Compute monthly Share dividend & Regular interest on opening balances
        const shareDividendEarned = share * shareMonthlyRate;
        const regularInterestEarned = regular * regularMonthlyRate;

        const daysInMonth = MONTH_DAYS[(m - 1) % 12];
        // Run exact calendar daily steps (365 days/yr): deduct daily sweeps BEFORE daily net Digital interest
        for (let d = 1; d <= daysInMonth; d++) {
            if (digital - dailySweepOut < 0) {
                digitalDrained = true;
            }
            const digitalAfterSweep = Math.max(0, digital - dailySweepOut);
            const digitalInterest = digitalAfterSweep * digitalDailyRate;
            digital = digitalAfterSweep + digitalInterest;

            share += dailyShareSweep;
            regular += dailyRegularSweep;
        }

        // End-of-month deposit & dividend/interest credits
        digital += monthlyDeposit;
        if (dividendDestination === 'digital') {
            digital += shareDividendEarned;
        } else {
            share += shareDividendEarned;
        }
        regular += regularInterestEarned;

        checkClassA(m, digital, share, regular);

        if (m % 12 === 0) {
            const year = m / 12;
            const total = digital + share + regular;
            const contributed = startingTotal + monthlyDeposit * m;
            const netProfit = total - contributed;

            yearlyPoints.push({
                year,
                digital,
                share,
                regular,
                total,
                contributed,
                netProfit,
                shareToDigitalPct: digital > 0 ? (share / digital) * 100 : 0,
                regularToDigitalPct: digital > 0 ? (regular / digital) * 100 : 0,
                qualifiedClass: getQualifiedClass(digital, share, regular),
            });
        }
    }

    const last = yearlyPoints[yearlyPoints.length - 1];
    const dailyNetRate = getDigitalNetDailyRate(digitalApr);
    const breakevenDigitalBalance = dailyNetRate > 0 ? (dailyShareSweep + dailyRegularSweep) / dailyNetRate : 0;

    return {
        yearlyPoints,
        final: {
            ...last,
            roiPct: last.contributed > 0 ? (last.netProfit / last.contributed) * 100 : 0,
            netMonthlyDigitalCash,
            monthlyShareSweep,
            monthlyRegularSweep,
            totalMonthlySweep,
            digitalNetEarPct: digitalNetEar * 100,
            shareNetYieldPct: shareNetYield * 100,
            regularNetEarPct: REGULAR_NET_EAR * 100,
            breakevenDigitalBalance,
            digitalDrained,
            classAMonth,
            selectedClass: getClassForApr(digitalApr),
        },
    };
}

export function simulateSaccoDaily30Days({
    startingDigital = 50000,
    startingShare = 10000,
    startingRegular = 5000,
    monthlyDeposit = 8000,
    digitalApr = 40,
    dailyShareSweep = DAILY_SHARE_SWEEP,
    dailyRegularSweep = DAILY_REGULAR_SWEEP,
}) {
    const digitalDailyRate = getDigitalNetDailyRate(digitalApr);

    let digital = startingDigital;
    let share = startingShare;
    let regular = startingRegular;
    let totalNetInterest = 0;

    const rows = [];
    const today = new Date();

    for (let day = 1; day <= 30; day++) {
        const d = new Date(today);
        d.setDate(today.getDate() + day);
        const dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        const sweepOut = dailyShareSweep + dailyRegularSweep;
        const digitalAfterSweep = Math.max(0, digital - sweepOut);

        const digitalInterest = digitalAfterSweep * digitalDailyRate;
        totalNetInterest += digitalInterest;

        const depositIn = day === 30 ? monthlyDeposit : 0;

        digital = digitalAfterSweep + digitalInterest + depositIn;
        share = share + dailyShareSweep;
        regular = regular + dailyRegularSweep;

        const total = digital + share + regular;

        rows.push({
            day,
            dateLabel,
            digital,
            share,
            regular,
            total,
            digitalInterest,
            hasDeposit: day === 30 && monthlyDeposit > 0,
        });
    }

    const last = rows[rows.length - 1];
    return {
        rows,
        summary: {
            endingTotal: last.total,
            endingDigital: last.digital,
            endingShare: last.share,
            endingRegular: last.regular,
            totalNetInterest,
            dailySweepTotal: dailyShareSweep + dailyRegularSweep,
        },
    };
}
