import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
    HelpCircle,
    Settings,
    PiggyBank,
    TrendingUp,
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ChevronRight,
    RotateCcw,
    CheckCircle2,
    ShieldAlert,
    CalendarDays,
    X,
} from 'lucide-react';
import FormattedNumberInput from '../../components/FormattedNumberInput';
import { CalculateIcon } from '../../components/Icons';
import AwaitingCalculation from '../../components/AwaitingCalculation';
import { useInputFocus } from '../../hooks/useInputFocus';
import {
    simulateSaccoProjection,
    simulateSaccoDaily30Days,
    getClassHierarchyTable,
    DAILY_SHARE_SWEEP,
    DAILY_REGULAR_SWEEP,
    REGULAR_NET_EAR,
} from './saccoLogic';

const APR_TIERS = [25, 30, 35, 40, 45, 50];

const PROGRESSION_CLASSES = [
    { id: 'F', apr: 25, threshold: 40 },
    { id: 'E', apr: 30, threshold: 50 },
    { id: 'D', apr: 35, threshold: 60 },
    { id: 'C', apr: 40, threshold: 70 },
    { id: 'B', apr: 45, threshold: 80 },
    { id: 'A', apr: 50, threshold: 90 },
];

const DEFAULTS = {
    startingDigital: 7419865,
    startingShare: 249650,
    startingRegular: 74600,
    monthlyDeposit: 8000,
    digitalApr: 40,
    shareGrossDividend: 54,
    years: 3,
    dailyShareSweep: DAILY_SHARE_SWEEP,
    dailyRegularSweep: DAILY_REGULAR_SWEEP,
    dividendDestination: 'share',
};

const formatETB = (val) => {
    if (!Number.isFinite(val)) return 'ETB 0';
    return `ETB ${Math.round(val).toLocaleString('en-US')}`;
};

const formatCompactETB = (val) => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${Math.round(val / 1_000)}K`;
    return `${Math.round(val)}`;
};

const NumberField = ({ label, value, onChange, prefix, suffix, subLabel, subLabelClassName, decimals = 0, min = 0, max, inputRef, onLabelClick }) => (
    <div className="space-y-1">
        <div className="flex items-center justify-between gap-1 text-[11px]">
            <label
                onClick={onLabelClick}
                className="text-neutral-400 hover:text-white font-medium truncate cursor-pointer transition-colors select-none"
                title="Click to clear and enter a new value"
            >
                {label}
            </label>
            {subLabel && (
                <span
                    className={`text-[9px] px-1.5 py-0.5 rounded border shrink-0 tabular-nums ${
                        subLabelClassName || 'bg-neutral-800 border-neutral-700 text-neutral-400'
                    }`}
                >
                    {subLabel}
                </span>
            )}
        </div>
        <div className="relative flex items-center">
            {prefix && (
                <span className="absolute left-2.5 text-[10px] font-bold text-neutral-500 pointer-events-none">
                    {prefix}
                </span>
            )}
            <FormattedNumberInput
                ref={inputRef}
                value={value}
                decimals={decimals}
                onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                        onChange(null);
                        return;
                    }
                    const parsed = parseFloat(raw);
                    if (!Number.isFinite(parsed)) return;
                    let clamped = Math.max(min, parsed);
                    if (max !== undefined) clamped = Math.min(max, clamped);
                    onChange(clamped);
                }}
                className={`w-full bg-neutral-950 border border-neutral-700 rounded-xl py-2 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-primary-500 transition-colors ${
                    prefix ? 'pl-10' : 'pl-3'
                } ${suffix ? 'pr-8' : 'pr-3'}`}
            />
            {suffix && (
                <span className="absolute right-2.5 text-[10px] font-bold text-neutral-500 pointer-events-none">
                    {suffix}
                </span>
            )}
        </div>
    </div>
);

const ProjectionChart = ({ points }) => {
    const [activeIndex, setActiveIndex] = useState(points.length - 1);

    const safeIndex = Math.min(activeIndex, points.length - 1);
    const activePoint = points[safeIndex] || points[points.length - 1];

    const width = 340;
    const height = 175;
    const padLeft = 44;
    const padRight = 12;
    const padTop = 14;
    const padBottom = 24;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxVal = Math.max(10000, ...points.map((p) => p.total)) * 1.08;
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => maxVal * t);

    const xFor = (idx) =>
        points.length <= 1 ? padLeft : padLeft + (idx / (points.length - 1)) * plotW;
    const yFor = (val) => padTop + plotH - (Math.max(0, val) / maxVal) * plotH;

    const buildPath = (key) =>
        points
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p[key]).toFixed(1)}`)
            .join(' ');

    const series = [
        { key: 'total', label: 'Total', color: '#10b981', strokeWidth: 2.5 },
        { key: 'share', label: 'Share', color: '#f59e0b', strokeWidth: 2 },
        { key: 'digital', label: 'Digital', color: '#38bdf8', strokeWidth: 2 },
        { key: 'regular', label: 'Regular', color: '#a78bfa', strokeWidth: 1.75 },
    ];

    return (
        <div className="bg-neutral-900/70 rounded-2xl p-3 border border-neutral-700/70 space-y-2">
            {/* Active year readout */}
            <div className="flex items-center justify-between text-[11px] px-1">
                <span className="font-bold text-neutral-300">
                    Year {activePoint.year}
                </span>
                <div className="flex items-center gap-2.5 text-[10px] tabular-nums">
                    <span className="text-emerald-400 font-bold">Tot: {formatCompactETB(activePoint.total)}</span>
                    <span className="text-amber-400">Shr: {formatCompactETB(activePoint.share)}</span>
                    <span className="text-sky-400">Dig: {formatCompactETB(activePoint.digital)}</span>
                    <span className="text-violet-400">Reg: {formatCompactETB(activePoint.regular)}</span>
                </div>
            </div>

            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-auto select-none"
                onMouseLeave={() => setActiveIndex(points.length - 1)}
            >
                {/* Horizontal gridlines & Y labels */}
                {yTicks.map((val, i) => {
                    const y = yFor(val);
                    return (
                        <g key={i}>
                            <line
                                x1={padLeft}
                                y1={y}
                                x2={width - padRight}
                                y2={y}
                                stroke="#333333"
                                strokeDasharray="2 3"
                                strokeWidth="1"
                            />
                            <text
                                x={padLeft - 6}
                                y={y + 3}
                                textAnchor="end"
                                fontSize="9"
                                fill="#888888"
                            >
                                {formatCompactETB(val)}
                            </text>
                        </g>
                    );
                })}

                {/* Active vertical guide */}
                <line
                    x1={xFor(safeIndex)}
                    y1={padTop}
                    x2={xFor(safeIndex)}
                    y2={padTop + plotH}
                    stroke="#525252"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                />

                {/* Lines */}
                {series.map((s) => (
                    <path
                        key={s.key}
                        d={buildPath(s.key)}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={s.strokeWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                ))}

                {/* Active dots */}
                {series.map((s) => (
                    <circle
                        key={`dot-${s.key}`}
                        cx={xFor(safeIndex)}
                        cy={yFor(activePoint[s.key])}
                        r="3.5"
                        fill={s.color}
                        stroke="#171717"
                        strokeWidth="1.5"
                    />
                ))}

                {/* X-axis labels */}
                {points.map((p, i) => {
                    const showLabel = points.length <= 6 || i % 2 === 0 || i === points.length - 1;
                    if (!showLabel) return null;
                    return (
                        <text
                            key={`x-${p.year}`}
                            x={xFor(i)}
                            y={height - 6}
                            textAnchor="middle"
                            fontSize="9"
                            fill={i === safeIndex ? '#ffffff' : '#888888'}
                            fontWeight={i === safeIndex ? 'bold' : 'normal'}
                        >
                            Yr {p.year}
                        </text>
                    );
                })}

                {/* Invisible hover/tap hit zones */}
                {points.map((p, i) => {
                    const stepW = points.length > 1 ? plotW / (points.length - 1) : plotW;
                    const xStart = i === 0 ? padLeft : xFor(i) - stepW / 2;
                    const rectW = i === 0 || i === points.length - 1 ? stepW / 2 : stepW;
                    return (
                        <rect
                            key={`hit-${p.year}`}
                            x={xStart}
                            y={padTop}
                            width={Math.max(12, rectW)}
                            height={plotH}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setActiveIndex(i)}
                            onClick={() => setActiveIndex(i)}
                        />
                    );
                })}
            </svg>

            {/* Legend */}
            <div className="flex items-center justify-center gap-3 pt-0.5 text-[10px] text-neutral-400">
                {series.map((s) => (
                    <div key={s.key} className="flex items-center gap-1">
                        <span
                            className="w-2 h-2 rounded-full inline-block"
                            style={{ backgroundColor: s.color }}
                        />
                        <span>{s.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const SaccoProjection = ({ toggleHelp, toggleSettings }) => {
    const [viewMode, setViewMode] = useState('projection'); // 'projection' | 'progression'
    const [startingDigital, setStartingDigital] = useState(DEFAULTS.startingDigital);
    const [startingShare, setStartingShare] = useState(DEFAULTS.startingShare);
    const [startingRegular, setStartingRegular] = useState(DEFAULTS.startingRegular);
    const [monthlyDeposit, setMonthlyDeposit] = useState(DEFAULTS.monthlyDeposit);
    const [digitalApr, setDigitalApr] = useState(DEFAULTS.digitalApr);
    const [shareGrossDividend, setShareGrossDividend] = useState(DEFAULTS.shareGrossDividend);
    const [years, setYears] = useState(DEFAULTS.years);
    const [dailyShareSweep, setDailyShareSweep] = useState(DEFAULTS.dailyShareSweep);
    const [dailyRegularSweep, setDailyRegularSweep] = useState(DEFAULTS.dailyRegularSweep);
    const [dividendDestination, setDividendDestination] = useState(DEFAULTS.dividendDestination);
    const [useInflation, setUseInflation] = useState(false);
    const [inflationRate, setInflationRate] = useState(15);

    // Class Progression Mode state
    const [monthlySalary, setMonthlySalary] = useState(100000);
    const [currentClass, setCurrentClass] = useState('C');
    const [includeRegularSweep, setIncludeRegularSweep] = useState(true);
    const [includeShareSweep, setIncludeShareSweep] = useState(true);
    const [includeDigitalDeposit, setIncludeDigitalDeposit] = useState(true);
    const [includeComments, setIncludeComments] = useState(true);
    const [invitedPeople, setInvitedPeople] = useState(5);

    const [showClasses, setShowClasses] = useState(false);
    const [showTable, setShowTable] = useState(false);
    const [showAssumptions, setShowAssumptions] = useState(false);
    const [showDailyModal, setShowDailyModal] = useState(false);
    const [hasCalculated, setHasCalculated] = useState(false);

    useEffect(() => {
        setHasCalculated(false);
    }, [
        startingDigital,
        startingShare,
        startingRegular,
        monthlyDeposit,
        digitalApr,
        shareGrossDividend,
        years,
        dailyShareSweep,
        dailyRegularSweep,
        dividendDestination,
        useInflation,
        inflationRate,
    ]);

    useEffect(() => {
        if (!showDailyModal) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setShowDailyModal(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showDailyModal]);

    // Input refs & label-click focus handlers (standard across tabs)
    const digitalRef = useRef(null);
    const shareRef = useRef(null);
    const regularRef = useRef(null);
    const monthlyDepositRef = useRef(null);
    const digitalAprRef = useRef(null);
    const shareDividendRef = useRef(null);
    const dailyShareRef = useRef(null);
    const dailyRegularRef = useRef(null);
    const yearsRef = useRef(null);
    const inflationRef = useRef(null);
    const salaryRef = useRef(null);

    const focusDigital = useInputFocus(setStartingDigital, digitalRef);
    const focusShare = useInputFocus(setStartingShare, shareRef);
    const focusRegular = useInputFocus(setStartingRegular, regularRef);
    const focusMonthlyDeposit = useInputFocus(setMonthlyDeposit, monthlyDepositRef);
    const focusDigitalApr = useInputFocus(setDigitalApr, digitalAprRef);
    const focusShareDividend = useInputFocus(setShareGrossDividend, shareDividendRef);
    const focusDailyShare = useInputFocus(setDailyShareSweep, dailyShareRef);
    const focusDailyRegular = useInputFocus(setDailyRegularSweep, dailyRegularRef);
    const focusYears = useInputFocus(setYears, yearsRef);
    const focusInflation = useInputFocus(setInflationRate, inflationRef);
    const focusSalary = useInputFocus(setMonthlySalary, salaryRef);

    const safeDigital = startingDigital ?? 0;
    const safeShare = startingShare ?? 0;
    const safeRegular = startingRegular ?? 0;
    const safeMonthlyDeposit = monthlyDeposit ?? 0;
    const safeDigitalApr = digitalApr ?? 0;
    const safeShareDividend = shareGrossDividend ?? 0;
    const safeYears = Math.max(1, Math.min(30, Math.round(years ?? 1) || 1));
    const safeDailyShare = dailyShareSweep ?? 0;
    const safeDailyRegular = dailyRegularSweep ?? 0;

    const projection = useMemo(
        () =>
            simulateSaccoProjection({
                startingDigital: safeDigital,
                startingShare: safeShare,
                startingRegular: safeRegular,
                monthlyDeposit: safeMonthlyDeposit,
                digitalApr: safeDigitalApr,
                shareGrossDividend: safeShareDividend,
                years: safeYears,
                dailyShareSweep: safeDailyShare,
                dailyRegularSweep: safeDailyRegular,
                dividendDestination,
            }),
        [safeDigital, safeShare, safeRegular, safeMonthlyDeposit, safeDigitalApr, safeShareDividend, safeYears, safeDailyShare, safeDailyRegular, dividendDestination]
    );

    const classTable = useMemo(
        () => getClassHierarchyTable(safeShareDividend, dividendDestination),
        [safeShareDividend, dividendDestination]
    );

    const daily30 = useMemo(
        () =>
            simulateSaccoDaily30Days({
                startingDigital: safeDigital,
                startingShare: safeShare,
                startingRegular: safeRegular,
                monthlyDeposit: safeMonthlyDeposit,
                digitalApr: safeDigitalApr,
                shareGrossDividend: safeShareDividend,
                dailyShareSweep: safeDailyShare,
                dailyRegularSweep: safeDailyRegular,
                dividendDestination,
            }),
        [safeDigital, safeShare, safeRegular, safeMonthlyDeposit, safeDigitalApr, safeShareDividend, safeDailyShare, safeDailyRegular, dividendDestination]
    );

    const { final, yearlyPoints } = projection;

    const safeInflationRate = useInflation ? Math.max(0, inflationRate ?? 0) : 0;
    const inflFactor = safeInflationRate > 0 ? Math.pow(1 + safeInflationRate / 100, safeYears) : 1;
    const realTotal = final.total / inflFactor;
    const realDigital = final.digital / inflFactor;
    const realShare = final.share / inflFactor;
    const realRegular = final.regular / inflFactor;
    const totalContributed = final.total - final.netProfit;
    const realNetProfit = realTotal - totalContributed;
    const realRoiPct = totalContributed > 0 ? (realNetProfit / totalContributed) * 100 : 0;

    const displayFinal = safeInflationRate > 0
        ? {
            ...final,
            total: realTotal,
            digital: realDigital,
            share: realShare,
            regular: realRegular,
            netProfit: realNetProfit,
            roiPct: realRoiPct,
        }
        : final;

    const displayYearlyPoints = useMemo(() => {
        if (safeInflationRate <= 0) return yearlyPoints;
        return yearlyPoints.map((pt) => {
            const factor = Math.pow(1 + safeInflationRate / 100, pt.year);
            return {
                ...pt,
                digital: pt.digital / factor,
                share: pt.share / factor,
                regular: pt.regular / factor,
                total: pt.total / factor,
            };
        });
    }, [yearlyPoints, safeInflationRate]);

    const handleReset = () => {
        setStartingDigital(DEFAULTS.startingDigital);
        setStartingShare(DEFAULTS.startingShare);
        setStartingRegular(DEFAULTS.startingRegular);
        setMonthlyDeposit(DEFAULTS.monthlyDeposit);
        setDigitalApr(DEFAULTS.digitalApr);
        setShareGrossDividend(DEFAULTS.shareGrossDividend);
        setYears(DEFAULTS.years);
        setDailyShareSweep(DEFAULTS.dailyShareSweep);
        setDailyRegularSweep(DEFAULTS.dailyRegularSweep);
        setDividendDestination(DEFAULTS.dividendDestination);
        setUseInflation(false);
        setInflationRate(15);
    };

    const cycleApr = (direction) => {
        if (direction === 'prev') {
            const lower = [...APR_TIERS].reverse().find((r) => r < safeDigitalApr);
            setDigitalApr(lower !== undefined ? lower : APR_TIERS[APR_TIERS.length - 1]);
        } else {
            const higher = APR_TIERS.find((r) => r > safeDigitalApr);
            setDigitalApr(higher !== undefined ? higher : APR_TIERS[0]);
        }
    };

    const isClassA = final.selectedClass?.id === 'A';
    const requiredStartingShare = final.selectedClass
        ? safeDigital / final.selectedClass.shareDenominator
        : 0;
    const requiredStartingRegular = safeDigital * 0.01;
    const meetsStartingShare = safeShare >= requiredStartingShare;
    const meetsStartingRegular = safeRegular >= requiredStartingRegular;

    // Class Progression calculations
    const safeSalary = Math.max(0, monthlySalary ?? 0);
    const reqMonthlyRegular = safeSalary * 0.03;
    const reqDailyRegular = reqMonthlyRegular / 30;
    const reqMonthlyShare = safeSalary * 0.03;
    const reqDailyShare = reqMonthlyShare / 30;
    const reqMonthlyDigital = safeSalary * 0.03;

    const safeInvited = Math.max(0, Math.min(15, Math.round(invitedPeople ?? 0)));
    const regularPts = includeRegularSweep ? 30 : 0;
    const sharePts = includeShareSweep ? 20 : 0;
    const digitalPts = includeDigitalDeposit ? 30 : 0;
    const commentsPts = includeComments ? 5 : 0;
    const invitePts = safeInvited;
    const totalProgressScore = regularPts + sharePts + digitalPts + commentsPts + invitePts;

    const currentClassIdx = PROGRESSION_CLASSES.findIndex((c) => c.id === currentClass);
    const targetClassObj = currentClassIdx >= 0 && currentClassIdx < PROGRESSION_CLASSES.length - 1
        ? PROGRESSION_CLASSES[currentClassIdx + 1]
        : PROGRESSION_CLASSES[PROGRESSION_CLASSES.length - 1];
    const qualifiedClassObj = [...PROGRESSION_CLASSES].reverse().find((c) => totalProgressScore > c.threshold) || null;
    const meetsTargetClass = totalProgressScore > targetClassObj.threshold;
    const pointsShort = meetsTargetClass ? 0 : (targetClassObj.threshold + 1) - totalProgressScore;

    const applyProgressionToProjection = () => {
        setDailyRegularSweep(Math.round(reqDailyRegular));
        setDailyShareSweep(Math.round(reqDailyShare));
        setMonthlyDeposit(Math.round(reqMonthlyDigital + reqMonthlyRegular + reqMonthlyShare));
        setDigitalApr(targetClassObj.apr);
        setViewMode('projection');
    };

    return (
        <div className="flex flex-col h-full relative">
            {/* Header */}
            <div className="flex items-center justify-between shrink-0 pb-3">
                <div className="flex items-center gap-2">
                    <PiggyBank size={20} className="text-primary-500" />
                    <div>
                        <h2 className="text-base font-bold text-white tracking-wide leading-tight">
                            Yehulu SACCO
                        </h2>
                        <p className="text-[10px] text-neutral-400">
                            Multi-Account Growth Projection
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-1.5">
                    <button
                        onClick={() => setShowDailyModal(true)}
                        className="p-2 rounded-lg bg-neutral-900 border border-neutral-700 text-primary-400 hover:text-white hover:border-primary-500 transition-colors"
                        title="Next 30 Days Daily Balances"
                    >
                        <CalendarDays size={15} />
                    </button>
                    <button
                        onClick={handleReset}
                        className="p-2 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-600 transition-colors"
                        title="Reset to defaults"
                    >
                        <RotateCcw size={15} />
                    </button>
                    <button
                        onClick={toggleHelp}
                        className="p-2 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-600 transition-colors"
                        title="Help"
                    >
                        <HelpCircle size={15} />
                    </button>
                    <button
                        onClick={toggleSettings}
                        className="p-2 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-400 hover:text-white hover:border-neutral-600 transition-colors"
                        title="Settings"
                    >
                        <Settings size={15} />
                    </button>
                </div>
            </div>

            {/* Mode Switcher */}
            <div className="shrink-0 mb-2.5">
                <div className="flex w-full bg-neutral-900/70 rounded-lg p-0.5 ring-1 ring-neutral-800">
                    <button
                        type="button"
                        onClick={() => setViewMode('projection')}
                        className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${
                            viewMode === 'projection'
                                ? 'bg-primary-600/25 text-primary-400 ring-1 ring-primary-500/40'
                                : 'text-neutral-500 hover:text-neutral-300'
                        }`}
                    >
                        Projection
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('progression')}
                        className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${
                            viewMode === 'progression'
                                ? 'bg-primary-600/25 text-primary-400 ring-1 ring-primary-500/40'
                                : 'text-neutral-500 hover:text-neutral-300'
                        }`}
                    >
                        Class Progress
                    </button>
                </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1 scrollbar-hide">
            {viewMode === 'progression' ? (
                <div className="space-y-3.5">
                    {/* Salary & Current Class */}
                    <div className="bg-neutral-900/70 rounded-2xl p-3.5 border border-neutral-700/70 space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
                                <TrendingUp size={14} className="text-primary-500" />
                                Monthly Class Progression
                            </h3>
                            <span className="text-[10px] text-neutral-500">Evaluated monthly</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <NumberField
                                label="Monthly Salary"
                                value={monthlySalary}
                                onChange={setMonthlySalary}
                                prefix="ETB"
                                inputRef={salaryRef}
                                onLabelClick={focusSalary}
                            />
                            <div className="space-y-1">
                                <div className="flex items-center justify-between gap-1 text-[11px]">
                                    <span className="text-neutral-400 font-medium truncate">Current Class</span>
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-primary-400 font-bold shrink-0">
                                        {currentClass === 'A' ? 'Top Class' : `Next: Cls ${targetClassObj.id}`}
                                    </span>
                                </div>
                                <select
                                    value={currentClass}
                                    onChange={(e) => setCurrentClass(e.target.value)}
                                    className="w-full bg-neutral-950 border border-neutral-700 rounded-xl py-2 px-3 text-xs font-bold text-white focus:outline-none focus:border-primary-500 transition-colors"
                                >
                                    {PROGRESSION_CLASSES.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            Class {c.id} ({c.apr}% APR)
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Required Deposits Summary */}
                        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-neutral-800">
                            <div className="bg-neutral-950/70 rounded-xl p-2 border border-violet-500/20">
                                <p className="text-[9px] text-violet-400 font-bold uppercase">Daily → Regular</p>
                                <p className="text-xs font-bold text-white tabular-nums mt-0.5">
                                    {formatETB(reqDailyRegular)}
                                </p>
                                <p className="text-[9px] text-neutral-500 tabular-nums">
                                    {formatETB(reqMonthlyRegular)}/mo (3%)
                                </p>
                            </div>
                            <div className="bg-neutral-950/70 rounded-xl p-2 border border-amber-500/20">
                                <p className="text-[9px] text-amber-400 font-bold uppercase">Daily → Share</p>
                                <p className="text-xs font-bold text-white tabular-nums mt-0.5">
                                    {formatETB(reqDailyShare)}
                                </p>
                                <p className="text-[9px] text-neutral-500 tabular-nums">
                                    {formatETB(reqMonthlyShare)}/mo (3%)
                                </p>
                            </div>
                            <div className="bg-neutral-950/70 rounded-xl p-2 border border-sky-500/20">
                                <p className="text-[9px] text-sky-400 font-bold uppercase">Add → Digital</p>
                                <p className="text-xs font-bold text-white tabular-nums mt-0.5">
                                    {formatETB(reqMonthlyDigital)}
                                </p>
                                <p className="text-[9px] text-neutral-500 tabular-nums">
                                    Monthly (3%)
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Progression Criteria Checklist */}
                    <div className="bg-neutral-900/70 rounded-2xl p-3.5 border border-neutral-700/70 space-y-2">
                        <div className="flex items-center justify-between mb-1">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                                Progression Criteria (100%)
                            </h3>
                            <span className="text-[11px] font-black text-emerald-400 tabular-nums">
                                {totalProgressScore}% / 100%
                            </span>
                        </div>

                        {/* 1. Regular Sweep - 30% */}
                        <button
                            type="button"
                            onClick={() => setIncludeRegularSweep((v) => !v)}
                            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-all ${
                                includeRegularSweep
                                    ? 'bg-violet-500/10 border-violet-500/35 text-white'
                                    : 'bg-neutral-950/60 border-neutral-800 text-neutral-500'
                            }`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-bold truncate">Digital → Regular (3% ÷ 30/day)</p>
                                <p className="text-[10px] text-neutral-400 tabular-nums">
                                    {formatETB(reqDailyRegular)}/day · {formatETB(reqMonthlyRegular)}/mo
                                </p>
                            </div>
                            <span className={`text-xs font-black tabular-nums shrink-0 px-2 py-0.5 rounded-md ${includeRegularSweep ? 'bg-violet-500/20 text-violet-300' : 'bg-neutral-800 text-neutral-500'}`}>
                                {regularPts}% / 30%
                            </span>
                        </button>

                        {/* 2. Share Sweep - 20% */}
                        <button
                            type="button"
                            onClick={() => setIncludeShareSweep((v) => !v)}
                            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-all ${
                                includeShareSweep
                                    ? 'bg-amber-500/10 border-amber-500/35 text-white'
                                    : 'bg-neutral-950/60 border-neutral-800 text-neutral-500'
                            }`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-bold truncate">Digital → Share (3% ÷ 30/day)</p>
                                <p className="text-[10px] text-neutral-400 tabular-nums">
                                    {formatETB(reqDailyShare)}/day · {formatETB(reqMonthlyShare)}/mo
                                </p>
                            </div>
                            <span className={`text-xs font-black tabular-nums shrink-0 px-2 py-0.5 rounded-md ${includeShareSweep ? 'bg-amber-500/20 text-amber-300' : 'bg-neutral-800 text-neutral-500'}`}>
                                {sharePts}% / 20%
                            </span>
                        </button>

                        {/* 3. Additional Digital Deposit - 30% */}
                        <button
                            type="button"
                            onClick={() => setIncludeDigitalDeposit((v) => !v)}
                            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-all ${
                                includeDigitalDeposit
                                    ? 'bg-sky-500/10 border-sky-500/35 text-white'
                                    : 'bg-neutral-950/60 border-neutral-800 text-neutral-500'
                            }`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-bold truncate">Additional Digital Deposit (3%/mo)</p>
                                <p className="text-[10px] text-neutral-400 tabular-nums">
                                    +{formatETB(reqMonthlyDigital)}/mo into Digital
                                </p>
                            </div>
                            <span className={`text-xs font-black tabular-nums shrink-0 px-2 py-0.5 rounded-md ${includeDigitalDeposit ? 'bg-sky-500/20 text-sky-300' : 'bg-neutral-800 text-neutral-500'}`}>
                                {digitalPts}% / 30%
                            </span>
                        </button>

                        {/* 4. Invite People - 15% (1% per person) */}
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border bg-neutral-950/60 border-neutral-800">
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate">Invite People (1% each)</p>
                                <p className="text-[10px] text-neutral-400">Up to 15 people / month</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setInvitedPeople((v) => Math.max(0, (v ?? 0) - 1))}
                                    className="w-6 h-6 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-300 hover:text-white flex items-center justify-center"
                                >
                                    <ChevronLeft size={12} />
                                </button>
                                <span className="w-12 text-center text-xs font-black text-emerald-400 tabular-nums">
                                    {safeInvited}/15
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setInvitedPeople((v) => Math.min(15, (v ?? 0) + 1))}
                                    className="w-6 h-6 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-300 hover:text-white flex items-center justify-center"
                                >
                                    <ChevronRight size={12} />
                                </button>
                            </div>
                        </div>

                        {/* 5. Constructive Comments - 5% */}
                        <button
                            type="button"
                            onClick={() => setIncludeComments((v) => !v)}
                            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-all ${
                                includeComments
                                    ? 'bg-emerald-500/10 border-emerald-500/35 text-white'
                                    : 'bg-neutral-950/60 border-neutral-800 text-neutral-500'
                            }`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-bold truncate">Constructive Comments to SACCO</p>
                                <p className="text-[10px] text-neutral-400">Monthly feedback contribution</p>
                            </div>
                            <span className={`text-xs font-black tabular-nums shrink-0 px-2 py-0.5 rounded-md ${includeComments ? 'bg-emerald-500/20 text-emerald-300' : 'bg-neutral-800 text-neutral-500'}`}>
                                {commentsPts}% / 5%
                            </span>
                        </button>
                    </div>

                    {/* Evaluation Summary Card */}
                    <div className="bg-gradient-to-br from-neutral-900 to-neutral-900/70 rounded-2xl p-4 border border-neutral-700 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                    Monthly Score &amp; Status
                                </p>
                                <p className={`text-2xl font-extrabold tabular-nums mt-0.5 ${meetsTargetClass ? 'text-emerald-400' : 'text-amber-400'}`}>
                                    {totalProgressScore}%
                                </p>
                                <p className="text-[11px] text-neutral-400 mt-0.5">
                                    {meetsTargetClass
                                        ? `Qualifies for Class ${targetClassObj.id} (> ${targetClassObj.threshold}%)`
                                        : `Needs +${pointsShort}% more to exceed ${targetClassObj.threshold}% for Class ${targetClassObj.id}`}
                                </p>
                            </div>
                            <div
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border shrink-0 ${
                                    meetsTargetClass
                                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                        : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                }`}
                            >
                                {meetsTargetClass ? <CheckCircle2 size={12} /> : <ShieldAlert size={12} />}
                                {qualifiedClassObj ? `Class ${qualifiedClassObj.id}` : 'Below F'}
                            </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                            <div
                                className={`h-full transition-all duration-300 ${meetsTargetClass ? 'bg-emerald-500' : 'bg-amber-500'}`}
                                style={{ width: `${Math.min(100, totalProgressScore)}%` }}
                            />
                        </div>

                        {/* Class Thresholds Grid */}
                        <div className="grid grid-cols-6 gap-1 pt-1">
                            {PROGRESSION_CLASSES.map((c) => {
                                const passed = totalProgressScore > c.threshold;
                                const isTarget = c.id === targetClassObj.id;
                                return (
                                    <div
                                        key={c.id}
                                        className={`rounded-lg p-1.5 text-center border ${
                                            isTarget
                                                ? 'border-primary-500/60 bg-primary-500/15'
                                                : passed
                                                ? 'border-emerald-500/30 bg-emerald-500/10'
                                                : 'border-neutral-800 bg-neutral-950/50'
                                        }`}
                                    >
                                        <p className={`text-[10px] font-black ${passed ? 'text-emerald-400' : 'text-neutral-500'}`}>
                                            {c.id}
                                        </p>
                                        <p className="text-[8px] text-neutral-400 tabular-nums">&gt;{c.threshold}%</p>
                                    </div>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={applyProgressionToProjection}
                            className="w-full py-2 px-3 rounded-xl bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700 hover:border-primary-500/60 text-xs font-bold text-primary-400 hover:text-primary-300 flex items-center justify-center gap-2 transition-colors"
                        >
                            Apply Sweeps &amp; Class {targetClassObj.id} APR to Projection
                        </button>
                    </div>
                </div>
            ) : (
            <>
            {/* Data Entry Panel */}
            <div className="bg-neutral-900/70 rounded-2xl p-3.5 border border-neutral-700/70 space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
                        <TrendingUp size={14} className="text-primary-500" />
                        Balances &amp; Parameters
                    </h3>
                    <span className="text-[10px] text-neutral-500">Click Calculate</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                    <NumberField
                        label="Starting Digital"
                        value={startingDigital}
                        onChange={setStartingDigital}
                        prefix="ETB"
                        inputRef={digitalRef}
                        onLabelClick={focusDigital}
                    />
                    <NumberField
                        label="Starting Share"
                        value={startingShare}
                        onChange={setStartingShare}
                        prefix="ETB"
                        inputRef={shareRef}
                        onLabelClick={focusShare}
                        subLabel={
                            final.selectedClass
                                ? `Req ≥${Math.ceil(requiredStartingShare).toLocaleString('en-US')}`
                                : undefined
                        }
                        subLabelClassName={
                            meetsStartingShare
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                        }
                    />
                    <NumberField
                        label="Starting Regular"
                        value={startingRegular}
                        onChange={setStartingRegular}
                        prefix="ETB"
                        inputRef={regularRef}
                        onLabelClick={focusRegular}
                        subLabel={`Req ≥${Math.ceil(requiredStartingRegular).toLocaleString('en-US')}`}
                        subLabelClassName={
                            meetsStartingRegular
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                        }
                    />
                    <NumberField
                        label="Monthly Deposit"
                        value={monthlyDeposit}
                        onChange={setMonthlyDeposit}
                        prefix="ETB"
                        inputRef={monthlyDepositRef}
                        onLabelClick={focusMonthlyDeposit}
                        subLabel={`Net ${final.netMonthlyDigitalCash >= 0 ? '+' : ''}${final.netMonthlyDigitalCash.toLocaleString('en-US')}`}
                    />
                    <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                            <label
                                onClick={focusDigitalApr}
                                className="text-neutral-400 hover:text-white font-medium truncate cursor-pointer transition-colors select-none"
                                title="Click to clear and enter a new value"
                            >
                                Digital APR
                            </label>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-neutral-400 shrink-0 tabular-nums">
                                {`${final.selectedClass ? `Cls ${final.selectedClass.id}` : '< Cls F'} · ${final.digitalNetEarPct.toFixed(1)}%`}
                            </span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => cycleApr('prev')}
                                className="p-2 bg-neutral-950 border border-neutral-700 rounded-xl text-neutral-400 hover:text-white hover:border-primary-500 transition-colors shrink-0"
                                title="Previous APR tier"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <div className="relative flex items-center flex-1 min-w-0">
                                <FormattedNumberInput
                                    ref={digitalAprRef}
                                    value={digitalApr}
                                    decimals={1}
                                    onChange={(e) => {
                                        const raw = e.target.value;
                                        if (raw === '') {
                                            setDigitalApr(null);
                                            return;
                                        }
                                        const parsed = parseFloat(raw);
                                        if (!Number.isFinite(parsed)) return;
                                        setDigitalApr(Math.max(0, Math.min(100, parsed)));
                                    }}
                                    className="w-full bg-neutral-950 border border-neutral-700 rounded-xl py-2 pl-2.5 pr-6 text-xs font-bold text-white text-center tabular-nums focus:outline-none focus:border-primary-500 transition-colors"
                                />
                                <span className="absolute right-2 text-[10px] font-bold text-neutral-500 pointer-events-none">
                                    %
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => cycleApr('next')}
                                className="p-2 bg-neutral-950 border border-neutral-700 rounded-xl text-neutral-400 hover:text-white hover:border-primary-500 transition-colors shrink-0"
                                title="Next APR tier"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    </div>
                    <NumberField
                        label="Share Dividend"
                        value={shareGrossDividend}
                        onChange={setShareGrossDividend}
                        suffix="%"
                        decimals={1}
                        max={200}
                        inputRef={shareDividendRef}
                        onLabelClick={focusShareDividend}
                        subLabel={
                            dividendDestination === 'share'
                                ? `${final.shareNetYieldPct.toFixed(1)}% Tax-Free`
                                : `${final.shareNetYieldPct.toFixed(1)}% Net`
                        }
                    />
                    <NumberField
                        label="Daily → Share"
                        value={dailyShareSweep}
                        onChange={setDailyShareSweep}
                        prefix="ETB"
                        inputRef={dailyShareRef}
                        onLabelClick={focusDailyShare}
                        subLabel={`+${final.monthlyShareSweep.toLocaleString('en-US')}/mo`}
                    />
                    <NumberField
                        label="Daily → Regular"
                        value={dailyRegularSweep}
                        onChange={setDailyRegularSweep}
                        prefix="ETB"
                        inputRef={dailyRegularRef}
                        onLabelClick={focusDailyRegular}
                        subLabel={`+${final.monthlyRegularSweep.toLocaleString('en-US')}/mo`}
                    />
                </div>

                <div className="grid grid-cols-2 gap-2.5 items-end">
                    <NumberField
                        label="Time Horizon"
                        value={years}
                        onChange={(v) => setYears(v === null ? null : Math.max(1, Math.min(30, Math.round(v) || 1)))}
                        suffix="Yrs"
                        min={1}
                        max={30}
                        inputRef={yearsRef}
                        onLabelClick={focusYears}
                    />

                    {/* Dividend Payout Toggle */}
                    <div className="space-y-1">
                        <span className="text-[11px] text-neutral-400 font-medium block truncate">
                            Dividend Payout
                        </span>
                        <div className="grid grid-cols-2 gap-1 bg-neutral-950 p-1 rounded-xl border border-neutral-700 h-[34px]">
                            <button
                                type="button"
                                onClick={() => setDividendDestination('share')}
                                className={`rounded-lg text-[10px] font-bold transition-colors ${
                                    dividendDestination === 'share'
                                        ? 'bg-primary-600 text-white shadow'
                                        : 'text-neutral-400 hover:text-white'
                                }`}
                                title="Reinvest dividend into Share balance"
                            >
                                Share
                            </button>
                            <button
                                type="button"
                                onClick={() => setDividendDestination('digital')}
                                className={`rounded-lg text-[10px] font-bold transition-colors ${
                                    dividendDestination === 'digital'
                                        ? 'bg-primary-600 text-white shadow'
                                        : 'text-neutral-400 hover:text-white'
                                }`}
                                title="Transfer dividend to Digital balance"
                            >
                                Digital
                            </button>
                        </div>
                    </div>
                </div>

                {/* Optional Inflation Adjustment */}
                <div className="border-t border-neutral-800 pt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            onClick={() => setUseInflation((v) => !v)}
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-lg border transition-all whitespace-nowrap ${
                                useInflation
                                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                                    : 'bg-neutral-950 border-neutral-700 text-neutral-400 hover:text-white'
                            }`}
                        >
                            Inflation {useInflation ? 'On' : 'Off'}
                        </button>
                        {useInflation ? (
                            <label
                                onClick={focusInflation}
                                className="text-[11px] text-neutral-400 hover:text-white font-medium cursor-pointer transition-colors select-none truncate"
                                title="Click to clear and enter a new value"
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
                        <div className="relative flex items-center w-24 shrink-0">
                            <FormattedNumberInput
                                ref={inflationRef}
                                value={inflationRate}
                                decimals={1}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === '') {
                                        setInflationRate(null);
                                        return;
                                    }
                                    const parsed = parseFloat(raw);
                                    if (!Number.isFinite(parsed)) return;
                                    setInflationRate(Math.max(0, Math.min(200, parsed)));
                                }}
                                className="w-full bg-neutral-950 border border-neutral-700 rounded-xl py-1.5 pl-2.5 pr-6 text-xs font-bold text-white text-right tabular-nums focus:outline-none focus:border-amber-500 transition-colors"
                            />
                            <span className="absolute right-2 text-[10px] font-bold text-neutral-500 pointer-events-none">
                                %
                            </span>
                        </div>
                    )}
                </div>

                {/* Calculate Button */}
                <button
                    type="button"
                    onClick={() => setHasCalculated(true)}
                    className="w-full bg-gradient-to-r from-primary-600 to-primary-500 text-neutral-900 font-black text-sm py-2.5 rounded-xl shadow-lg shadow-primary-900/20 active:scale-[0.98] transition-all hover:brightness-110 flex items-center justify-center gap-2 uppercase tracking-widest"
                >
                    <CalculateIcon className="w-4 h-4" />
                    Calculate
                </button>
            </div>

            {!hasCalculated ? (
                <div className="h-[140px]">
                    <AwaitingCalculation Icon={PiggyBank} />
                </div>
            ) : (
                <>
            {/* Hero Summary Card */}
            <div className="bg-gradient-to-br from-neutral-900 to-neutral-900/70 rounded-2xl p-4 border border-neutral-700 space-y-3">
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                            {safeInflationRate > 0
                                ? `Real Total Wealth (${years} ${years === 1 ? 'Yr' : 'Yrs'} · ${safeInflationRate}% Infl.)`
                                : `Projected Total Wealth (${years} ${years === 1 ? 'Yr' : 'Yrs'})`}
                        </p>
                        <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-0.5">
                            {formatETB(displayFinal.total)}
                        </p>
                        {safeInflationRate > 0 && (
                            <p className="text-[10px] font-semibold text-neutral-400 tabular-nums mt-0.5">
                                Nominal: {formatETB(final.total)}
                            </p>
                        )}
                    </div>
                    <div
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border ${
                            isClassA
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                : final.selectedClass
                                ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                                : 'bg-red-500/15 text-red-400 border-red-500/30'
                        }`}
                    >
                        {isClassA ? <CheckCircle2 size={12} /> : <ShieldAlert size={12} />}
                        {final.selectedClass ? `Class ${final.selectedClass.id}` : 'Below Class F'}
                    </div>
                </div>

                {/* Net Profit & Share-to-Digital Ratio */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-neutral-800">
                    <div className="bg-neutral-800/60 rounded-xl p-2.5">
                        <p className="text-[10px] text-neutral-400">
                            {safeInflationRate > 0 ? 'Real Net Profit' : 'Total Net Profit'}
                        </p>
                        <p className={`text-sm font-bold tabular-nums ${displayFinal.netProfit >= 0 ? 'text-white' : 'text-red-400'}`}>
                            {formatETB(displayFinal.netProfit)}
                        </p>
                        <p className={`text-[10px] tabular-nums ${displayFinal.roiPct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {displayFinal.roiPct >= 0 ? '+' : ''}{displayFinal.roiPct.toFixed(1)}% {safeInflationRate > 0 ? 'real ROI' : 'net ROI'}
                        </p>
                    </div>
                    <div className="bg-neutral-800/60 rounded-xl p-2.5">
                        <p className="text-[10px] text-neutral-400">Share / Digital Ratio</p>
                        <p className="text-sm font-bold text-amber-400 tabular-nums">
                            {final.shareToDigitalPct.toFixed(2)}%
                        </p>
                        <p className="text-[10px] text-neutral-400">
                            Target: ≥10% (Class A)
                        </p>
                    </div>
                </div>

                {/* 3 Account Balances */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="bg-neutral-950/60 rounded-xl p-2 border border-sky-500/20">
                        <p className="text-[9px] text-sky-400 font-bold uppercase">Digital</p>
                        <p className="text-xs font-bold text-white tabular-nums mt-0.5">
                            {formatETB(displayFinal.digital)}
                        </p>
                        <p className="text-[9px] text-neutral-500">
                            {safeInflationRate > 0
                                ? `Nom: ${formatCompactETB(final.digital)}`
                                : `${final.netMonthlyDigitalCash >= 0 ? '+' : ''}${final.netMonthlyDigitalCash.toLocaleString('en-US')}/mo`}
                        </p>
                    </div>
                    <div className="bg-neutral-950/60 rounded-xl p-2 border border-amber-500/20">
                        <p className="text-[9px] text-amber-400 font-bold uppercase">Share</p>
                        <p className="text-xs font-bold text-white tabular-nums mt-0.5">
                            {formatETB(displayFinal.share)}
                        </p>
                        <p className="text-[9px] text-neutral-500">
                            {safeInflationRate > 0
                                ? `Nom: ${formatCompactETB(final.share)}`
                                : `+${final.monthlyShareSweep.toLocaleString('en-US')}/mo`}
                        </p>
                    </div>
                    <div className="bg-neutral-950/60 rounded-xl p-2 border border-violet-500/20">
                        <p className="text-[9px] text-violet-400 font-bold uppercase">Regular</p>
                        <p className="text-xs font-bold text-white tabular-nums mt-0.5">
                            {formatETB(displayFinal.regular)}
                        </p>
                        <p className="text-[9px] text-neutral-500">
                            {safeInflationRate > 0
                                ? `Nom: ${formatCompactETB(final.regular)}`
                                : `+${final.monthlyRegularSweep.toLocaleString('en-US')}/mo`}
                        </p>
                    </div>
                </div>

                {/* 30-Day Daily Schedule Trigger */}
                <button
                    type="button"
                    onClick={() => setShowDailyModal(true)}
                    className="w-full py-2 px-3 rounded-xl bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700 hover:border-primary-500/60 text-xs font-bold text-primary-400 hover:text-primary-300 flex items-center justify-center gap-2 transition-colors"
                >
                    <CalendarDays size={14} />
                    View Next 30 Days Daily Balances
                </button>
            </div>

            {/* Drain Warning */}
            {final.digitalDrained && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-red-300">
                    <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5" />
                    <div>
                        <p className="font-bold text-red-400">Digital Balance Drains to Zero</p>
                        <p className="text-[11px] text-red-300/90 mt-0.5">
                            Monthly deposit ({formatETB(monthlyDeposit)}) is below the {formatETB(final.totalMonthlySweep)}/mo standing sweep, and daily interest doesn&apos;t offset the gap.
                        </p>
                    </div>
                </div>
            )}

            {/* Interactive Chart */}
            <ProjectionChart points={displayYearlyPoints} />
                </>
            )}

            {/* Collapsible: Class F-A Hierarchy */}
            <div className="bg-neutral-900/70 rounded-2xl border border-neutral-700/70 overflow-hidden">
                <button
                    onClick={() => setShowClasses((v) => !v)}
                    className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-neutral-200 hover:bg-neutral-800/50 transition-colors"
                >
                    <span>Class F → A Hierarchy &amp; Blended Net EAR</span>
                    {showClasses ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showClasses && (
                    <div className="px-3 pb-3 overflow-x-auto">
                        <table className="w-full text-[10px] text-left">
                            <thead>
                                <tr className="text-neutral-500 border-b border-neutral-800">
                                    <th className="py-1.5">Class</th>
                                    <th className="py-1.5">APR</th>
                                    <th className="py-1.5">Dig Net</th>
                                    <th className="py-1.5">Share Req</th>
                                    <th className="py-1.5 text-right">Blended</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-800/70 tabular-nums">
                                {classTable.map((row) => {
                                    const isSelected = row.apr === digitalApr;
                                    return (
                                        <tr
                                            key={row.id}
                                            onClick={() => setDigitalApr(row.apr)}
                                            className={`cursor-pointer transition-colors ${
                                                isSelected
                                                    ? 'bg-primary-500/15 text-white font-bold'
                                                    : 'text-neutral-300 hover:bg-neutral-800/40'
                                            }`}
                                        >
                                            <td className="py-1.5 font-bold text-primary-400">
                                                {row.id}
                                            </td>
                                            <td className="py-1.5">{row.apr}%</td>
                                            <td className="py-1.5">{row.digitalNetEarPct.toFixed(2)}%</td>
                                            <td className="py-1.5">
                                                1/{row.shareDenominator} ({row.shareRatioPct.toFixed(1)}%)
                                            </td>
                                            <td className="py-1.5 text-right text-emerald-400 font-bold">
                                                {row.blendedNetEarPct.toFixed(2)}%
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        <p className="text-[9px] text-neutral-500 mt-2">
                            Tap any class row to apply its APR. All classes require ≥1% Regular saving.
                        </p>
                    </div>
                )}
            </div>

            {/* Collapsible: Year-by-Year Table */}
            <div className="bg-neutral-900/70 rounded-2xl border border-neutral-700/70 overflow-hidden">
                <button
                    onClick={() => setShowTable((v) => !v)}
                    className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-neutral-200 hover:bg-neutral-800/50 transition-colors"
                >
                    <span>Year-by-Year Breakdown</span>
                    {showTable ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showTable && (
                    <div className="px-3 pb-3 overflow-x-auto">
                        <table className="w-full text-[10px] text-left">
                            <thead>
                                <tr className="text-neutral-500 border-b border-neutral-800">
                                    <th className="py-1.5">Yr</th>
                                    <th className="py-1.5 text-right">Digital</th>
                                    <th className="py-1.5 text-right">Share</th>
                                    <th className="py-1.5 text-right">Regular</th>
                                    <th className="py-1.5 text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-800/70 tabular-nums text-neutral-300">
                                {displayYearlyPoints.map((pt) => (
                                    <tr key={pt.year}>
                                        <td className="py-1.5 font-bold text-neutral-400">{pt.year}</td>
                                        <td className="py-1.5 text-right text-sky-400">
                                            {formatCompactETB(pt.digital)}
                                        </td>
                                        <td className="py-1.5 text-right text-amber-400">
                                            {formatCompactETB(pt.share)}
                                        </td>
                                        <td className="py-1.5 text-right text-violet-400">
                                            {formatCompactETB(pt.regular)}
                                        </td>
                                        <td className="py-1.5 text-right text-emerald-400 font-bold">
                                            {formatCompactETB(pt.total)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Collapsible: Assumptions & Sweeps */}
            <div className="bg-neutral-900/70 rounded-2xl border border-neutral-700/70 overflow-hidden">
                <button
                    onClick={() => setShowAssumptions((v) => !v)}
                    className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-neutral-200 hover:bg-neutral-800/50 transition-colors"
                >
                    <span>Sweep Rules, Taxes &amp; Breakeven</span>
                    {showAssumptions ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showAssumptions && (
                    <div className="px-3.5 pb-3.5 space-y-2 text-[11px] text-neutral-400">
                        <p>
                            • <strong className="text-neutral-200">Daily Sweeps:</strong> {dailyShareSweep} ETB/day ({formatETB(final.monthlyShareSweep)}/mo) to Share + {dailyRegularSweep} ETB/day ({formatETB(final.monthlyRegularSweep)}/mo) to Regular = {formatETB(final.totalMonthlySweep)}/mo total outflow from Digital.
                        </p>
                        <p>
                            • <strong className="text-neutral-200">Taxes:</strong> 10% withholding tax on Digital &amp; Regular interest; 15% tax on Share dividends when transferred to Digital (exempt when reinvested in Share).
                        </p>
                        <p>
                            • <strong className="text-neutral-200">Regular Account:</strong> 10% nominal compounded semi-annually ({(REGULAR_NET_EAR * 100).toFixed(2)}% net EAR).
                        </p>
                        <p>
                            • <strong className="text-neutral-200">Self-Funding Breakeven ({digitalApr}% APR):</strong> Needs{' '}
                            <span className="text-white font-semibold">
                                {formatETB(final.breakevenDigitalBalance)}
                            </span>{' '}
                            in Digital to cover {dailyShareSweep + dailyRegularSweep} ETB/day strictly from daily net interest.
                        </p>
                    </div>
                )}
            </div>
            </>
            )}
            </div>

            {/* 30-Day Daily Balances Modal */}
            {showDailyModal && (
                <div
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setShowDailyModal(false);
                    }}
                    className="absolute inset-0 bg-black/75 z-50 flex items-center justify-center p-3 animate-in fade-in duration-150"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-neutral-800 rounded-2xl border border-neutral-700 w-full max-w-sm max-h-[88%] flex flex-col shadow-2xl animate-in zoom-in-95 duration-150 overflow-hidden"
                    >
                        {/* Modal Header */}
                        <div className="p-3.5 border-b border-neutral-700 flex items-center justify-between bg-neutral-900">
                            <div className="flex items-center gap-2">
                                <CalendarDays size={16} className="text-primary-500" />
                                <div>
                                    <h3 className="font-bold text-white text-xs uppercase tracking-wider">
                                        Next 30 Days Daily Balances
                                    </h3>
                                    <p className="text-[10px] text-neutral-400">
                                        {safeDigitalApr}% APR · Sweep −{daily30.summary.dailySweepTotal.toLocaleString('en-US')}/day
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDailyModal(false)}
                                className="p-1.5 hover:bg-neutral-700 rounded-full transition-colors"
                            >
                                <X size={16} className="text-neutral-400 hover:text-white" />
                            </button>
                        </div>

                        {/* Summary Strip */}
                        <div className="grid grid-cols-2 gap-2 p-3 bg-neutral-900/60 border-b border-neutral-700/70">
                            <div className="bg-neutral-800/80 rounded-xl p-2">
                                <p className="text-[9px] text-neutral-400 uppercase font-bold">Day 30 Total</p>
                                <p className="text-xs font-extrabold text-emerald-400 tabular-nums mt-0.5">
                                    {formatETB(daily30.summary.endingTotal)}
                                </p>
                            </div>
                            <div className="bg-neutral-800/80 rounded-xl p-2">
                                <p className="text-[9px] text-neutral-400 uppercase font-bold">30-Day Net Yield</p>
                                <p className="text-xs font-extrabold text-white tabular-nums mt-0.5">
                                    +{formatETB(daily30.summary.totalNetInterest)}
                                </p>
                            </div>
                        </div>

                        {/* Scrollable Daily Table */}
                        <div className="flex-1 overflow-y-auto px-3 pb-2 scrollbar-hide">
                            <table className="w-full text-[10px] text-left border-collapse">
                                <thead className="sticky top-0 bg-neutral-800 z-10">
                                    <tr className="text-neutral-400 border-b border-neutral-700">
                                        <th className="py-2 pr-1">Day</th>
                                        <th className="py-2 text-right text-sky-400">Digital</th>
                                        <th className="py-2 text-right text-amber-400">Share</th>
                                        <th className="py-2 text-right text-violet-400">Regular</th>
                                        <th className="py-2 text-right text-emerald-400">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-700/40 tabular-nums">
                                    {daily30.rows.map((row) => (
                                        <tr
                                            key={row.day}
                                            className={row.hasDeposit ? 'bg-primary-500/10' : ''}
                                        >
                                            <td className="py-1.5 pr-1 whitespace-nowrap">
                                                <span className="font-bold text-white">D{row.day}</span>
                                                <span className="text-neutral-500 ml-1 text-[9px]">
                                                    {row.dateLabel}
                                                </span>
                                            </td>
                                            <td className="py-1.5 text-right text-sky-300">
                                                {Math.round(row.digital).toLocaleString('en-US')}
                                            </td>
                                            <td className="py-1.5 text-right text-amber-300">
                                                {Math.round(row.share).toLocaleString('en-US')}
                                            </td>
                                            <td className="py-1.5 text-right text-violet-300">
                                                {Math.round(row.regular).toLocaleString('en-US')}
                                            </td>
                                            <td className="py-1.5 text-right text-emerald-400 font-bold">
                                                {Math.round(row.total).toLocaleString('en-US')}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer */}
                        <div className="px-3.5 py-2.5 border-t border-neutral-700 bg-neutral-900/80 text-[10px] text-neutral-400">
                            Daily sweeps deducted before Digital net interest. Share &amp; Regular reflect daily sweeps only (dividends/semi-annual interest excluded). Monthly deposit ({formatETB(safeMonthlyDeposit)}) credited on Day 30.
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SaccoProjection;
