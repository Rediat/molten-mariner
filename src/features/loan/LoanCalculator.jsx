import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { useInputFocus } from '../../hooks/useInputFocus';
import { calculateLoan, calculateRegularPeriodicPayment, getAmortizationSchedule, calculateEAR } from '../../utils/financial-utils';
import { useHistory } from '../../context/HistoryContext';
import { List, X, FileText, FileSpreadsheet, Info, HelpCircle, Trash2, Settings, History, DollarSign, Download, Copy, ChevronLeft, ChevronRight } from 'lucide-react';
import FormattedNumberInput from '../../components/FormattedNumberInput';
import { CalculateIcon } from '../../components/Icons';
import HistoryOverlay from '../../components/HistoryOverlay';
import AwaitingCalculation from '../../components/AwaitingCalculation';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { createStandardPDF, addStandardFooter, STANDARD_TABLE_STYLES } from '../../utils/pdf-utils';
import * as XLSX from 'xlsx';
import { amountToWords } from '../../utils/text-utils';
import { copyToClipboard } from '../../utils/clipboard';

const FREQUENCIES = [
    { value: 1, label: 'Annually (1)' },
    { value: 2, label: 'Semi-Annually (2)' },
    { value: 4, label: 'Quarterly (4)' },
    { value: 12, label: 'Monthly (12)' },
    { value: 24, label: 'Semi-Monthly (24)' },
    { value: 26, label: 'Bi-Weekly (26)' },
    { value: 52, label: 'Weekly (52)' },
    { value: 365, label: 'Daily (365)' },
];

const INPUT_FIELDS = [
    { id: 'amount', label: 'Loan Amount', sub: 'Principal', decimals: 2 },
    { id: 'rate', label: 'Interest Rate', sub: '% per year', decimals: 2 },
    { id: 'years', label: 'Loan Term', sub: 'Years', decimals: 0 },
];

const LoanCalculator = ({ toggleHelp, toggleSettings }) => {
    const { addToHistory } = useHistory();
    const [useDates, setUseDates] = useState(true);
    const [extraMode, setExtraMode] = useState('extra'); // 'extra' | 'total'
    const [values, setValues] = useState(() => {
        const initialStart = '2018-07-01';
        const initialYears = 15;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const start = new Date(initialStart);
        const maturity = new Date(start);
        maturity.setFullYear(maturity.getFullYear() + initialYears);
        
        let target;
        if (start < today) {
            target = new Date(today);
        } else {
            target = new Date(start);
            target.setFullYear(target.getFullYear() + 1);
        }
        
        if (target > maturity) target = maturity;

        return {
            amount: 374136.48,
            rate: 9.5,
            years: initialYears,
            frequency: 12,
            paymentsMade: 0,
            extraPaymentInput: 0,
            startDate: initialStart,
            futureDate: target.toISOString().split('T')[0]
        };
    });
    const [result, setResult] = useState(null);
    const [showSchedule, setShowSchedule] = useState(false);
    const [showExplanation, setShowExplanation] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [useInflation, setUseInflation] = useState(false);
    const [inflationRate, setInflationRate] = useState(15);
    const [showPeriodRange, setShowPeriodRange] = useState(false);
    const [periodRangeMode, setPeriodRangeMode] = useState('period'); // 'period' | 'date'
    const [periodFrom, setPeriodFrom] = useState(1);
    const [periodTo, setPeriodTo] = useState(12);

    // Refs for input focus
    const amountRef = useRef(null);
    const rateRef = useRef(null);
    const yearsRef = useRef(null);
    const paymentsMadeRef = useRef(null);
    const extraPaymentRef = useRef(null);
    const inflationRateRef = useRef(null);
    const yearPillRefs = useRef({});

    const inputRefs = {
        amount: amountRef,
        rate: rateRef,
        years: yearsRef,
        paymentsMade: paymentsMadeRef,
        extraPaymentInput: extraPaymentRef
    };

    const clearResults = useCallback(() => {
        setResult(null);
    }, []);

    const focusAmount = useInputFocus((val) => setValues(prev => ({ ...prev, amount: val })), amountRef, clearResults);
    const focusRate = useInputFocus((val) => setValues(prev => ({ ...prev, rate: val })), rateRef, clearResults);
    const focusYears = useInputFocus((val) => setValues(prev => ({ ...prev, years: val })), yearsRef, clearResults);
    const focusPaymentsMade = useInputFocus((val) => setValues(prev => ({ ...prev, paymentsMade: val })), paymentsMadeRef, clearResults);
    const focusExtraPayment = useInputFocus((val) => setValues(prev => ({ ...prev, extraPaymentInput: val })), extraPaymentRef, clearResults);
    const focusInflationRate = useInputFocus(setInflationRate, inflationRateRef, clearResults);

    const focusHandlers = {
        amount: focusAmount,
        rate: focusRate,
        years: focusYears,
        paymentsMade: focusPaymentsMade,
        extraPaymentInput: focusExtraPayment
    };

    const baseRegularPayment = useMemo(
        () => calculateRegularPeriodicPayment(values.amount || 0, values.rate || 0, values.years || 0, values.frequency || 12),
        [values.amount, values.rate, values.years, values.frequency]
    );

    const rawExtraInput = Math.max(0, values.extraPaymentInput || 0);
    const isTotalBelowRegular = extraMode === 'total' && rawExtraInput > 0 && baseRegularPayment > 0 && rawExtraInput < baseRegularPayment;
    const resolvedExtraPayment = extraMode === 'extra'
        ? rawExtraInput
        : (rawExtraInput > baseRegularPayment && baseRegularPayment > 0 ? rawExtraInput - baseRegularPayment : 0);

    const handleExtraModeChange = (nextMode) => {
        if (nextMode === extraMode) return;
        setValues(prev => {
            const currentVal = Math.max(0, prev.extraPaymentInput || 0);
            let nextVal = 0;
            if (nextMode === 'total') {
                nextVal = currentVal > 0 && baseRegularPayment > 0
                    ? Number((baseRegularPayment + currentVal).toFixed(2))
                    : 0;
            } else {
                nextVal = currentVal > baseRegularPayment && baseRegularPayment > 0
                    ? Number((currentVal - baseRegularPayment).toFixed(2))
                    : 0;
            }
            return { ...prev, extraPaymentInput: nextVal };
        });
        setExtraMode(nextMode);
        setResult(null);
    };

    const formatTimeSaved = (periodsSaved, freq) => {
        if (!periodsSaved || periodsSaved <= 0) return '';
        if (freq === 12) {
            const yrs = Math.floor(periodsSaved / 12);
            const mos = periodsSaved % 12;
            if (yrs > 0 && mos > 0) return `${yrs}y ${mos}m saved`;
            if (yrs > 0) return `${yrs}y saved`;
            return `${mos}m saved`;
        }
        if (freq === 1) return `${periodsSaved}y saved`;
        return `${periodsSaved} periods saved`;
    };

    const calculatePeriodsBetween = (d1, d2, freq) => {
        const start = new Date(d1), end = new Date(d2);
        if (isNaN(start) || isNaN(end)) return 0;

        const diffDays = Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24));
        const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());

        const periodMap = {
            365: diffDays, 52: Math.floor(diffDays / 7), 26: Math.floor(diffDays / 14),
            12: months, 24: Math.floor(months * 2 + (end.getDate() - start.getDate()) / 15),
            4: Math.floor(months / 3), 2: Math.floor(months / 6), 1: Math.floor(months / 12)
        };
        return periodMap[freq] ?? months;
    };

    const handleCalculate = () => {
        const amt = values.amount || 0;
        const rate = values.rate || 0;
        const yrs = values.years || 0;
        const freq = values.frequency || 12;
        const pmtMadeState = values.paymentsMade || 0;

        const termPeriods = yrs * freq;
        let pmtMade = useDates
            ? Math.max(0, Math.min(calculatePeriodsBetween(values.startDate, values.futureDate, freq), termPeriods))
            : pmtMadeState;

        const res = calculateLoan(amt, rate, yrs, pmtMade, freq, resolvedExtraPayment);
        const effInflation = useInflation ? Math.max(0, Number(inflationRate) || 0) : 0;
        let real = null;
        if (effInflation > 0 && amt > 0 && res.payoffPeriods > 0) {
            const pi = effInflation / 100;
            const sched = getAmortizationSchedule(amt, rate, yrs, freq, values.startDate, res.extraPayment || 0);
            let realTotalCost = 0;
            sched.forEach((row) => {
                const t = row.month / freq;
                const pmt = (row.interest || 0) + (row.principal || 0);
                realTotalCost += pmt / Math.pow(1 + pi, t);
            });
            real = {
                inflationRate: effInflation,
                totalPayment: realTotalCost,
                totalInterest: realTotalCost - amt,
            };
        }
        setResult({ ...res, calculatedPayments: pmtMade, extraMode, real });

        const { extraPaymentInput: _extraInput, ...restValues } = values;
        const historyInputs = {
            ...restValues,
            useDates,
            calculatedPayments: pmtMade,
            ...(resolvedExtraPayment > 0 ? { extraPayment: resolvedExtraPayment } : {}),
            ...(extraMode === 'total' && rawExtraInput > 0 ? { targetPayment: rawExtraInput } : {})
        };
        const historyResult = resolvedExtraPayment > 0
            ? {
                monthlyPayment: res.monthlyPayment,
                extraPayment: res.extraPayment,
                totalPeriodicPayment: res.totalPeriodicPayment,
                totalInterest: res.totalInterest,
                interestSaved: res.interestSaved,
                totalPayment: res.totalPayment,
                outstandingBalance: res.outstandingBalance,
                payoffPeriods: res.payoffPeriods
            }
            : {
                monthlyPayment: res.monthlyPayment,
                totalPayment: res.totalPayment,
                totalInterest: res.totalInterest,
                outstandingBalance: res.outstandingBalance
            };

        addToHistory('LOAN', historyInputs, historyResult);
    };

    const handleChange = (field, val) => {
        const isDate = field.toLowerCase().includes('date');
        const cleanVal = typeof val === 'string' ? val.replace(/,/g, '') : val;
        const numericVal = cleanVal === '' ? null : (parseFloat(cleanVal) || 0);
        
        setValues(prev => {
            const next = { ...prev, [field]: isDate ? val : numericVal };
            
            // Logic for auto-adjusting futureDate when start date or years change
            if (field === 'startDate' || field === 'years') {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                
                const start = new Date(next.startDate);
                if (!isNaN(start)) {
                    // Calculate Maturity
                    const maturity = new Date(start);
                    maturity.setFullYear(maturity.getFullYear() + (next.years || 0));
                    
                    let target;
                    if (start < today) {
                        // Case 1: Start date in past -> target is today
                        target = new Date(today);
                    } else {
                        // Case 2: Start date today or future -> target is start + 1 year
                        target = new Date(start);
                        target.setFullYear(target.getFullYear() + 1);
                    }
                    
                    // Maturity constraint: Target cannot exceed maturity
                    if (target > maturity) {
                        target = maturity;
                    }
                    
                    next.futureDate = target.toISOString().split('T')[0];
                }
            }
            
            return next;
        });
        setResult(null);
    };

    const schedule = result
        ? getAmortizationSchedule(values.amount, values.rate, values.years, values.frequency, values.startDate, result.extraPayment || 0)
        : [];
    const hasExtraPayment = (result?.extraPayment || 0) > 0;
    const usedPayments = result?.calculatedPayments ?? values.paymentsMade;

    const interestPaidToDate = schedule
        .filter(row => row.month <= usedPayments)
        .reduce((sum, row) => sum + row.interest, 0);
    const principalPaidToDate = schedule
        .filter(row => row.month <= usedPayments)
        .reduce((sum, row) => sum + row.principal, 0);

    const interestToPayForward = Math.max(0, (result?.totalInterest ?? 0) - interestPaidToDate);
    const principalToPayForward = Math.max(0, (values.amount ?? 0) - principalPaidToDate);

    // Period Range (P1 -> P2) Balance, Principal, and Interest Paid
    const maxPeriod = schedule.length;
    const clampedP1 = maxPeriod > 0 ? Math.max(1, Math.min(Math.round(periodFrom || 1), maxPeriod)) : 1;
    const clampedP2 = maxPeriod > 0 ? Math.max(clampedP1, Math.min(Math.round(periodTo || clampedP1), maxPeriod)) : 1;
    const periodRangeRows = schedule.filter(row => row.month >= clampedP1 && row.month <= clampedP2);
    const rangeInterestPaid = periodRangeRows.reduce((sum, row) => sum + (row.interest || 0), 0);
    const rangePrincipalPaid = periodRangeRows.reduce((sum, row) => sum + (row.principal || 0), 0);
    const rangeEndingBalance = periodRangeRows.length > 0 ? periodRangeRows[periodRangeRows.length - 1].balance : 0;
    const p1DateLabel = schedule[clampedP1 - 1]?.date || '';
    const p2DateLabel = schedule[clampedP2 - 1]?.date || '';
    const freqForRange = Math.max(1, values.frequency || 12);
    const totalRangeYears = maxPeriod > 0 ? Math.ceil(maxPeriod / freqForRange) : 1;
    const activeRangeYear = Math.min(totalRangeYears, Math.max(1, Math.floor((clampedP1 - 1) / freqForRange) + 1));

    const selectRangeYear = (yearNum) => {
        if (maxPeriod <= 0) return;
        const yr = ((yearNum - 1) % totalRangeYears + totalRangeYears) % totalRangeYears + 1;
        const nextP1 = (yr - 1) * freqForRange + 1;
        const nextP2 = Math.min(yr * freqForRange, maxPeriod);
        setPeriodFrom(nextP1);
        setPeriodTo(nextP2);
    };

    useEffect(() => {
        if (!showPeriodRange) return;
        const el = yearPillRefs.current[activeRangeYear];
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }, [activeRangeYear, showPeriodRange]);

    const shiftPeriodRange = (direction) => {
        if (maxPeriod <= 0) return;
        const span = Math.max(1, clampedP2 - clampedP1 + 1);
        if (direction < 0) {
            const nextP1 = Math.max(1, clampedP1 - span);
            const nextP2 = Math.min(maxPeriod, nextP1 + span - 1);
            setPeriodFrom(nextP1);
            setPeriodTo(nextP2);
        } else {
            const nextP2 = Math.min(maxPeriod, clampedP2 + span);
            const nextP1 = Math.max(1, nextP2 - span + 1);
            setPeriodFrom(nextP1);
            setPeriodTo(nextP2);
        }
    };


    // Detect if running on Windows desktop (to skip Web Share API which freezes in Edge)
    const isWindowsDesktop = () => {
        const ua = navigator.userAgent;
        return ua.includes('Windows') && !ua.includes('Mobile');
    };

    const downloadCSV = async () => {
        if (!schedule.length || !result) return;
        
        const ear = calculateEAR(values.rate || 0, values.frequency || 12);
        const metadata = [
            ['Loan Summary'],
            ['Loan Amount', (values.amount || 0).toFixed(2)],
            ['Nominal Rate', `${(values.rate || 0).toFixed(2)}%`],
            ['Effective Rate (EAR)', `${ear.toFixed(2)}%`],
            ['Term', `${values.years || 0} Years`],
            ['Regular Periodic Payment', (result.monthlyPayment || 0).toFixed(2)],
            ...(hasExtraPayment ? [
                ['Extra Periodic Payment', (result.extraPayment || 0).toFixed(2)],
                ['Total Periodic Payment', (result.totalPeriodicPayment || 0).toFixed(2)],
                ['Payoff Periods', `${result.payoffPeriods} of ${result.originalPeriods} (${result.periodsSaved} saved)`],
                ['Interest Saved', (result.interestSaved || 0).toFixed(2)],
            ] : []),
            ['Total Interest', (result.totalInterest || 0).toFixed(2)],
            ['Total Cost', (result.totalPayment || 0).toFixed(2)],
            ...(result.real ? [
                ['Annual Inflation Rate', `${result.real.inflationRate}%`],
                ['Real Total Interest (Today)', result.real.totalInterest.toFixed(2)],
                ['Real Total Cost (Today)', result.real.totalPayment.toFixed(2)],
            ] : []),
            [],
            ['Amortization Schedule'],
            hasExtraPayment
                ? ['Date', 'Period', 'Interest', 'Principal', 'Extra', 'Balance']
                : ['Date', 'Period', 'Interest', 'Principal', 'Balance']
        ];

        const rows = schedule.map(r => hasExtraPayment
            ? [r.date || '', r.month, r.interest.toFixed(2), r.regularPrincipal.toFixed(2), r.extraPrincipal.toFixed(2), r.balance.toFixed(2)]
            : [r.date || '', r.month, r.interest.toFixed(2), r.principal.toFixed(2), r.balance.toFixed(2)]
        );
        const csvContent = [...metadata.map(m => m.join(',')), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
        const fileName = `amortization_schedule_${timestamp}.csv`;

        // Try Web Share API first (works on Android, but skip on Windows desktop to avoid Edge freeze)
        if (!isWindowsDesktop() && navigator.share && navigator.canShare) {
            const file = new File([blob], fileName, { type: 'text/csv' });
            if (navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({
                        files: [file],
                        title: 'Amortization Schedule',
                    });
                    return;
                } catch (err) {
                    if (err.name === 'AbortError') return; // User cancelled
                }
            }
        }

        // Direct download method (works reliably on all desktop browsers including Edge)
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.style.display = 'none';
        document.body.appendChild(link);

        // Use setTimeout to ensure the click registers on mobile
        setTimeout(() => {
            link.click();
            document.body.removeChild(link);
            // Clean up the blob URL after a delay
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 100);
    };

    const downloadPDF = async () => {
        if (!schedule.length || !result) return;
        
        const ear = calculateEAR(values.rate || 0, values.frequency || 12);
        const formatNum = (num) => (num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const rateStr = (values.rate || 0).toFixed(2);
        const earStr = ear.toFixed(2);
        
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const futureDateObj = new Date(values.futureDate);
        const periodStr = isNaN(futureDateObj) ? 'N/A' : `${monthNames[futureDateObj.getMonth()]}-${futureDateObj.getFullYear()}`;

        const summaryLines = [
            `Amount: $${formatNum(values.amount)} | Rate: ${rateStr}% | EAR: ${earStr}% | Outstanding [${periodStr}]: $${formatNum(result.outstandingBalance)}`,
            `Payment: $${formatNum(result.monthlyPayment)} | Term: ${values.years || 0} Years | Total Interest: $${formatNum(result.totalInterest)} | Total Cost: $${formatNum(result.totalPayment)}`,
            ...(hasExtraPayment
                ? [`Extra: $${formatNum(result.extraPayment)} | Total Pmt: $${formatNum(result.totalPeriodicPayment)} | Saved: $${formatNum(result.interestSaved)} (${result.periodsSaved} periods)`]
                : []),
            ...(result.real
                ? [`Inflation: ${result.real.inflationRate.toFixed(2)}% | Real Interest: $${formatNum(result.real.totalInterest)} | Real Total Cost: $${formatNum(result.real.totalPayment)}`]
                : [])
        ];

        const doc = createStandardPDF("Amortization Schedule", summaryLines);

        autoTable(doc, {
            ...STANDARD_TABLE_STYLES,
            startY: (hasExtraPayment ? 51 : 44) + (result.real ? 6 : 0),
            head: [hasExtraPayment
                ? ["Date", "Period", "Interest", "Principal", "Extra", "Balance"]
                : ["Date", "Period", "Interest", "Principal", "Balance"]],
            body: schedule.map(r => hasExtraPayment
                ? [
                    r.date || '-',
                    r.month,
                    `$${formatNum(r.interest)}`,
                    `$${formatNum(r.regularPrincipal)}`,
                    `$${formatNum(r.extraPrincipal)}`,
                    `$${formatNum(r.balance)}`
                ]
                : [
                    r.date || '-',
                    r.month,
                    `$${formatNum(r.interest)}`,
                    `$${formatNum(r.principal)}`,
                    `$${formatNum(r.balance)}`
                ]),
            columnStyles: hasExtraPayment
                ? {
                    0: { halign: 'right' },
                    1: { halign: 'right' },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' },
                    5: { halign: 'right' },
                }
                : {
                    0: { halign: 'right' },
                    1: { halign: 'right' },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' },
                },
        });

        addStandardFooter(doc);

        const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
        const fileName = `amortization_schedule_${timestamp}.pdf`;
        doc.save(fileName);
    };

    const downloadExcel = () => {
        if (!schedule.length || !result) return;
        
        const ear = calculateEAR(values.rate || 0, values.frequency || 12);
        // Prepare data for XLSX
        const data = [
            ["Loan Summary"],
            ["Loan Amount", values.amount || 0],
            ["Nominal Rate", `${values.rate || 0}%`],
            ["Effective Rate (EAR)", `${ear.toFixed(2)}%`],
            ["Loan Term", values.years || 0],
            ["Frequency", values.frequency || 12],
            ["Regular Periodic Payment", result.monthlyPayment || 0],
            ...(hasExtraPayment ? [
                ["Extra Periodic Payment", result.extraPayment || 0],
                ["Total Periodic Payment", result.totalPeriodicPayment || 0],
                ["Payoff Periods", result.payoffPeriods || 0],
                ["Periods Saved", result.periodsSaved || 0],
                ["Interest Saved", result.interestSaved || 0],
            ] : []),
            ["Total Interest", result.totalInterest || 0],
            ["Total Cost", result.totalPayment || 0],
            ...(result.real ? [
                ["Annual Inflation Rate", `${result.real.inflationRate}%`],
                ["Real Total Interest (Today)", result.real.totalInterest],
                ["Real Total Cost (Today)", result.real.totalPayment],
            ] : []),
            [],
            ["Amortization Schedule"],
            hasExtraPayment
                ? ["Date", "Period", "Interest", "Principal", "Extra", "Balance"]
                : ["Date", "Period", "Interest", "Principal", "Balance"]
        ];

        schedule.forEach(r => {
            data.push(hasExtraPayment
                ? [r.date || '-', r.month, r.interest, r.regularPrincipal, r.extraPrincipal, r.balance]
                : [r.date || '-', r.month, r.interest, r.principal, r.balance]
            );
        });

        const worksheet = XLSX.utils.aoa_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Amortization Schedule");

        const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
        const fileName = `amortization_schedule_${timestamp}.xlsx`;
        
        XLSX.writeFile(workbook, fileName);
    };

    const formatCurrency = (val) => val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return (
        <div className="flex flex-col h-full relative">
            <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2 min-w-0">
                    <DollarSign className="w-5 h-5 text-primary-500 shrink-0" />
                    <div className="min-w-0 text-left">
                        <h1 className="text-lg font-bold bg-gradient-to-r from-white to-neutral-400 bg-clip-text text-transparent leading-tight">
                            Loan Calculator
                        </h1>
                        <p className="text-neutral-500 text-[9px] font-medium uppercase tracking-wider">
                            Amortization & Schedule
                        </p>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => setShowExplanation(!showExplanation)}
                            className={`w-5 h-5 flex items-center justify-center rounded-full transition-all ${showExplanation ? 'bg-primary-600/20 text-primary-400 ring-1 ring-primary-500/50' : 'bg-neutral-800 text-neutral-500 hover:bg-neutral-700'}`}
                            title="Show Info"
                        >
                            <Info className="w-3 h-3" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setUseDates(d => !d);
                                setResult(null);
                            }}
                            className={`flex items-center gap-1 border rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-all ${!useDates ? 'bg-primary-600 border-primary-500 text-white shadow-lg shadow-primary-900/20' : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:bg-neutral-700'}`}
                            title="Track Payments By: Calendar Dates or Manual Count"
                        >
                            {useDates ? 'DATES' : 'COUNT'}
                        </button>
                    </div>
                    <select value={values.frequency} onChange={(e) => handleChange('frequency', e.target.value)} className="bg-neutral-800 border border-neutral-700 rounded-lg px-2 py-0.5 text-[10px] font-bold text-neutral-300 focus:outline-none">
                        {FREQUENCIES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                </div>
            </div>

            {/* Explanation Panel */}
            {showExplanation && (
                <div className="bg-gradient-to-r from-primary-900/30 to-neutral-800/50 border border-primary-500/30 rounded-xl p-3 mb-4 text-xs text-neutral-300 text-left">
                    <p className="font-bold text-primary-400 mb-1">Loan & Amortization Calculator</p>
                    <p className="text-[11px] leading-relaxed">
                        Calculate loan payments, total interest, and view full amortization schedules.
                        Add extra periodic payments directly or specify a target total payment to compute extra principal automatically.
                        Track outstanding balances at any point using dates or payment counts, and export schedules to PDF, Excel, or CSV.
                    </p>
                </div>
            )}

            <div className={`relative flex-1 min-h-0 ${!showExplanation ? 'mt-3' : ''}`}>
                {!showSchedule ? (
                    <div className="flex flex-col h-full">
                        <div className="space-y-2 flex-1 overflow-y-auto pr-1 scrollbar-hide">
                            {/* Loan Amount */}
                            {(() => {
                                const field = INPUT_FIELDS.find(f => f.id === 'amount');
                                return (
                                    <div className="bg-neutral-800/50 rounded-xl p-2.5 border border-transparent hover:border-neutral-700 transition-all">
                                        <div className="flex justify-between items-center gap-4">
                                            <div className="flex flex-col shrink-0 items-start text-left">
                                                <label 
                                                    onClick={focusHandlers[field.id]}
                                                    className="text-sm font-bold text-neutral-300 cursor-pointer hover:text-primary-400 transition-colors"
                                                    title="Click to Clear"
                                                >
                                                    {field.label}
                                                </label>
                                                <span className="text-[9px] uppercase tracking-wider text-neutral-500 font-semibold">{field.sub}</span>
                                            </div>
                                            <FormattedNumberInput 
                                                ref={inputRefs[field.id]}
                                                value={values[field.id]} 
                                                onChange={(e) => handleChange(field.id, e.target.value)} 
                                                decimals={field.decimals} 
                                                className="bg-transparent text-right text-base font-mono text-white focus:outline-none w-full flex-1" 
                                            />
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Interest Rate & Loan Term Side-by-Side */}
                            <div className="grid grid-cols-2 gap-2">
                                {['rate', 'years'].map(id => {
                                    const field = INPUT_FIELDS.find(f => f.id === id);
                                    return (
                                        <div key={field.id} className="bg-neutral-800/50 rounded-xl p-2.5 border border-transparent hover:border-neutral-700 transition-all">
                                            <div className="flex justify-between items-center gap-2">
                                                <div className="flex flex-col shrink-0 items-start text-left">
                                                    <label 
                                                        onClick={focusHandlers[field.id]}
                                                        className="text-sm font-bold text-neutral-300 cursor-pointer hover:text-primary-400 transition-colors"
                                                        title="Click to Clear"
                                                    >
                                                        {field.label}
                                                    </label>
                                                    <span className="text-[9px] uppercase tracking-wider text-neutral-500 font-semibold">{field.sub}</span>
                                                </div>
                                                <FormattedNumberInput 
                                                    ref={inputRefs[field.id]}
                                                    value={values[field.id]} 
                                                    onChange={(e) => handleChange(field.id, e.target.value)} 
                                                    decimals={field.decimals} 
                                                    className="bg-transparent text-right text-base font-mono text-white focus:outline-none w-full flex-1 min-w-0" 
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Extra Periodic Payment with Inline Mode Toggle */}
                            <div className="bg-neutral-800/50 rounded-xl p-2.5 border border-transparent hover:border-neutral-700 transition-all">
                                <div className="flex justify-between items-center gap-3">
                                    <div className="flex flex-col shrink-0 items-start text-left">
                                        <div className="flex items-center gap-1.5">
                                            <label
                                                onClick={focusExtraPayment}
                                                className="text-sm font-bold text-neutral-300 cursor-pointer hover:text-primary-400 transition-colors whitespace-nowrap"
                                                title="Click to Clear"
                                            >
                                                {extraMode === 'extra' ? 'Extra Payment' : 'Total Payment'}
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => handleExtraModeChange(extraMode === 'extra' ? 'total' : 'extra')}
                                                className="bg-neutral-900 border border-neutral-700 rounded px-1.5 py-0.5 text-[9px] font-bold text-neutral-400 hover:text-white uppercase tracking-wider transition-colors"
                                                title="Toggle between Extra Amount and Total Payment"
                                            >
                                                {extraMode === 'extra' ? 'Extra' : 'Total'}
                                            </button>
                                        </div>
                                        <span className="text-[9px] uppercase tracking-wider font-semibold font-mono">
                                            {extraMode === 'extra' ? (
                                                rawExtraInput > 0 && baseRegularPayment > 0 ? (
                                                    <span className="text-emerald-400">
                                                        Total: {formatCurrency(baseRegularPayment + rawExtraInput)}
                                                    </span>
                                                ) : baseRegularPayment > 0 ? (
                                                    <span className="text-neutral-500">
                                                        Reg: {formatCurrency(baseRegularPayment)}
                                                    </span>
                                                ) : (
                                                    <span className="text-neutral-500">Added to Regular</span>
                                                )
                                            ) : (
                                                resolvedExtraPayment > 0 ? (
                                                    <span className="text-emerald-400">
                                                        Extra: +{formatCurrency(resolvedExtraPayment)}
                                                    </span>
                                                ) : isTotalBelowRegular ? (
                                                    <span className="text-amber-400">
                                                        Min Reg: {formatCurrency(baseRegularPayment)}
                                                    </span>
                                                ) : baseRegularPayment > 0 ? (
                                                    <span className="text-neutral-500">
                                                        Reg: {formatCurrency(baseRegularPayment)}
                                                    </span>
                                                ) : (
                                                    <span className="text-neutral-500">Regular + Extra</span>
                                                )
                                            )}
                                        </span>
                                    </div>
                                    <FormattedNumberInput
                                        ref={extraPaymentRef}
                                        value={values.extraPaymentInput}
                                        onChange={(e) => handleChange('extraPaymentInput', e.target.value)}
                                        decimals={2}
                                        className="bg-transparent text-right text-base font-mono text-white focus:outline-none w-full flex-1 min-w-0"
                                    />
                                </div>
                            </div>

                            {/* Optional Inflation Adjustment */}
                            <div className="bg-neutral-800/50 rounded-xl p-2.5 border border-transparent hover:border-neutral-700 transition-all">
                                <div className="flex justify-between items-center gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setUseInflation(prev => !prev);
                                                setResult(null);
                                            }}
                                            className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border transition-all whitespace-nowrap ${useInflation ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' : 'bg-neutral-900 border-neutral-700 text-neutral-400 hover:text-white'}`}
                                        >
                                            Inflation {useInflation ? 'On' : 'Off'}
                                        </button>
                                        {useInflation ? (
                                            <label
                                                onClick={focusInflationRate}
                                                className="text-[10px] uppercase tracking-wider text-neutral-400 font-bold cursor-pointer hover:text-primary-400 transition-colors select-none truncate"
                                            >
                                                Annual Rate (%)
                                            </label>
                                        ) : (
                                            <span className="text-[10px] text-neutral-500 truncate">
                                                Optional real-value adjustment
                                            </span>
                                        )}
                                    </div>
                                    {useInflation && (
                                        <FormattedNumberInput
                                            ref={inflationRateRef}
                                            value={inflationRate}
                                            onChange={(e) => {
                                                const val = parseFloat(e.target.value.replace(/,/g, ''));
                                                setInflationRate(isNaN(val) ? 0 : Math.max(0, val));
                                                setResult(null);
                                            }}
                                            decimals={2}
                                            className="bg-neutral-900 border border-neutral-700 rounded-md text-white text-xs p-1 focus:outline-none focus:border-amber-500 w-24 shrink-0 font-mono text-right"
                                        />
                                    )}
                                </div>
                            </div>

                            {useDates ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {[{ id: 'startDate', label: 'Start Date' }, { id: 'futureDate', label: 'Future Date' }].map(d => (
                                        <div key={d.id} className="bg-neutral-800/50 rounded-xl p-3 border border-transparent hover:border-neutral-700 transition-all text-left">
                                            <div className="flex justify-between items-center mb-2">
                                                <label className="text-[10px] uppercase tracking-wider text-neutral-500 font-bold">{d.label}</label>
                                                {d.id === 'startDate' && (
                                                    <button 
                                                        onClick={() => handleChange('startDate', new Date().toISOString().split('T')[0])}
                                                        className="text-[8px] font-black bg-primary-600/20 text-primary-400 px-1.5 py-0.5 rounded hover:bg-primary-600/40 transition-colors uppercase tracking-widest"
                                                    >
                                                        Today
                                                    </button>
                                                )}
                                                {d.id === 'futureDate' && (
                                                    <button 
                                                        onClick={() => {
                                                            const start = new Date(values.startDate);
                                                            if (!isNaN(start)) {
                                                                start.setFullYear(start.getFullYear() + (values.years || 0));
                                                                handleChange('futureDate', start.toISOString().split('T')[0]);
                                                            }
                                                        }}
                                                        className="text-[8px] font-black bg-indigo-600/20 text-indigo-400 px-1.5 py-0.5 rounded hover:bg-indigo-600/40 transition-colors uppercase tracking-widest"
                                                    >
                                                        Maturity
                                                    </button>
                                                )}
                                            </div>
                                            <input type="date" value={values[d.id]} onChange={(e) => handleChange(d.id, e.target.value)} className="bg-transparent text-white text-sm font-mono focus:outline-none w-full" />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="bg-neutral-800/50 rounded-xl p-2.5 border border-transparent hover:border-neutral-700 transition-all">
                                    <div className="flex justify-between items-center gap-4">
                                        <div className="flex flex-col shrink-0 items-start text-left">
                                            <label 
                                                onClick={focusPaymentsMade}
                                                className="text-sm font-bold text-neutral-300 cursor-pointer hover:text-primary-400 transition-colors"
                                                title="Click to Clear"
                                            >
                                                Payments Made
                                            </label>
                                            <span className="text-[9px] uppercase tracking-wider text-neutral-500 font-semibold">Count</span>
                                        </div>
                                        <FormattedNumberInput 
                                            ref={paymentsMadeRef}
                                            value={values.paymentsMade} 
                                            onChange={(e) => handleChange('paymentsMade', e.target.value)} 
                                            decimals={0} 
                                            className="bg-transparent text-right text-lg font-mono text-white focus:outline-none w-full flex-1" 
                                        />
                                    </div>
                                </div>
                            )}

                            {result ? (
                                <div className="mt-2 bg-gradient-to-br from-emerald-900/30 to-neutral-800/50 border border-emerald-500/30 rounded-xl p-2.5 space-y-2">
                                <div className="flex justify-between items-center mb-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Results</span>
                                        <div className="flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-tight text-emerald-400">
                                            <div className="w-1 h-1 rounded-full bg-emerald-500" />
                                            {hasExtraPayment ? 'Accelerated Payoff' : 'Amortization Base'}
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <button onClick={() => setShowSchedule(true)} className="text-[9px] text-primary-500 font-bold uppercase tracking-wider flex items-center gap-1.5 hover:text-primary-400 transition-colors"><List size={11} /> View Schedule</button>
                                        <button onClick={() => setShowHistory(true)} className="text-[9px] text-primary-500 font-bold uppercase tracking-wider flex items-center gap-1.5 hover:text-primary-400 transition-colors"><History size={11} /> View History</button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 mb-1">
                                    <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 relative group text-left">
                                        <div className="flex justify-between items-start">
                                            <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Total Interest</p>
                                            <button onClick={(e) => copyToClipboard(amountToWords(result.totalInterest), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                        </div>
                                        <p className="text-base font-bold text-white font-mono mt-0.5">{formatCurrency(result.totalInterest)}</p>
                                        {hasExtraPayment && result.interestSaved > 0 && (
                                            <p className="text-[9px] font-bold text-emerald-400 font-mono mt-0.5">
                                                Saved {formatCurrency(result.interestSaved)}
                                            </p>
                                        )}
                                        {result.real && (
                                            <p className="text-[9px] font-bold text-amber-400 font-mono mt-0.5">
                                                Real ({result.real.inflationRate}%): {formatCurrency(result.real.totalInterest)}
                                            </p>
                                        )}
                                    </div>
                                    <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 relative group text-left">
                                        <div className="flex justify-between items-start">
                                            <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Total Cost</p>
                                            <button onClick={(e) => copyToClipboard(amountToWords(result.totalPayment), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                        </div>
                                        <p className="text-base font-bold text-white font-mono mt-0.5">{formatCurrency(result.totalPayment)}</p>
                                        {result.real && (
                                            <p className="text-[9px] font-bold text-amber-400 font-mono mt-0.5">
                                                Real ({result.real.inflationRate}%): {formatCurrency(result.real.totalPayment)}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-neutral-900/80 rounded-lg p-2.5 border border-emerald-500/30 relative group text-left">
                                    <div className="flex justify-between items-center gap-2">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">
                                                    {hasExtraPayment ? 'Total Periodic Payment' : 'Periodic Payment'}
                                                </p>
                                                <button onClick={(e) => copyToClipboard(amountToWords(hasExtraPayment ? result.totalPeriodicPayment : result.monthlyPayment), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                            </div>
                                            <p className="text-2xl font-black text-white mt-0.5 leading-none">
                                                {formatCurrency(hasExtraPayment ? result.totalPeriodicPayment : result.monthlyPayment)}
                                            </p>
                                            {hasExtraPayment && (
                                                <p className="text-[10px] font-mono text-neutral-400 mt-1">
                                                    Reg {formatCurrency(result.monthlyPayment)} <span className="text-emerald-400 font-bold">+ {formatCurrency(result.extraPayment)}</span>
                                                </p>
                                            )}
                                        </div>
                                        {useDates ? (
                                            <div className="text-right shrink-0">
                                                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Periods (Paid / Left)</p>
                                                <p className="text-xs font-bold text-primary-400">
                                                    {Math.min(result.calculatedPayments, result.payoffPeriods)} / {Math.max(0, result.payoffPeriods - result.calculatedPayments)}
                                                </p>
                                                {hasExtraPayment && result.periodsSaved > 0 && (
                                                    <p className="text-[9px] font-bold text-emerald-400 mt-0.5">
                                                        {formatTimeSaved(result.periodsSaved, values.frequency || 12)}
                                                    </p>
                                                )}
                                            </div>
                                        ) : hasExtraPayment && result.periodsSaved > 0 ? (
                                            <div className="text-right shrink-0">
                                                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Payoff Periods</p>
                                                <p className="text-xs font-bold text-primary-400">
                                                    {result.payoffPeriods} / {result.originalPeriods}
                                                </p>
                                                <p className="text-[9px] font-bold text-emerald-400 mt-0.5">
                                                    {formatTimeSaved(result.periodsSaved, values.frequency || 12)}
                                                </p>
                                            </div>
                                        ) : null}
                                    </div>
                                </div>

                                {usedPayments > 0 ? (
                                    <>
                                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-700 mt-1 text-left">
                                            <div className="relative group">
                                                <div className="flex justify-between items-start">
                                                    <p className="text-[9px] font-bold text-neutral-500 uppercase">Interest Paid to Date</p>
                                                    <button onClick={(e) => copyToClipboard(amountToWords(interestPaidToDate), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                                </div>
                                                <p className="text-sm font-bold text-cyan-400 font-mono mt-0.5">{formatCurrency(interestPaidToDate)}</p>
                                            </div>
                                            <div className="relative group text-right">
                                                <div className="flex justify-between items-start justify-end gap-1">
                                                    <p className="text-[9px] font-bold text-neutral-500 uppercase">Principal Paid to Date</p>
                                                    <button onClick={(e) => copyToClipboard(amountToWords(principalPaidToDate), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                                </div>
                                                <p className="text-sm font-bold text-emerald-400 font-mono mt-0.5">{formatCurrency(principalPaidToDate)}</p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-700/50 mt-1 text-left">
                                            <div className="relative group">
                                                <div className="flex justify-between items-start">
                                                    <p className="text-[9px] font-bold text-neutral-500 uppercase">Interest to Pay Forward</p>
                                                    <button onClick={(e) => copyToClipboard(amountToWords(interestToPayForward), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                                </div>
                                                <p className="text-sm font-bold text-amber-500 font-mono mt-0.5">{formatCurrency(interestToPayForward)}</p>
                                            </div>
                                            <div className="relative group text-right">
                                                <div className="flex justify-between items-start justify-end gap-1">
                                                    <p className="text-[9px] font-bold text-neutral-500 uppercase">Outstanding Balance</p>
                                                    <button onClick={(e) => copyToClipboard(amountToWords(result.outstandingBalance), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                                </div>
                                                <p className="text-sm font-bold text-rose-400 font-mono mt-0.5">{formatCurrency(result.outstandingBalance)}</p>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    result.outstandingBalance > 0 && (
                                        <div className="grid grid-cols-1 gap-2 pt-2 border-t border-neutral-700 mt-1 text-left">
                                            <div className="relative group">
                                                <div className="flex justify-between items-start">
                                                    <p className="text-[9px] font-bold text-neutral-500 uppercase">Outstanding Balance</p>
                                                    <button onClick={(e) => copyToClipboard(amountToWords(result.outstandingBalance), e.currentTarget)} className="opacity-40 hover:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={9} /></button>
                                                </div>
                                                <p className="text-sm font-bold text-rose-400 font-mono mt-0.5">{formatCurrency(result.outstandingBalance)}</p>
                                            </div>
                                        </div>
                                    )
                                )}

                                {/* Period Range (P1 -> P2) Amortization Breakdown */}
                                {maxPeriod > 0 && (
                                    <div className="pt-2 border-t border-neutral-700/70 mt-1">
                                        <button
                                            type="button"
                                            onClick={() => setShowPeriodRange(v => !v)}
                                            className="w-full flex items-center justify-between text-left py-0.5 group gap-2"
                                        >
                                            <span className="text-[9px] font-bold uppercase tracking-wider text-primary-400 group-hover:text-primary-300 transition-colors truncate">
                                                {periodRangeMode === 'date' && p1DateLabel && p2DateLabel
                                                    ? `Date Range (${p1DateLabel} → ${p2DateLabel} · P${clampedP1}–P${clampedP2})`
                                                    : `Period Range (P${clampedP1} → P${clampedP2}${p1DateLabel && p2DateLabel ? ` · ${p1DateLabel} → ${p2DateLabel}` : ''})`}
                                            </span>
                                            <span className="text-[9px] font-bold text-neutral-400 uppercase shrink-0">
                                                {showPeriodRange ? 'Hide' : 'Inspect'}
                                            </span>
                                        </button>

                                        {showPeriodRange && (
                                            <div className="mt-2 space-y-2 bg-neutral-900/60 rounded-lg p-2 border border-neutral-700/50">
                                                {/* Row 1: Dates/P1-P2 Toggle + Full-width Year Cycle Pills */}
                                                <div className="flex items-center gap-1.5 w-full">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPeriodRangeMode(m => m === 'period' ? 'date' : 'period')}
                                                        className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[9px] font-bold text-primary-400 hover:text-white uppercase transition-colors shrink-0"
                                                        title="Switch between Period numbers (P1/P2) and Dates"
                                                    >
                                                        {periodRangeMode === 'period' ? 'Dates' : 'P1/P2'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => selectRangeYear(activeRangeYear - 1)}
                                                        disabled={totalRangeYears <= 1}
                                                        className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
                                                        title="Previous year (wraps to last year)"
                                                    >
                                                        <ChevronLeft size={12} />
                                                    </button>
                                                    <div className="flex-1 flex items-center gap-1 overflow-x-auto scrollbar-hide min-w-0">
                                                        {Array.from({ length: totalRangeYears }, (_, idx) => idx + 1).map(yr => (
                                                            <button
                                                                key={yr}
                                                                ref={(el) => { yearPillRefs.current[yr] = el; }}
                                                                type="button"
                                                                onClick={() => selectRangeYear(yr)}
                                                                className={`px-2 py-1 rounded border text-[9px] font-bold uppercase whitespace-nowrap transition-colors shrink-0 ${
                                                                    activeRangeYear === yr
                                                                        ? 'bg-primary-600/25 border-primary-500/60 text-primary-300'
                                                                        : 'bg-neutral-900 border-neutral-700 text-neutral-400 hover:text-white hover:bg-neutral-800'
                                                                }`}
                                                                title={`Select full Year ${yr}`}
                                                            >
                                                                Yr {yr}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => selectRangeYear(activeRangeYear + 1)}
                                                        disabled={totalRangeYears <= 1}
                                                        className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
                                                        title="Next year (wraps to Year 1)"
                                                    >
                                                        <ChevronRight size={12} />
                                                    </button>
                                                </div>

                                                {/* Row 2: Full-width P1/P2 or Date Range Selector */}
                                                <div className="flex items-center gap-1.5 w-full">
                                                    <button
                                                        type="button"
                                                        onClick={() => shiftPeriodRange(-1)}
                                                        disabled={clampedP1 <= 1}
                                                        className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
                                                        title="Previous period range"
                                                    >
                                                        <ChevronLeft size={12} />
                                                    </button>
                                                    {periodRangeMode === 'period' ? (
                                                        <div className="flex-1 flex items-center justify-center gap-1.5 min-w-0">
                                                            <span className="text-[9px] font-bold text-neutral-500 uppercase">P1</span>
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                max={maxPeriod}
                                                                value={periodFrom}
                                                                onChange={(e) => setPeriodFrom(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                                                                className="flex-1 max-w-[80px] bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-white text-center focus:outline-none focus:border-primary-500"
                                                            />
                                                            <span className="text-[10px] text-neutral-500">→</span>
                                                            <span className="text-[9px] font-bold text-neutral-500 uppercase">P2</span>
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                max={maxPeriod}
                                                                value={periodTo}
                                                                onChange={(e) => setPeriodTo(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                                                                className="flex-1 max-w-[80px] bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-white text-center focus:outline-none focus:border-primary-500"
                                                            />
                                                        </div>
                                                    ) : (
                                                        <div className="flex-1 flex items-center gap-1.5 min-w-0">
                                                            <select
                                                                value={clampedP1}
                                                                onChange={(e) => {
                                                                    const nextP1 = parseInt(e.target.value, 10);
                                                                    setPeriodFrom(nextP1);
                                                                    if (nextP1 > clampedP2) setPeriodTo(nextP1);
                                                                }}
                                                                className="flex-1 min-w-0 bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-white focus:outline-none focus:border-primary-500"
                                                            >
                                                                {schedule.map(row => (
                                                                    <option key={`p1-${row.month}`} value={row.month}>
                                                                        {row.date || `P${row.month}`}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <span className="text-[10px] text-neutral-500 shrink-0">→</span>
                                                            <select
                                                                value={clampedP2}
                                                                onChange={(e) => {
                                                                    const nextP2 = parseInt(e.target.value, 10);
                                                                    setPeriodTo(nextP2);
                                                                    if (nextP2 < clampedP1) setPeriodFrom(nextP2);
                                                                }}
                                                                className="flex-1 min-w-0 bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-[10px] font-mono text-white focus:outline-none focus:border-primary-500"
                                                            >
                                                                {schedule.map(row => (
                                                                    <option key={`p2-${row.month}`} value={row.month}>
                                                                        {row.date || `P${row.month}`}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => shiftPeriodRange(1)}
                                                        disabled={clampedP2 >= maxPeriod}
                                                        className="p-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
                                                        title="Next period range"
                                                    >
                                                        <ChevronRight size={12} />
                                                    </button>
                                                </div>

                                                <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-neutral-800 text-left">
                                                    <div className="bg-neutral-950/60 rounded p-1.5">
                                                        <div className="flex justify-between items-center">
                                                            <p className="text-[8px] font-bold text-neutral-500 uppercase">Balance (P{clampedP2})</p>
                                                            <button onClick={(e) => copyToClipboard(amountToWords(rangeEndingBalance), e.currentTarget)} className="opacity-40 hover:opacity-100 text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={8} /></button>
                                                        </div>
                                                        <p className="text-[11px] font-bold text-rose-400 font-mono mt-0.5 truncate">{formatCurrency(rangeEndingBalance)}</p>
                                                    </div>
                                                    <div className="bg-neutral-950/60 rounded p-1.5">
                                                        <div className="flex justify-between items-center">
                                                            <p className="text-[8px] font-bold text-neutral-500 uppercase">Principal</p>
                                                            <button onClick={(e) => copyToClipboard(amountToWords(rangePrincipalPaid), e.currentTarget)} className="opacity-40 hover:opacity-100 text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={8} /></button>
                                                        </div>
                                                        <p className="text-[11px] font-bold text-emerald-400 font-mono mt-0.5 truncate">{formatCurrency(rangePrincipalPaid)}</p>
                                                    </div>
                                                    <div className="bg-neutral-950/60 rounded p-1.5">
                                                        <div className="flex justify-between items-center">
                                                            <p className="text-[8px] font-bold text-neutral-500 uppercase">Interest</p>
                                                            <button onClick={(e) => copyToClipboard(amountToWords(rangeInterestPaid), e.currentTarget)} className="opacity-40 hover:opacity-100 text-neutral-500 hover:text-white" title="Copy in Words"><Copy size={8} /></button>
                                                        </div>
                                                        <p className="text-[11px] font-bold text-cyan-400 font-mono mt-0.5 truncate">{formatCurrency(rangeInterestPaid)}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            ) : (
                                <div className="mt-2 h-[140px] shrink-0">
                                    <AwaitingCalculation Icon={DollarSign} />
                                </div>
                            )}
                        </div>

                        <div className="flex gap-1.5 mt-1.5 pt-1 shrink-0">
                            <button
                                onClick={() => setResult(null)}
                                className="w-[12%] bg-neutral-800 border border-neutral-700 text-neutral-400 font-bold text-xs py-2.5 rounded-xl active:scale-[0.98] transition-all hover:bg-neutral-700 hover:text-white hover:border-neutral-600 flex items-center justify-center gap-1 uppercase tracking-wider"
                                title="Clear all values"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                                onClick={toggleHelp}
                                className="bg-neutral-800 border border-neutral-700 text-neutral-400 font-bold text-sm px-2 rounded-xl active:scale-[0.98] transition-all hover:bg-neutral-700 hover:text-white hover:border-neutral-600 flex items-center justify-center"
                                title="Help Guide"
                            >
                                <HelpCircle className="w-4 h-4" />
                            </button>
                            <button
                                onClick={toggleSettings}
                                className="bg-neutral-800 border border-neutral-700 text-neutral-400 font-bold text-sm px-2 rounded-xl active:scale-[0.98] transition-all hover:bg-neutral-700 hover:text-white hover:border-neutral-600 flex items-center justify-center"
                                title="Settings"
                            >
                                <Settings className="w-4 h-4" />
                            </button>
                            <button onClick={handleCalculate} className="flex-1 bg-gradient-to-r from-primary-600 to-primary-500 text-neutral-900 font-black text-base py-2.5 rounded-xl shadow-lg shadow-primary-900/20 active:scale-[0.98] transition-all hover:brightness-110 flex items-center justify-center gap-2 uppercase tracking-widest">
                                <CalculateIcon className="w-5 h-5" /> Calculate
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="absolute inset-y-0 -left-2 -right-2 bg-[#1a1a1a] rounded-2xl border border-neutral-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200 z-50 shadow-2xl flex flex-col">
                        <div className="p-2 border-b border-neutral-800 flex justify-between items-center bg-neutral-900">
                            <h3 className="font-bold text-xs text-white uppercase tracking-wider">Amortization</h3>
                            <div className="flex items-center gap-1">
                                <button onClick={downloadCSV} className="p-1 hover:bg-neutral-700 rounded-lg transition-colors text-neutral-400 hover:text-cyan-500" title="Export CSV"><Download size={16} /></button>
                                <button onClick={downloadExcel} className="p-1 hover:bg-neutral-700 rounded-lg transition-colors text-neutral-400 hover:text-green-500" title="Export Excel"><FileSpreadsheet size={16} /></button>
                                <button onClick={downloadPDF} className="p-1 hover:bg-neutral-700 rounded-lg transition-colors text-neutral-400 hover:text-red-500" title="Export PDF"><FileText size={16} /></button>
                                <div className="w-px h-4 bg-neutral-700 mx-1" />
                                <button onClick={() => setShowSchedule(false)} className="p-1 hover:bg-neutral-700 rounded-full transition-colors"><X size={16} className="text-neutral-500" /></button>
                            </div>
                        </div>
                        <div className="flex-1 overflow-auto scrollbar-hide">
                            <table className={`w-full text-left ${hasExtraPayment ? 'text-[11px]' : 'text-xs'}`}>
                                <thead className="sticky top-0 bg-[#1a1a1a] text-neutral-500 font-bold uppercase tracking-wider z-10">
                                    <tr>
                                        <th className="px-1 py-2">Date (Period)</th>
                                        <th className="px-1 py-2 text-right">Interest</th>
                                        <th className="px-1 py-2 text-right">Principal</th>
                                        {hasExtraPayment && <th className="px-1 py-2 text-right text-cyan-500">Extra</th>}
                                        <th className="px-1 py-2 text-right">Balance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-800/50 text-neutral-300">
                                    {schedule.map((row) => (
                                        <tr key={row.month} className={`hover:bg-neutral-800/30 transition-colors ${row.month <= usedPayments ? 'opacity-50' : ''}`}>
                                            <td className="px-1 py-2 font-mono text-neutral-400 whitespace-nowrap">
                                                {row.date && <span className="text-white font-bold mr-1">{row.date}</span>}
                                                <span className="text-neutral-600">({row.month})</span>
                                            </td>
                                            <td className="px-1 py-2 font-mono text-right text-neutral-400">{row.interest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            <td className="px-1 py-2 font-mono text-right text-neutral-400">{(hasExtraPayment ? row.regularPrincipal : row.principal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            {hasExtraPayment && (
                                                <td className="px-1 py-2 font-mono text-right text-cyan-400">{row.extraPrincipal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            )}
                                            <td className="px-1 py-2 font-mono text-emerald-500 font-bold text-right">{row.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* History Overlay */}
            <HistoryOverlay
                isOpen={showHistory}
                onClose={() => setShowHistory(false)}
                module="Loan"
                title="Loan"
            />
        </div>
    );
};

export default LoanCalculator;
