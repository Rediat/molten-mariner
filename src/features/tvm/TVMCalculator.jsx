import React, { useState, useCallback, useRef } from 'react';
import { useInputFocus } from '../../hooks/useInputFocus';
import { calculateTVM } from '../../utils/financial-utils';
import { useHistory } from '../../context/HistoryContext';
import { Settings2, Info, HelpCircle, Trash2, Settings, History, X, Calculator } from 'lucide-react';
import FormattedNumberInput from '../../components/FormattedNumberInput';
import { CalculateIcon } from '../../components/Icons';
import HistoryOverlay from '../../components/HistoryOverlay';
import AwaitingCalculation from '../../components/AwaitingCalculation';

// Constants
const FREQUENCIES = [
    { label: 'Annually (1)', value: 1 },
    { label: 'Semi-Annually (2)', value: 2 },
    { label: 'Quarterly (4)', value: 4 },
    { label: 'Monthly (12)', value: 12 },
    { label: 'Semi-Monthly (24)', value: 24 },
    { label: 'Bi-Weekly (26)', value: 26 },
    { label: 'Weekly (52)', value: 52 },
    { label: 'Daily (365)', value: 365 },
];

const COMPOUNDING_FREQUENCIES = [
    ...FREQUENCIES,
    { label: 'Continuous (e)', value: 'CONTINUOUS' },
];

const DEFAULT_VALUES = {
    n: 360,
    i: 6.975,
    pv: -3000000,
    pmt: 0,
    fv: 0,
    deductionPercent: 10,
    inflationPercent: 15
};

const calcTVMFactors = (rate, n, isBeginMode, interestType = 'COMPOUND') => {
    const type = isBeginMode ? 1 : 0;
    if (interestType === 'SIMPLE') {
        const termPV = -rate * n;
        const termPMT = isBeginMode ? -rate * n * (n + 1) / 2 : -rate * n * (n - 1) / 2;
        return { termPV, termPMT };
    } else {
        const pow = Math.pow(1 + rate, n);

        let fvFactorPmt = 0;
        if (Math.abs(rate) < 1e-9) {
            fvFactorPmt = -n;
        } else {
            fvFactorPmt = -((pow - 1) / rate) * (type ? (1 + rate) : 1);
        }

        return {
            termPV: 1 - pow,
            termPMT: n + fvFactorPmt
        };
    }
};



const TVMCalculator = ({ toggleHelp, toggleSettings }) => {
    const { addToHistory } = useHistory();

    // Core state
    const [mode, setMode] = useState('END');
    const [target, setTarget] = useState('fv');
    const [frequency, setFrequency] = useState(12);
    const [compoundingFrequency, setCompoundingFrequency] = useState(12);
    const [isCompoundingManuallySet, setIsCompoundingManuallySet] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [nMode, setNMode] = useState('YEARS');
    const [interestType, setInterestType] = useState('COMPOUND');
    const [showExplanation, setShowExplanation] = useState(false);

    const [values, setValues] = useState(DEFAULT_VALUES);
    const [calculatedValue, setCalculatedValue] = useState(null);
    const [totalInterest, setTotalInterest] = useState(0);
    const [showHistory, setShowHistory] = useState(false);
    const [tiMode, setTiMode] = useState('GROSS');
    const [rateType, setRateType] = useState('APR'); // 'APR' | 'EAR'
    const [adjustmentMode, setAdjustmentMode] = useState('deduction'); // 'deduction' | 'inflation'
    const [deductionTiming, setDeductionTiming] = useState('compounding'); // 'compounding' | 'maturity'

    // Refs for each input field to support focusing after "Clear on Label"
    const inputRefs = {
        n: useRef(null),
        i: useRef(null),
        pv: useRef(null),
        pmt: useRef(null),
        fv: useRef(null),
        totalInterest: useRef(null),
        deductionPercent: useRef(null),
    };

    const clearResults = useCallback(() => {
        setCalculatedValue(null);
    }, []);

    const focusN = useInputFocus((val) => setValues(prev => ({ ...prev, n: val })), inputRefs.n, clearResults);
    const focusI = useInputFocus((val) => setValues(prev => ({ ...prev, i: val })), inputRefs.i, clearResults);
    const focusPV = useInputFocus((val) => setValues(prev => ({ ...prev, pv: val })), inputRefs.pv, clearResults);
    const focusPMT = useInputFocus((val) => setValues(prev => ({ ...prev, pmt: val })), inputRefs.pmt, clearResults);
    const focusFV = useInputFocus((val) => setValues(prev => ({ ...prev, fv: val })), inputRefs.fv, clearResults);
    const focusTI = useInputFocus(setTotalInterest, inputRefs.totalInterest, clearResults);
    const focusDP = useInputFocus((val) => setValues(prev => ({
        ...prev,
        [adjustmentMode === 'inflation' ? 'inflationPercent' : 'deductionPercent']: val
    })), inputRefs.deductionPercent, clearResults);

    const focusHandlers = {
        n: focusN,
        i: focusI,
        pv: focusPV,
        pmt: focusPMT,
        fv: focusFV,
        totalInterest: focusTI,
        deductionPercent: focusDP
    };

    // Determine effective sign for TI based on context
    const getEffectiveTI = (ti, calcValues, targetField) => {
        let effectiveTI = ti || 0;
        const pv = calcValues.pv || 0;
        const pmt = calcValues.pmt || 0;

        if (targetField !== 'pv' && targetField !== 'pmt') {
            if (pv > 0 && effectiveTI > 0) effectiveTI = -effectiveTI;
        } else if (pmt < 0 && effectiveTI > 0) {
            effectiveTI = -effectiveTI;
        }
        return effectiveTI;
    };

    const earToApr = (earPct, cy) => {
        if (interestType === 'SIMPLE' || !cy) return earPct;
        const ear = earPct / 100;
        if (ear <= -1) return earPct;
        if (cy === 'CONTINUOUS') return Math.log(1 + ear) * 100;
        if (cy <= 0) return earPct;
        return cy * (Math.pow(1 + ear, 1 / cy) - 1) * 100;
    };

    const aprToEar = (aprPct, cy) => {
        if (interestType === 'SIMPLE' || !cy) return aprPct;
        if (cy === 'CONTINUOUS') return (Math.exp(aprPct / 100) - 1) * 100;
        if (cy <= 0) return aprPct;
        return (Math.pow(1 + (aprPct / 100) / cy, cy) - 1) * 100;
    };

    const toNominalApr = (inputRate, cy) => (rateType === 'EAR' ? earToApr(inputRate, cy) : inputRate);
    const fromNominalApr = (aprRate, cy) => (rateType === 'EAR' ? aprToEar(aprRate, cy) : aprRate);

    // Solve for PV or PMT using TI constraint
    const solveWithTIConstraint = (targetField, calcValues, effectiveTI, effectiveCY, currentTiMode = tiMode) => {
        const taxRate = calcValues.deductionPercent || 0;
        const rate = toNominalApr(calcValues.i || 0, effectiveCY);
        const netRate = rate * (1 - taxRate / 100);
        const effectiveRate = (currentTiMode === 'NET' && taxRate > 0 && deductionTiming === 'compounding') ? netRate : rate;
        const n = calcValues.n || 0;
        const pmt = calcValues.pmt || 0;
        const pv = calcValues.pv || 0;

        const rPeriodic = effectiveCY === 'CONTINUOUS'
            ? Math.exp((effectiveRate / 100) / frequency) - 1
            : (effectiveRate / 100) / effectiveCY;
        const { termPV, termPMT } = calcTVMFactors(rPeriodic, n, mode === 'BEGIN', interestType);

        const ti = (currentTiMode === 'NET' && taxRate < 100 && deductionTiming === 'maturity')
            ? effectiveTI / (1 - taxRate / 100)
            : effectiveTI;

        if (targetField === 'pv') {
            if (Math.abs(termPV) > 1e-9) {
                return (ti - pmt * termPMT) / termPV;
            }
            return 0;
        }

        if (targetField === 'pmt') {
            let adjustedTI = ti;
            if (pv > 0 && adjustedTI > 0) adjustedTI = -adjustedTI;
            if (Math.abs(termPMT) > 1e-9) {
                return (adjustedTI - pv * termPV) / termPMT;
            }
            return 0;
        }

        return null;
    };

    const handleCalculate = () => {
        try {
            const effectiveCY = showAdvanced ? compoundingFrequency : frequency;
            let result;
            let calcValues = { ...values };
            const useTIConstraint = totalInterest !== null && totalInterest !== undefined && totalInterest !== 0 && target !== 'totalInterest';

            const taxRate = adjustmentMode === 'deduction' ? (values.deductionPercent || 0) : 0;
            if (useTIConstraint) {
                const effectiveTI = getEffectiveTI(totalInterest, calcValues, target);
                const grossTI = (tiMode === 'NET' && taxRate < 100) ? effectiveTI / (1 - taxRate / 100) : effectiveTI;

                if (target === 'pv' || target === 'pmt') {
                    result = solveWithTIConstraint(target, calcValues, effectiveTI, effectiveCY);
                    calcValues[target] = result;
                    calcValues.fv = grossTI - (calcValues.pv || 0) - (calcValues.pmt || 0) * (calcValues.n || 0);
                } else if (target === 'fv') {
                    const adjustedTI = (calcValues.pv || 0) > 0 && grossTI > 0 ? -grossTI : grossTI;
                    result = adjustedTI - (calcValues.pv || 0) - (calcValues.pmt || 0) * (calcValues.n || 0);
                    calcValues.fv = result;
                } else {
                    // Target is I or N
                    const adjustedTI = (calcValues.pv || 0) > 0 && grossTI > 0 ? -grossTI : grossTI;

                    if (Math.abs(calcValues.fv || 0) < 0.01 && (calcValues.n || 0) !== 0) {
                        calcValues.pmt = (adjustedTI - (calcValues.pv || 0) - (calcValues.fv || 0)) / calcValues.n;
                        setValues(prev => ({ ...prev, pmt: parseFloat(calcValues.pmt.toFixed(2)) }));
                    } else { 
                        calcValues.fv = adjustedTI - (calcValues.pv || 0) - (calcValues.pmt || 0) * (calcValues.n || 0);
                        setValues(prev => ({ ...prev, fv: parseFloat(calcValues.fv.toFixed(2)) }));
                    }
                    // Sanitize for calculateTVM
                    const sanitized = {
                        n: calcValues.n || 0,
                        i: toNominalApr(calcValues.i || 0, effectiveCY),
                        pv: calcValues.pv || 0,
                        pmt: calcValues.pmt || 0,
                        fv: calcValues.fv || 0
                    };
                    result = calculateTVM(target, sanitized, mode, frequency, interestType, effectiveCY);
                    if (target === 'i' && typeof result === 'number' && !isNaN(result)) {
                        result = fromNominalApr(result, effectiveCY);
                    }
                }
            } else if (target === 'totalInterest') {
                // Calculate PMT first if needed
                if (Math.abs(calcValues.pmt || 0) < 0.01) {
                    const sanitized = {
                        n: calcValues.n || 0,
                        i: toNominalApr(calcValues.i || 0, effectiveCY),
                        pv: calcValues.pv || 0,
                        pmt: calcValues.pmt || 0,
                        fv: calcValues.fv || 0
                    };
                    calcValues.pmt = calculateTVM('pmt', sanitized, mode, frequency, interestType, effectiveCY);
                    setValues(prev => ({ ...prev, pmt: parseFloat(calcValues.pmt.toFixed(2)) }));
                }
                const grossInterestResult = (calcValues.pv || 0) + (calcValues.pmt || 0) * (calcValues.n || 0) + (calcValues.fv || 0);
                if (tiMode === 'NET' && taxRate > 0) {
                    if (deductionTiming === 'maturity') {
                        result = grossInterestResult * (1 - taxRate / 100);
                    } else {
                        const netRate = toNominalApr(calcValues.i || 0, effectiveCY) * (1 - taxRate / 100);
                        const netFvVal = calculateTVM('fv', {
                            n: calcValues.n || 0,
                            i: netRate,
                            pv: calcValues.pv || 0,
                            pmt: calcValues.pmt || 0,
                            fv: 0
                        }, mode, frequency, interestType, effectiveCY);
                        result = (calcValues.pv || 0) + (calcValues.pmt || 0) * (calcValues.n || 0) + netFvVal;
                    }
                } else {
                    result = grossInterestResult;
                }
            } else {
                const sanitized = {
                    n: calcValues.n || 0,
                    i: toNominalApr(calcValues.i || 0, effectiveCY),
                    pv: calcValues.pv || 0,
                    pmt: calcValues.pmt || 0,
                    fv: calcValues.fv || 0
                };
                result = calculateTVM(target, sanitized, mode, frequency, interestType, effectiveCY);
                if (target === 'i' && typeof result === 'number' && !isNaN(result)) {
                    result = fromNominalApr(result, effectiveCY);
                }
            }

            // Update state
            if (result === 'INVALID_SIGN' || result === 'Error' || (typeof result === 'number' && isNaN(result))) {
                setCalculatedValue(result);
                return;
            }

            setCalculatedValue(result);

            if (target === 'totalInterest') {
                setTotalInterest(result);
                addToHistory('TVM', { ...calcValues, mode, target: 'TI', frequency, compoundingFrequency: effectiveCY, interestType, deductionTiming },
                    { pmt: calcValues.pmt, totalInterest: result });
            } else {
                const finalValues = { ...calcValues, [target]: result };
                const grossInterestVal = (finalValues.pv || 0) + (finalValues.pmt || 0) * (finalValues.n || 0) + (finalValues.fv || 0);
                let netInterestVal = grossInterestVal;
                if (taxRate > 0) {
                    if (deductionTiming === 'maturity') {
                        netInterestVal = grossInterestVal * (1 - taxRate / 100);
                    } else {
                        const netRate = toNominalApr(finalValues.i || 0, effectiveCY) * (1 - taxRate / 100);
                        const netFvVal = calculateTVM('fv', {
                            n: calcValues.n || 0,
                            i: netRate,
                            pv: calcValues.pv || 0,
                            pmt: calcValues.pmt || 0,
                            fv: 0
                        }, mode, frequency, interestType, effectiveCY);
                        if (typeof netFvVal === 'number' && !isNaN(netFvVal)) {
                            netInterestVal = (calcValues.pv || 0) + (calcValues.pmt || 0) * (calcValues.n || 0) + netFvVal;
                        }
                    }
                }

                let interestToStore;
                if (useTIConstraint) {
                    // User explicitly provided totalInterest; keep user's input intact
                    interestToStore = totalInterest;
                } else {
                    interestToStore = tiMode === 'NET' ? netInterestVal : grossInterestVal;
                    setTotalInterest(interestToStore);
                }

                setValues(prev => {
                    const nextValues = { ...prev, [target]: parseFloat(result.toFixed(6)) };
                    if (useTIConstraint && (target === 'pv' || target === 'pmt' || target === 'i' || target === 'n')) {
                        if (calcValues.fv !== undefined && calcValues.fv !== null) {
                            nextValues.fv = parseFloat((finalValues.fv || 0).toFixed(6));
                        }
                    }
                    return nextValues;
                });
                addToHistory('TVM', { ...calcValues, mode, target, frequency, compoundingFrequency: effectiveCY, interestType, deductionTiming },
                    { [target]: result, totalInterest: interestToStore });
            }
        } catch (error) {
            setCalculatedValue("Error");
        }
    };

    const handleChange = (field, val) => {
        const cleanVal = typeof val === 'string' ? val.replace(/,/g, '') : val;
        // Allow null for empty strings during editing
        let numericVal = cleanVal === '' ? null : parseFloat(cleanVal);
        if (numericVal !== null && isNaN(numericVal)) numericVal = 0;

        if (numericVal !== null && field === 'n' && nMode === 'YEARS') {
            numericVal *= frequency;
        }

        setValues(prev => ({ ...prev, [field]: numericVal }));
        if (field !== target) setCalculatedValue(null);
    };

    const handleInterestInput = (val) => {
        const cleanVal = typeof val === 'string' ? val.replace(/,/g, '') : val;
        // Allow null for empty strings during editing
        const newInterest = (cleanVal === '' || cleanVal === '-') ? null : parseFloat(cleanVal);
        setTotalInterest(newInterest);
        setCalculatedValue(null);
    };

    const toggleTiMode = () => {
        const taxRate = values.deductionPercent || 0;
        const effectiveCY = showAdvanced ? compoundingFrequency : frequency;
        setTiMode(prevMode => {
            if (prevMode === 'GROSS') {
                // Convert Gross to Net Interest
                if (taxRate > 0) {
                    if (deductionTiming === 'maturity') {
                        const grossVal = (grossValues.pv || 0) + (grossValues.pmt || 0) * (grossValues.n || 0) + grossValues.fv;
                        setTotalInterest(parseFloat((grossVal * (1 - taxRate / 100)).toFixed(2)));
                    } else {
                        const netRate = (values.i || 0) * (1 - taxRate / 100);
                        const netFvVal = calculateTVM('fv', {
                            n: values.n || 0,
                            i: netRate,
                            pv: values.pv || 0,
                            pmt: values.pmt || 0,
                            fv: 0
                        }, mode, frequency, interestType, effectiveCY);
                        const newNet = (values.pv || 0) + (values.pmt || 0) * (values.n || 0) + netFvVal;
                        setTotalInterest(parseFloat(newNet.toFixed(2)));
                    }
                }
                return 'NET';
            } else {
                // Convert Net to Gross Interest
                const grossVal = (grossValues.pv || 0) + (grossValues.pmt || 0) * (grossValues.n || 0) + grossValues.fv;
                setTotalInterest(parseFloat(grossVal.toFixed(2)));
                return 'GROSS';
            }
        });
        setCalculatedValue(null);
    };

    const handleFrequencyChange = (newFreq) => {
        if (nMode === 'YEARS') {
            const currentYears = values.n / frequency;
            setValues(prev => ({ ...prev, n: currentYears * newFreq }));
        }
        setFrequency(newFreq);
        if (!showAdvanced || !isCompoundingManuallySet) {
            setCompoundingFrequency(newFreq);
        }
    };

    // Calculate Total PMT - when PV and PMT have different signs, use only PMT × N
    const pv = values.pv || 0;
    const pmt = values.pmt || 0;
    const n = values.n || 0;
    const pvPmtDifferentSigns = (pv > 0 && pmt < 0) || (pv < 0 && pmt > 0);
    const totalPMT = pvPmtDifferentSigns ? (pmt * n) : (pv + (pmt * n));

    // Tax Deduction / Inflation Calculations
    const taxRate = adjustmentMode === 'deduction' ? (values.deductionPercent || 0) : 0;
    const inflRate = adjustmentMode === 'inflation' ? Math.max(0, values.inflationPercent || 0) : 0;

    // Build unified gross values incorporating the solved target value
    const grossValues = {
        n: values.n || 0,
        i: values.i || 0,
        pv: values.pv || 0,
        pmt: values.pmt || 0,
        fv: values.fv || 0
    };
    if (calculatedValue !== null && typeof calculatedValue === 'number') {
        grossValues[target] = calculatedValue;
    }

    const currentFV = grossValues.fv;
    const grossInterest = (grossValues.pv || 0) + (grossValues.pmt || 0) * (grossValues.n || 0) + currentFV;

    // Inflation (Real Value) Calculations
    const termYears = frequency > 0 ? (grossValues.n || 0) / frequency : 0;
    const inflFactor = inflRate > 0 ? Math.pow(1 + inflRate / 100, termYears) : 1;
    const realFV = inflFactor > 0 ? currentFV / inflFactor : currentFV;
    const purchasingPowerLoss = Math.abs(currentFV) - Math.abs(realFV);
    const realAnnualRate = inflRate > 0
        ? (((1 + (grossValues.i || 0) / 100) / (1 + inflRate / 100)) - 1) * 100
        : (grossValues.i || 0);

    const effectiveCY = showAdvanced ? compoundingFrequency : frequency;
    const nominalAprForCalc = toNominalApr(grossValues.i || 0, effectiveCY);
    const netRate = nominalAprForCalc * (1 - taxRate / 100);

    let netFV = currentFV;
    let netInterest = grossInterest;
    let taxAmount = 0;

    if (taxRate > 0) {
        if (deductionTiming === 'maturity') {
            taxAmount = Math.max(0, grossInterest * (taxRate / 100));
            netInterest = grossInterest - taxAmount;
            netFV = currentFV > 0 ? (currentFV - taxAmount) : (currentFV + taxAmount);
        } else {
            // Compound using after-tax net rate (tax deducted during compounding)
            const rawNetFV = calculateTVM('fv', {
                n: grossValues.n || 0,
                i: netRate,
                pv: grossValues.pv || 0,
                pmt: grossValues.pmt || 0,
                fv: 0
            }, mode, frequency, interestType, effectiveCY);

            if (typeof rawNetFV === 'number' && !isNaN(rawNetFV)) {
                netFV = rawNetFV;
                const netInterestCalc = (grossValues.pv || 0) + (grossValues.pmt || 0) * (grossValues.n || 0) + netFV;
                netInterest = netInterestCalc;
                
                // Total tax paid during the compounding process:
                // Since net = gross * (1 - taxRate/100), tax = net * (taxRate / (100 - taxRate))
                if (taxRate < 100) {
                    taxAmount = Math.max(0, netInterest * (taxRate / (100 - taxRate)));
                }
            }
        }
    }

    let finalGrossInterest = grossInterest;
    if (totalInterest !== null && totalInterest !== undefined && totalInterest !== 0) {
        if (tiMode === 'NET') {
            netInterest = totalInterest;
            if (taxRate < 100) {
                taxAmount = Math.max(0, netInterest * (taxRate / (100 - taxRate)));
                finalGrossInterest = netInterest + taxAmount;
            }
        } else {
            finalGrossInterest = totalInterest;
        }
    }

    const getDisplayValue = (field) => {
        if (field === 'n' && nMode === 'YEARS') {
            return values.n === null ? null : values.n / frequency;
        }
        if (field === 'totalInterest') return totalInterest;
        if (field === 'totalPMT') return totalPMT;
        if (field === 'deductionPercent') {
            return adjustmentMode === 'inflation' ? values.inflationPercent : values.deductionPercent;
        }
        return values[field];
    };

    const isFieldNegative = (fieldId) => {
        const val = getDisplayValue(fieldId);
        if (val === null || val === undefined) return false;
        return val < 0 || Object.is(val, -0);
    };

    const handleSignToggle = (fieldId, targetSign) => {
        if (inputRefs[fieldId]?.current) {
            inputRefs[fieldId].current.blur();
        }

        setValues(prev => {
            const current = prev[fieldId];
            const num = (current === null || current === undefined || isNaN(current)) ? 0 : current;
            const isCurrentNeg = num < 0 || Object.is(num, -0);

            let shouldBeNegative;
            if (targetSign === '+') {
                shouldBeNegative = isCurrentNeg ? false : true;
            } else if (targetSign === '-') {
                shouldBeNegative = isCurrentNeg ? false : true;
            } else {
                shouldBeNegative = !isCurrentNeg;
            }

            if (targetSign === '+' && isCurrentNeg) shouldBeNegative = false;
            else if (targetSign === '-' && !isCurrentNeg) shouldBeNegative = true;

            const next = num === 0 ? (shouldBeNegative ? -0 : 0) : (shouldBeNegative ? -Math.abs(num) : Math.abs(num));
            return { ...prev, [fieldId]: next };
        });

        if (target === fieldId && calculatedValue !== null && typeof calculatedValue === 'number') {
            setCalculatedValue(prev => -prev);
        } else if (target !== fieldId) {
            setCalculatedValue(null);
        }
    };

    // Field definitions
    const fields = [
        { id: 'n', label: nMode === 'YEARS' ? 'Years' : 'Periods', sub: nMode === 'YEARS' ? 'N / Frequency' : 'Total Periods', hasNToggle: true },
        { id: 'i', label: 'I/Y', sub: rateType === 'EAR' ? 'Effective %' : 'Annual %', hasRateToggle: true },
        { id: 'pv', label: 'PV', sub: 'Present Value' },
        { id: 'pmt', label: 'PMT', sub: 'Payment Amount' },
        { id: 'fv', label: 'FV', sub: 'Future Value' },
        {
            id: 'deductionPercent',
            label: adjustmentMode === 'inflation' ? 'Inflation %' : 'Deduction %',
            sub: adjustmentMode === 'inflation'
                ? 'Annual Inflation Rate'
                : (deductionTiming === 'maturity' ? 'Deducted at Maturity' : 'Each Compounding Period')
        },
        { id: 'totalInterest', label: tiMode === 'GROSS' ? 'Gross Interest' : 'Net Interest', sub: 'Total Interest' }
    ];

    const renderField = (field, isHalfRow = false) => {
        if (!field) return null;
        return (
            <div key={field.id} className={`group relative bg-neutral-800/40 rounded-xl p-3 transition-all duration-300 border ${field.isReadOnly ? 'border-neutral-700/50 bg-neutral-900/30' : target === field.id ? 'border-primary-500/50 ring-1 ring-primary-500/10 bg-neutral-800/60' : 'border-transparent hover:border-neutral-700'} ${isHalfRow ? 'flex-1 min-w-0' : ''}`}>
                <div className={`flex justify-between items-center ${isHalfRow ? 'gap-2' : 'gap-4'}`}>
                    <div className="flex flex-col items-start text-left min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <label
                                onClick={() => !field.isReadOnly && focusHandlers[field.id]?.()}
                                className={`text-sm font-bold transition-colors ${field.isReadOnly ? 'text-neutral-500' : 'cursor-pointer hover:text-white'} ${!field.isReadOnly && target === field.id ? 'text-primary-400' : 'text-neutral-300'} whitespace-nowrap`}
                                title={!field.isReadOnly ? "Click to Clear" : ""}
                            >
                                {field.label}
                            </label>
                            {field.hasNToggle && (
                                <button
                                    onClick={() => setNMode(m => m === 'YEARS' ? 'PERIODS' : 'YEARS')}
                                    className={`bg-neutral-900 border border-neutral-700 rounded px-1.5 py-0.5 font-bold text-neutral-400 hover:text-white uppercase tracking-wider ${isHalfRow ? 'text-[8px]' : 'text-[9px]'}`}
                                >
                                    {nMode === 'YEARS' ? (isHalfRow ? 'Years' : 'In Years') : (isHalfRow ? 'Periods' : 'In Periods')}
                                </button>
                            )}
                            {field.hasRateToggle && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setRateType(t => t === 'APR' ? 'EAR' : 'APR');
                                        setCalculatedValue(null);
                                    }}
                                    className={`bg-neutral-900 border border-neutral-700 rounded px-1.5 py-0.5 font-bold text-neutral-400 hover:text-white uppercase tracking-wider ${isHalfRow ? 'text-[8px]' : 'text-[9px]'}`}
                                    title="Toggle between Nominal APR and Effective Annual Rate (EAR)"
                                >
                                    {rateType}
                                </button>
                            )}
                            {(field.id === 'pv' || field.id === 'pmt') && (
                                <div className={`flex bg-neutral-900/60 rounded-md p-0.5 ring-1 ring-neutral-700/50 transition-opacity ${target === field.id && calculatedValue === null ? 'opacity-40 pointer-events-none' : ''}`}>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleSignToggle(field.id, '+');
                                        }}
                                        className={`px-1.5 py-0.5 text-[8px] font-bold rounded-sm transition-all ${
                                            !isFieldNegative(field.id)
                                                ? 'bg-amber-500 text-neutral-900 shadow-sm'
                                                : 'text-neutral-500 hover:text-neutral-300'
                                        }`}
                                        title={`Set ${field.label} Positive (+)`}
                                    >
                                        +
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleSignToggle(field.id, '-');
                                        }}
                                        className={`px-1.5 py-0.5 text-[8px] font-bold rounded-sm transition-all ${
                                            isFieldNegative(field.id)
                                                ? 'bg-amber-500 text-neutral-900 shadow-sm'
                                                : 'text-neutral-500 hover:text-neutral-300'
                                        }`}
                                        title={`Set ${field.label} Negative (-)`}
                                    >
                                        -
                                    </button>
                                </div>
                            )}
                            {field.id === 'deductionPercent' && (
                                <div className="flex items-center gap-1 flex-wrap">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setAdjustmentMode(m => m === 'deduction' ? 'inflation' : 'deduction');
                                            setCalculatedValue(null);
                                        }}
                                        className="bg-neutral-900 border border-neutral-700 rounded px-1.5 py-0.5 text-[9px] font-bold text-neutral-400 hover:text-white uppercase tracking-wider transition-colors"
                                        title="Click to switch between Deduction and Inflation"
                                    >
                                        {adjustmentMode === 'deduction' ? 'Deduction' : 'Inflation'}
                                    </button>
                                    {adjustmentMode === 'deduction' && (
                                        <div className="flex bg-neutral-900/60 rounded-md p-0.5 ring-1 ring-neutral-700/50">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setDeductionTiming('maturity');
                                                    setCalculatedValue(null);
                                                }}
                                                className={`px-1.5 py-0.5 text-[8px] font-bold rounded-sm transition-all ${deductionTiming === 'maturity' ? 'bg-amber-500 text-neutral-900' : 'text-neutral-500 hover:text-neutral-300'}`}
                                                title="Deduct at Maturity (End of Term from Gross Total Interest)"
                                            >
                                                Maturity
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setDeductionTiming('compounding');
                                                    setCalculatedValue(null);
                                                }}
                                                className={`px-1.5 py-0.5 text-[8px] font-bold rounded-sm transition-all ${deductionTiming === 'compounding' ? 'bg-amber-500 text-neutral-900' : 'text-neutral-500 hover:text-neutral-300'}`}
                                                title="Deduct on Each Compounding Period (Compounded at Net Rate)"
                                            >
                                                Compounding
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                            {field.id === 'totalInterest' && (
                                <button
                                    onClick={toggleTiMode}
                                    className={`bg-neutral-900 border border-neutral-700 rounded px-1.5 py-0.5 font-bold text-neutral-400 hover:text-white uppercase tracking-wider ${isHalfRow ? 'text-[8px]' : 'text-[9px]'}`}
                                >
                                    {tiMode}
                                </button>
                            )}
                        </div>
                        <span className={`uppercase tracking-tighter text-neutral-500 font-bold truncate w-full ${isHalfRow ? 'text-[8px]' : 'text-[9px]'}`}>
                            {field.sub}
                            {!isHalfRow && field.id === 'totalInterest' && totalInterest !== 0 && totalInterest !== null && ((values.fv || 0) || (values.pv || 0)) !== 0 && (
                                <span className="text-[#00ff00] ml-1">
                                    ({Math.abs((totalInterest / ((values.fv || 0) || (values.pv || 0))) * 100).toFixed(2)}% of {values.fv ? 'FV' : 'PV'})
                                </span>
                            )}
                        </span>
                    </div>
                    <div className="relative flex-1 flex items-center justify-end min-w-0">
                        <div className="w-full">
                            {field.isReadOnly ? (
                                <span className={`block text-right font-mono text-neutral-400 w-full truncate ${isHalfRow ? 'text-base' : 'text-lg'}`}>
                                    {getDisplayValue(field.id)?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                            ) : target === field.id && calculatedValue === null ? (
                                <span className={`text-neutral-600 italic font-bold px-1 text-right block w-full ${isHalfRow ? 'text-[10px]' : 'text-xs'}`}>CALC...</span>
                            ) : target === field.id && calculatedValue === 'INVALID_SIGN' ? (
                                <span className="text-red-400 text-[9px] leading-tight font-bold text-right w-full block">Sign Err</span>
                            ) : target === field.id && (calculatedValue === "Error" || (typeof calculatedValue === 'number' && isNaN(calculatedValue))) ? (
                                <span className={`text-red-400 italic font-bold px-1 text-right block w-full ${isHalfRow ? 'text-[10px]' : 'text-xs'}`}>Error</span>
                            ) : (
                                <FormattedNumberInput
                                    ref={inputRefs[field.id]}
                                    value={getDisplayValue(field.id)}
                                    onChange={(e) => field.id === 'totalInterest'
                                        ? handleInterestInput(e.target.value)
                                        : handleChange(field.id === 'deductionPercent' && adjustmentMode === 'inflation' ? 'inflationPercent' : field.id, e.target.value)}
                                    decimals={field.id === 'n' ? 0 : 2}
                                    forceFixedOnFocus={field.id === 'totalInterest'}
                                    className={`bg-transparent text-right font-mono focus:outline-none w-full placeholder-neutral-700 transition-colors ${target === field.id ? 'text-primary-400 font-black' : 'text-white'} ${isHalfRow ? 'text-base' : 'text-lg'}`}
                                    placeholder="0"
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2 min-w-0">
                    <Calculator className="w-5 h-5 text-primary-500 shrink-0" />
                    <div className="min-w-0 text-left">
                        <h1 className="text-xl font-bold bg-gradient-to-r from-white to-neutral-400 bg-clip-text text-transparent leading-tight">
                            TVM
                        </h1>
                        <p className="text-neutral-500 text-[10px] font-medium uppercase tracking-wider">
                            Time Value of Money
                        </p>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                    <div className="flex gap-1.5 items-center">
                        <button
                            onClick={() => setShowExplanation(!showExplanation)}
                            className={`w-5 h-5 flex items-center justify-center rounded-full transition-all ${showExplanation ? 'bg-primary-600/20 text-primary-400 ring-1 ring-primary-500/50' : 'bg-neutral-800 text-neutral-500 hover:bg-neutral-700'}`}
                            title="Show Info"
                        >
                            <Info className="w-3 h-3" />
                        </button>
                        <button
                            onClick={() => {
                                setShowAdvanced(!showAdvanced);
                                if (showAdvanced) {
                                    setCompoundingFrequency(frequency);
                                    setIsCompoundingManuallySet(false);
                                }
                            }}
                            className={`w-5 h-5 flex items-center justify-center rounded-full transition-all ${showAdvanced ? 'bg-primary-600/20 text-primary-400 ring-1 ring-primary-500/50' : 'bg-neutral-800 text-neutral-500 hover:bg-neutral-700'}`}
                            title={showAdvanced ? "Simple Mode" : "Advanced Mode"}
                        >
                            <Settings2 className="w-3 h-3" />
                        </button>
                        <button
                            onClick={() => setInterestType(t => t === 'COMPOUND' ? 'SIMPLE' : 'COMPOUND')}
                            className={`flex items-center gap-1 border rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-all ${interestType === 'SIMPLE' ? 'bg-primary-600 border-primary-500 text-white shadow-lg shadow-primary-900/20' : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:bg-neutral-700'}`}
                        >
                            {interestType}
                        </button>
                        <button
                            onClick={() => setMode(m => m === 'END' ? 'BEGIN' : 'END')}
                            className="flex items-center gap-1 bg-neutral-800 border border-neutral-700 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-primary-500 hover:bg-neutral-700 transition-all"
                        >
                            {mode}
                        </button>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-2">
                            <span className="w-14 text-right text-[8px] font-black text-primary-500/70 uppercase tracking-[0.1em]">
                                Payments
                            </span>
                            <select
                                value={frequency}
                                onChange={(e) => handleFrequencyChange(Number(e.target.value))}
                                className="bg-neutral-800 border border-neutral-700 rounded-lg px-2 py-0.5 text-[10px] font-bold text-neutral-300 focus:outline-none"
                            >
                                {FREQUENCIES.map(f => (
                                    <option key={f.value} value={f.value}>{f.label}</option>
                                ))}
                            </select>
                        </div>
                        <div className={`flex items-center gap-2 transition-all duration-200 ${showAdvanced ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                            <span className="w-14 text-right text-[8px] font-black text-primary-500/70 uppercase tracking-[0.1em]">
                                Compounds
                            </span>
                            <select
                                value={compoundingFrequency}
                                onChange={(e) => {
                                    const val = e.target.value === 'CONTINUOUS' ? 'CONTINUOUS' : Number(e.target.value);
                                    setCompoundingFrequency(val);
                                    setIsCompoundingManuallySet(true);
                                    setCalculatedValue(null);
                                }}
                                className={`bg-neutral-800 rounded-lg px-2 py-0.5 text-[10px] font-bold focus:outline-none border ${isCompoundingManuallySet ? 'text-primary-400 border-primary-500/50' : 'text-neutral-500 border-neutral-700'}`}
                            >
                                {COMPOUNDING_FREQUENCIES.map(f => (
                                    <option key={f.value} value={f.value}>{f.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Target Selector */}
            <div className="flex gap-1 bg-neutral-900/50 p-1 rounded-xl mb-4 overflow-x-auto scrollbar-hide shrink-0">
                {fields.filter(f => !f.isReadOnly && f.id !== 'totalInterest' && f.id !== 'deductionPercent').map(field => (
                    <button
                        key={field.id}
                        onClick={() => setTarget(field.id)}
                        className={`flex-1 py-2.5 px-2 rounded-lg text-xs font-black transition-all whitespace-nowrap ${target === field.id ? 'bg-primary-600/20 text-primary-400 ring-1 ring-primary-500/50' : 'bg-transparent text-neutral-500 hover:bg-neutral-800'}`}
                    >
                        {field.label}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto pr-2 -mr-2 space-y-4 scrollbar-hide">
                {/* Explanation Panel */}
                {showExplanation && (
                    <div className="bg-gradient-to-r from-primary-900/30 to-neutral-800/50 border border-primary-500/30 rounded-xl p-3 mb-4 text-xs text-neutral-300 text-left">
                        <p className="font-bold text-primary-400 mb-1">Time Value of Money (TVM)</p>
                        <p className="text-[11px] leading-relaxed">
                            Solve for any variable in the TVM equation: N (periods), I/Y (interest rate),
                            PV (present value), PMT (payment), or FV (future value). Supports both
                            compound and simple interest with customizable payment frequencies.
                        </p>
                    </div>
                )}

                {/* Inputs */}
                <div className="space-y-2 flex flex-col">
                    <div className="flex gap-2 w-full">
                        {renderField(fields.find(f => f.id === 'n'), true)}
                        {renderField(fields.find(f => f.id === 'i'), true)}
                    </div>
                    {fields.filter(f => f.id !== 'n' && f.id !== 'i').map(field => renderField(field, false))}
                </div>

                {/* Results Section */}
                {calculatedValue !== null ? (
                    <div className="mt-4 bg-gradient-to-br from-primary-900/30 to-neutral-800/50 border border-emerald-500/30 rounded-xl p-4 space-y-3 shrink-0">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Results</span>
                            <button
                                onClick={() => setShowHistory(true)}
                                className="text-[9px] text-primary-500 font-bold uppercase tracking-wider flex items-center gap-1 hover:text-primary-400 transition-colors"
                            >
                                <History size={12} /> View History
                            </button>
                        </div>

                        {/* Calculated Target Card */}
                        <div className="bg-neutral-900/50 rounded-lg p-2.5 border border-neutral-700/50 flex justify-between items-center relative group">
                            <div className="flex flex-col text-left">
                                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-0.5">Calculated Target</p>
                                <span className="text-xs font-bold text-primary-400">
                                    {target === 'n' ? (nMode === 'YEARS' ? 'Term (Years)' : 'Term (Periods)') :
                                        target === 'i' ? (rateType === 'EAR' ? 'Effective Annual Rate (EAR)' : 'Annual Interest Rate (APR)') :
                                            target === 'pv' ? 'Present Value (PV)' :
                                                target === 'pmt' ? 'Periodic Payment (PMT)' :
                                                    target === 'fv' ? 'Future Value (FV)' :
                                                        'Total Interest'}
                                </span>
                            </div>
                            <div className="text-right">
                                <span className="block text-lg font-black text-white font-mono">
                                    {calculatedValue === 'INVALID_SIGN' ? 'Sign Error' :
                                        calculatedValue === 'Error' ? 'Error' :
                                            (typeof calculatedValue === 'number' && isNaN(calculatedValue)) ? 'Error' :
                                                target === 'n' ? (nMode === 'YEARS' ? `${(calculatedValue / frequency).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} Years` : `${Math.round(calculatedValue).toLocaleString('en-US')} Periods`) :
                                                    target === 'i' ? `${calculatedValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}%` :
                                                        calculatedValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                            </div>
                        </div>

                        {/* Additional standard metrics */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 text-left">
                                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-1">Total Interest (TI)</p>
                                <p className="text-base font-bold text-white font-mono">
                                    {finalGrossInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                            </div>
                            <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 text-right">
                                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-1">Total Payments (ΣPmt)</p>
                                <p className="text-base font-bold text-white font-mono">
                                    {totalPMT.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                            </div>
                        </div>

                        {/* Tax Withholding & Net Returns */}
                        {adjustmentMode === 'deduction' && (taxRate > 0 || tiMode === 'NET') && (
                            <div className="mt-2 pt-2 border-t border-neutral-800/80 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                                <div className="flex justify-between items-center px-1">
                                    <span className="text-[9px] font-black text-indigo-400 uppercase tracking-wider">Deduction & Net Return</span>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 text-left">
                                        <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-1">Tax Paid ({taxRate}%)</p>
                                        <p className="text-base font-bold text-red-400 font-mono">
                                            {taxAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                    <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 text-right">
                                        <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-1">Net Interest ({100 - taxRate}%)</p>
                                        <p className="text-base font-bold text-emerald-400 font-mono">
                                            {netInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                </div>
                                <div className="bg-neutral-900/80 rounded-lg p-2.5 border border-indigo-500/30 text-left flex justify-between items-center relative group">
                                    <div className="flex flex-col">
                                        <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-0.5">Actual Net Future Value</span>
                                        <span className="text-[9px] font-medium text-emerald-400/80 uppercase tracking-wider">
                                            {deductionTiming === 'maturity'
                                                ? 'Deducted at Maturity'
                                                : (interestType === 'SIMPLE' ? 'Simple Net Rate' : `Compounded at Net Rate: ${((grossValues.i || 0) * (1 - taxRate / 100)).toFixed(2)}%`)}
                                        </span>
                                    </div>
                                    <span className="text-lg font-black text-white font-mono">
                                        {netFV.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Inflation & Real Purchasing Power */}
                        {adjustmentMode === 'inflation' && inflRate > 0 && (
                            <div className="mt-2 pt-2 border-t border-neutral-800/80 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                                <div className="flex justify-between items-center px-1">
                                    <span className="text-[9px] font-black text-amber-400 uppercase tracking-wider">Inflation & Real Return</span>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 text-left">
                                        <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-1">Real Rate (Fisher)</p>
                                        <p className={`text-base font-bold font-mono ${realAnnualRate >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                            {realAnnualRate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
                                        </p>
                                    </div>
                                    <div className="bg-neutral-900/50 rounded-lg p-2 border border-neutral-700/50 text-right">
                                        <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-1">Purchasing Power Loss</p>
                                        <p className="text-base font-bold text-red-400 font-mono">
                                            {purchasingPowerLoss.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                </div>
                                <div className="bg-neutral-900/80 rounded-lg p-2.5 border border-amber-500/30 text-left flex justify-between items-center relative group">
                                    <div className="flex flex-col">
                                        <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider mb-0.5">Real Future Value (Today's Value)</span>
                                        <span className="text-[9px] font-medium text-amber-400/80 uppercase tracking-wider">
                                            Adjusted for {inflRate}% / yr over {termYears.toLocaleString('en-US', { maximumFractionDigits: 2 })} yrs
                                        </span>
                                    </div>
                                    <span className="text-lg font-black text-white font-mono">
                                        {realFV.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="mt-4 shrink-0 h-[140px]">
                        <AwaitingCalculation Icon={Calculator} />
                    </div>
                )}

            </div>

            {/* Action Buttons */}
            <div className="flex gap-1.5 mt-1 pt-1">
                <button
                    onClick={() => {
                        setValues(prev => ({ ...prev, deductionPercent: 0, inflationPercent: 0 }));
                        setTotalInterest(0);
                        setCalculatedValue(null);
                    }}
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
                <button
                    onClick={handleCalculate}
                    className="flex-1 bg-gradient-to-r from-primary-600 to-primary-500 text-neutral-900 font-black text-base py-2.5 rounded-xl shadow-lg shadow-primary-900/20 active:scale-[0.98] transition-all hover:brightness-110 flex items-center justify-center gap-2 uppercase tracking-widest"
                >
                    <CalculateIcon className="w-5 h-5" />
                    Calculate
                </button>
            </div>

            {/* History Overlay */}
            <HistoryOverlay
                isOpen={showHistory}
                onClose={() => setShowHistory(false)}
                module="TVM"
                title="TVM"
            />
        </div>
    );
};

export default TVMCalculator;
