import React, { useState, useEffect } from 'react';
import {
    HelpCircle, Calculator, Target, DollarSign, Activity, FileText, Percent,
    ChevronDown, ChevronUp, Book, Lightbulb, Hash, ArrowRight, History, Trash2, Receipt, Settings, Wallet, TrendingUp, Car, ArrowRightLeft, Landmark, Globe, PiggyBank
} from 'lucide-react';
import { MIN_YEAR, MAX_YEAR, FORECAST_END } from '../inflation/data';

// Map tab IDs to section IDs
const TAB_TO_SECTION = {
    tvm: 'tvm',
    goal: 'goal',
    loan: 'loan',
    pension: 'pension',
    inflation: 'inflation',
    flow: 'flow',
    bond: 'bond',
    rates: 'rates',
    timezone: 'timezone',
    tbill: 'tbill',
    tax: 'tax',
    fxcompare: 'fxcompare',
    sacco: 'sacco',
    transport: 'transport',
    history: 'history',
    sync: 'sync',
    settings: 'settings'
};

const HelpSection = ({ id, title, icon: Icon, children, isOpen, onToggle }) => {
    return (
        <div id={id} className="bg-neutral-800/50 rounded-xl border border-neutral-700/50 overflow-hidden transition-all duration-300">
            <button
                onClick={() => onToggle(id)}
                className="w-full flex items-center justify-between p-4 text-left hover:bg-neutral-700/30 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary-500/20 rounded-lg">
                        <Icon className="w-5 h-5 text-primary-400" />
                    </div>
                    <span className="font-bold text-white">{title}</span>
                </div>
                {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-neutral-400" />
                ) : (
                    <ChevronDown className="w-5 h-5 text-neutral-400" />
                )}
            </button>
            {isOpen && (
                <div className="px-4 pb-4 text-sm text-neutral-300 space-y-3 animate-in slide-in-from-top-2 duration-200">
                    {children}
                </div>
            )}
        </div>
    );
};

// ... InfoBox and FieldList components remain unchanged ...

const InfoBox = ({ type = 'tip', children }) => {
    const styles = {
        tip: 'bg-green-900/20 border-green-500/30 text-green-400',
        formula: 'bg-blue-900/20 border-blue-500/30 text-blue-400',
        note: 'bg-amber-900/20 border-amber-500/30 text-amber-400'
    };
    const icons = {
        tip: Lightbulb,
        formula: Hash,
        note: Book
    };
    const Icon = icons[type];

    return (
        <div className={`p-3 rounded-lg border ${styles[type]}`}>
            <div className="flex items-start gap-2">
                <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="text-neutral-300 text-xs leading-relaxed">{children}</div>
            </div>
        </div>
    );
};

const FieldList = ({ fields }) => (
    <div className="space-y-2">
        {fields.map((field, i) => (
            <div key={i} className="flex items-start gap-2">
                <ArrowRight className="w-3 h-3 mt-1 text-primary-400 shrink-0" />
                <div>
                    <span className="font-bold text-white">{field.name}:</span>{' '}
                    <span className="text-neutral-400">{field.description}</span>
                </div>
            </div>
        ))}
    </div>
);

const HelpGuide = ({ activeTab = 'tvm' }) => {
    // Only one section open at a time
    const [openSection, setOpenSection] = useState(TAB_TO_SECTION[activeTab] || 'getting-started');

    // Update open section when activeTab changes
    useEffect(() => {
        const section = TAB_TO_SECTION[activeTab];
        if (section) {
            setOpenSection(section);
            // Scroll to the section after a brief delay to allow expansion
            setTimeout(() => {
                const element = document.getElementById(section);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 350);
        }
    }, [activeTab]);

    // Also scroll on initial mount (component is conditionally rendered when help opens)
    useEffect(() => {
        const section = TAB_TO_SECTION[activeTab];
        if (section) {
            setTimeout(() => {
                const element = document.getElementById(section);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 400);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleToggle = (sectionId) => {
        setOpenSection(openSection === sectionId ? null : sectionId);
    };

    return (
        <div className="text-left space-y-3">

            {/* Getting Started */}
            <HelpSection
                id="getting-started"
                title="Getting Started"
                icon={Book}
                isOpen={openSection === 'getting-started'}
                onToggle={handleToggle}
            >
                <p>
                    Welcome to the Financial Calculator app! This app provides professional-grade
                    financial calculators for Time Value of Money (TVM), loans, bonds, cash flows,
                    and more.
                </p>
                <InfoBox type="tip">
                    <strong>Navigation:</strong> Use the bottom navigation bar to switch between calculators.
                    Each calculator saves your history automatically.
                </InfoBox>
                <InfoBox type="tip">
                    <strong>Smart Data Entry:</strong> Click on any field's <strong>label</strong>
                    to instantly clear its value and start fresh. If you leave an input field empty,
                    it automatically resets to zero. This interaction pattern is standardized across all calculators.
                </InfoBox>
                <InfoBox type="tip">
                    <strong>Global Copy Utility:</strong> Double-click (Desktop) or long-press (Mobile) any input
                    field or result value to instantly copy it to your clipboard. Some calculators also provide
                    special <strong>Copy icons</strong> next to labels to copy amounts converted into formal
                    English words (e.g., "One Million Only").
                </InfoBox>
                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Available Calculators:</p>
                    <ul className="space-y-1 text-xs">
                        <li>• <strong>TVM</strong> - Time Value of Money calculations</li>
                        <li>• <strong>Goal</strong> - Financial goal planning</li>
                        <li>• <strong>Loan</strong> - Loan payments & amortization</li>
                        <li>• <strong>Pension</strong> - Ethiopian pension calculator</li>
                        <li>• <strong>Inflation</strong> - Ethiopian Birr inflation calculator</li>
                        <li>• <strong>Flow</strong> - NPV, IRR & cash flow analysis</li>
                        <li>• <strong>Bond</strong> - Bond pricing & yields</li>
                        <li>• <strong>Rates</strong> - Interest rate conversions</li>
                        <li>• <strong>Time</strong> - Global timezone converter & calculator</li>
                        <li>• <strong>Ride</strong> - Ride Fare Calculator</li>
                        <li>• <strong>T-Bill</strong> - Treasury Bill bidding calculator</li>
                        <li>• <strong>Tax</strong> - Ethiopian Tax calculator</li>
                        <li>• <strong>FX-VS</strong> - Arbitrage</li>
                        <li>• <strong>Sync</strong> - Data maintenance & refresh info</li>
                        <li>• <strong>History</strong> - View past calculations</li>
                    </ul>
                </div>
            </HelpSection>

            {/* TVM Calculator */}
            <HelpSection
                id="tvm"
                title="TVM Calculator"
                icon={Calculator}
                isOpen={openSection === 'tvm'}
                onToggle={handleToggle}
            >
                <p>
                    The Time Value of Money calculator solves for any variable in the TVM equation.
                    Select which variable to solve for using the buttons at the top, then enter
                    the known values and click Calculate.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Variables:</p>
                    <FieldList fields={[
                        { name: 'Periods / Years', description: 'Total number of periods (or Years if toggle is set)' },
                        { name: 'I/Y', description: 'Annual interest rate (as a percentage). Includes an inline APR / EAR toggle button to specify or solve for either the Nominal Annual Percentage Rate (APR) or Effective Annual Rate (EAR).' },
                        { name: 'PV', description: 'Present Value - the current lump sum amount. Includes an inline pin button to toggle the inserted value between positive (+) and negative (-).' },
                        { name: 'PMT', description: 'Payment Amount - periodic payment amount. Includes an inline pin button to toggle the inserted value between positive (+) and negative (-).' },
                        { name: 'FV', description: 'Future Value - the target amount at the end' },
                        { name: 'Deduction % / Inflation %', description: 'Use the inline toggle button to switch between Deduction (tax/withholding %, default 10%, with Maturity vs Compounding timing) and Inflation (annual inflation %, default 15%, for real purchasing power analysis).' },
                        { name: 'Gross / Net Interest', description: 'Total interest over the period (label toggles between Gross Interest and Net Interest depending on selected mode)' },
                        { name: 'ΣPmt', description: 'Total Payment - shows PMT × N when PV and PMT have opposite signs, otherwise PV + PMT × N (read only)' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Settings:</p>
                    <FieldList fields={[
                        { name: 'END/BEGIN', description: 'When payments occur - end of period (ordinary annuity) or beginning (annuity due)' },
                        { name: 'COMPOUND/SIMPLE', description: 'Type of interest calculation' },
                        { name: 'Payments', description: 'Number of payments per year (monthly = 12, weekly = 52, daily = 365, etc.)' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Advanced Features:</p>
                    <FieldList fields={[
                        { name: 'Total Interest Targeting', description: 'You can explicitly set a target Total Interest amount, and the calculator will reverse-solve for PV, PMT, FV, I/Y, or Periods to match that exact interest amount. The constraint solver respects your Simple vs Compound interest selection. You can toggle between GROSS and NET interest targeting next to the label (which toggles the label itself between Gross Interest and Net Interest), and the entered interest amount will automatically convert on the fly.' },
                        { name: 'Tax Deduction & Inflation Mode', description: 'Toggle the Deduction/Inflation button on the Deduction % row to switch between after-tax returns (Tax Paid, Net Interest, Actual Net Future Value with Maturity vs Compounding timing) and inflation-adjusted returns (Real Annual Rate via Fisher equation, Purchasing Power Loss, and Real Future Value in today\'s money).' },
                        { name: 'Advanced Frequency Mode', description: 'Click the Settings icon to decouple Payment Frequency (Payments) from Compounding Frequency (Compounds) for complex loan or investment scenarios.' },
                        { name: 'Interest Ratio Display', description: 'When Total Interest is calculated, the label shows what percentage of your final/initial value is made up of pure interest.' }
                    ]} />
                </div>

                <InfoBox type="note">
                    <strong>Cash Flow Sign Convention:</strong> Money going out (payments, investments) is negative.
                    Money coming in (receipts, returns) is positive. Match the signs correctly for accurate results.
                </InfoBox>

                <InfoBox type="formula">
                    <strong>TVM Formula:</strong> PV + PMT × [(1-(1+r)^-n)/r] + FV × (1+r)^-n = 0
                </InfoBox>

            </HelpSection>

            {/* Goal Planner */}
            <HelpSection
                id="goal"
                title="Goal Planner"
                icon={Target}
                isOpen={openSection === 'goal'}
                onToggle={handleToggle}
            >
                <p>
                    Plan how to reach a financial goal like retirement savings, education fund, or any
                    target amount. Choose between regular contributions, a lump sum, or a combination of both.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Modes:</p>
                    <FieldList fields={[
                        { name: 'Annuity Only', description: 'Calculate required periodic payments with no initial deposit' },
                        { name: 'Lump Sum Only', description: 'Calculate required one-time deposit with no periodic payments' },
                        { name: 'PV + Annuity', description: 'Combine an initial deposit with payments' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">PV + Annuity Options:</p>
                    <FieldList fields={[
                        { name: 'Initial PV', description: 'Specify your initial lump sum, solve for required payment' },
                        { name: 'Fixed PMT', description: 'Specify your periodic payment, solve for required initial deposit' },
                        { name: 'PV Ratio %', description: 'Specify what percentage of total contributions should be from the initial deposit' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Settings:</p>
                    <FieldList fields={[
                        { name: 'END/BEGIN', description: 'When payments occur - end of period (ordinary annuity) or beginning (annuity due)' },
                        { name: 'COMPOUND/SIMPLE', description: 'Type of interest calculation (compound vs simple interest)' },
                        { name: 'Payments', description: 'Number of payments/deposits per year (monthly = 12, weekly = 52, daily = 365, etc.)' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Advanced Features:</p>
                    <FieldList fields={[
                        { name: 'Advanced Compounding Mode', description: 'Click the Settings/Sliders icon in the header to decouple Payment Frequency (Payments) from Compounding Frequency (Compounds) for complex savings scenarios.' }
                    ]} />
                </div>

                <InfoBox type="tip">
                    <strong>Smart Recommendations:</strong> If your specified payment exceeds your goal,
                    the calculator will suggest either increasing your goal or reducing your payment.
                </InfoBox>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results Include:</p>
                    <ul className="space-y-1 text-xs">
                        <li>• Required Initial Deposit (PV)</li>
                        <li>• Required Payment (PMT) per period</li>
                        <li>• Total Contributions</li>
                        <li>• Interest Earned</li>
                        <li>• Action plan with daily savings breakdown</li>
                        <li>• Cost of delaying 5 years</li>
                    </ul>
                </div>
            </HelpSection>

            {/* Loan Calculator */}
            <HelpSection
                id="loan"
                title="Loan Calculator"
                icon={DollarSign}
                isOpen={openSection === 'loan'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate loan payments, total interest, accelerated payoffs with extra periodic payments,
                    and complete amortization schedules. Track your outstanding balance at any point using dates
                    or payment count.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Loan Amount', description: 'The principal amount being borrowed' },
                        { name: 'Interest Rate', description: 'Annual interest rate as a percentage' },
                        { name: 'Loan Term', description: 'Length of the loan in years' },
                        { name: 'Extra / Total Payment', description: 'Use the inline EXTRA / TOTAL toggle next to the label to either enter an extra principal amount added on top of each regular payment (Extra Payment) or enter your desired total periodic payment to automatically compute the extra portion above the regular payment (Total Payment). Switching modes converts the value automatically, and the sublabel shows live regular, extra, or total previews.' },
                        { name: 'Inflation (Optional)', description: 'Toggle Inflation On/Off to enter an annual inflation rate (%) and discount each scheduled periodic loan payment into today\'s purchasing power.' },
                        { name: 'Frequency', description: 'Payment frequency (monthly, bi-weekly, etc.) selected in the top-right header' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Payment Tracking & Shortcuts:</p>
                    <FieldList fields={[
                        { name: 'DATES / COUNT Header Toggle', description: 'Toggle between Calendar Dates and Manual Count using the pill button at the top-right header next to the Info icon' },
                        { name: 'DATES Mode', description: 'Enter Start Date and Future Date to calculate payments made and outstanding balance' },
                        { name: 'Today Button', description: 'Instantly sets the Start Date to the current calendar date' },
                        { name: 'Maturity Button', description: 'Instantly sets the Future Date to the loan\'s end date (Start Date + Term)' },
                        { name: 'COUNT Mode', description: 'Directly enter the number of payments already made' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <ul className="space-y-1 text-xs">
                        <li>• <strong>Periodic / Total Periodic Payment:</strong> The required periodic installment. When an extra payment is active, displays the total periodic payment along with a <em>Reg + Extra</em> breakdown.</li>
                        <li>• <strong>Total Interest & Savings:</strong> Total interest paid over the life of the loan, plus an emerald <em>Saved</em> amount whenever extra payments reduce interest.</li>
                        <li>• <strong>Total Cost:</strong> Total principal plus interest paid. When optional Inflation is enabled, both Total Interest and Total Cost also show <em>Real (X%)</em> inflation-adjusted figures in today's purchasing power (also included in CSV, Excel, and PDF exports).</li>
                        <li>• <strong>Periods (Paid / Left) & Time Saved:</strong> Shows payments made vs remaining periods until actual payoff (`Paid / Left`), plus total time or periods saved when paid off early.</li>
                        <li>• <strong>Interest Paid to Date:</strong> Total interest paid up to the selected tracking period/date (only shown if payments made &gt; 0).</li>
                        <li>• <strong>Principal Paid to Date:</strong> Total principal paid (including extra principal) up to the selected tracking period/date (only shown if payments made &gt; 0).</li>
                        <li>• <strong>Interest to Pay Forward:</strong> The remaining interest yet to be paid over the rest of the loan term (only shown if payments made &gt; 0).</li>
                        <li>• <strong>Outstanding Balance:</strong> The remaining principal amount yet to be paid at the selected future date or payment count.</li>
                        <li>• <strong>Period Range (P1 → P2 / Dates):</strong> Expand the Period Range inspector inside Results to select any start/end period (P1 → P2) or toggle to <strong>Dates</strong> to pick directly from scheduled payment dates. Use the <strong>&lt;</strong> / <strong>&gt;</strong> arrows to step the window backward/forward, or use the wrap-around <strong>&lt; Yr X &gt;</strong> stepper to cycle in either direction through every loan year (wrapping between Year 1 and the final year), viewing the ending Balance, Principal Paid, and Interest Paid across that exact window.</li>
                    </ul>
                </div>

                <InfoBox type="tip">
                    <strong>Scrollable Results & Copy in Words:</strong> The Results box scrolls smoothly together with the input fields while keeping the action buttons pinned at the bottom. Click the copy icon next to any result amount to convert it into formal English words and copy it to your clipboard.
                </InfoBox>

                <InfoBox type="note">
                    <strong>Currency Format:</strong> The Results box formats numbers with clean commas and decimal separators but excludes the dollar ($) sign for general locale flexibility.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Amortization Schedule:</strong> Click "View Schedule" to see a complete breakdown
                    of each payment showing interest, principal, remaining balance, and (when extra payments are active)
                    a dedicated <strong>Extra</strong> principal column ending at the accelerated payoff period. Export to CSV, Excel, or PDF!
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Payment Formula:</strong> PMT = PV × [r(1+r)^n] / [(1+r)^n - 1]
                    <br />where r = periodic rate, n = total periods
                </InfoBox>
            </HelpSection>

            {/* Pension Calculator */}
            <HelpSection
                id="pension"
                title="Pension Calculator"
                icon={Wallet}
                isOpen={openSection === 'pension'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate your Ethiopian pension based on the Defined Benefit plan.
                    Supports both Civil Servant and Military/Police pension schemes with
                    their respective accrual rates.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Pension Type', description: 'Civil Servant or Military/Police (different accrual rates)' },
                        { name: 'Average Salary', description: 'Last 3 years average salary before retirement' },
                        { name: 'Years of Service', description: 'Total number of years worked' },
                        { name: 'Retirement Age', description: 'Expected age at retirement (default: 60)' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Monthly Pension', description: 'Your monthly pension payment amount' },
                        { name: 'Annual Pension', description: 'Total pension received per year' },
                        { name: 'Replacement Rate', description: 'Percentage of salary replaced by pension' }
                    ]} />
                </div>

                <InfoBox type="formula">
                    <strong>Civil Servant Formula:</strong>
                    <br />Replacement Rate = 30% + (1.25% × years beyond 10)
                    <br /><br />
                    <strong>Military/Police Formula:</strong>
                    <br />Replacement Rate = 30% + (1.65% × years beyond 10)
                </InfoBox>

                <InfoBox type="note">
                    <strong>Eligibility:</strong> Minimum 10 years of service required.
                    Maximum replacement rate is capped at 70%.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Example:</strong> A civil servant with 25 years of service gets:
                    30% + (1.25% × 15) = 48.75% replacement rate.
                </InfoBox>
            </HelpSection>

            {/* Inflation Calculator */}
            <HelpSection
                id="inflation"
                title="Inflation Calculator"
                icon={TrendingUp}
                isOpen={openSection === 'inflation'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate the impact of inflation on Ethiopian Birr over time.
                    Uses historical data from {MIN_YEAR}–{MAX_YEAR} and an automatically selected
                    ARIMA model to predict future rates through {FORECAST_END}.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Start Year', description: 'The year you start with (treated as January 1st of this year)' },
                        { name: 'End Year', description: 'The year you stop at (treated as January 1st of this year; growth includes everything up until this day)' },
                        { name: 'Amount (Birr)', description: 'The initial amount of money you are evaluating' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Adjusted Value', description: 'What the amount would be worth in the end year' },
                        { name: 'Cumulative Rate', description: 'Total percentage change over the period' },
                        { name: 'Avg/Year', description: 'Geometric mean (CAGR) annual inflation rate' },
                        { name: 'Purchasing Power', description: 'How much the end-year Birr is worth in start-year terms' }
                    ]} />
                </div>

                <InfoBox type="note">
                    <strong>Dynamic Statistics:</strong> Calculations reflect real-time geometric
                    compounding. While some sources use arithmetic averages (approx. 10.6%),
                    this tool uses the Compound Annual Growth Rate (CAGR) for precision in financial modeling.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Interpretation:</strong> The "Interpretation" section
                    provides a plain-English explanation of your results. It breaks
                    down how much an amount has depreciated in value and how much
                    prices have increased, providing a clear picture of purchasing
                    power loss over time.
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Model Selection:</strong> The best ARIMA(p,d,q) order is
                    <strong> dynamically calculated</strong> upon loading. The system
                    automatically evaluates 50+ candidate models by grid-searching
                    over p∈{'{0..4}'}, d∈{'{0..2}'}, q∈{'{0..3}'} and selects the optimal order
                    based on the lowest Akaike Information Criterion (AIC) score.
                    This ensures the forecast always uses the most statistically
                    robust model for the current data series.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Forecast:</strong> Click "Forecast" to see ARIMA-predicted
                    inflation rates for 2026–2050. Click the ⓘ info button to view
                    the selected model order, AIC/BIC scores, AR/MA coefficients,
                    and the top 5 competing candidates.
                </InfoBox>

                <InfoBox type="note">
                    <strong>Source:</strong> Historical data from{' '}
                    <a
                        href="https://www.worlddata.info/africa/ethiopia/inflation-rates.php"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-400 underline hover:text-primary-300"
                    >
                        WorldData.info
                    </a>.
                    Predictions are statistical estimates, not guarantees.
                    <br /><br />
                    <strong>Methodology Reference:</strong> The use of ARIMA models for
                    forecasting Ethiopian inflation is supported by research published
                    by the National Bank of Ethiopia. See <em>Birritu Magazine No. 136</em>
                    (July 2023) for details.
                    <br />
                    <a
                        href="https://nbe.gov.et/wp-content/uploads/2023/07/Birritu-Magazine-136.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-400 underline hover:text-primary-300"
                    >
                        View Publication (PDF)
                    </a>
                </InfoBox>

                <InfoBox type="note">
                    <strong>Data Refresh (Sync):</strong> Developers can execute <code>npm run sync-inflation</code> in the project terminal. This triggers a scraper that extracts the latest inflation rates and incrementally updates the dashboard's local dataset (<code>data.json</code>) starting from <strong>1966</strong>.
                </InfoBox>
            </HelpSection>

            {/* Cash Flow Calculator */}
            <HelpSection
                id="flow"
                title="Cash Flow Calculator"
                icon={Activity}
                isOpen={openSection === 'flow'}
                onToggle={handleToggle}
            >
                <p>
                    Analyze investments with irregular cash flows. Enter the initial investment as a
                    negative CF0, then add expected returns for each period. Perfect for evaluating
                    projects, real estate, or business investments.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Finance Rate', description: 'The cost of capital or required return rate (for NPV & MIRR)' },
                        { name: 'Reinvest Rate', description: 'Expected rate of return on reinvested cash flows (for MIRR)' },
                        { name: 'CF0, CF1, CF2...', description: 'Cash flows for each period (negative for outflows, positive for inflows)' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Reordering & Timing Controls:</p>
                    <FieldList fields={[
                        { name: 'Drag & Drop Reordering', description: 'Grab the grip handle on the left of any row to drag and reposition that cash flow into any period.' },
                        { name: 'Step-by-Step Up / Down', description: 'Use the chevron up (▲) and chevron down (▼) buttons on each row to shift a cash flow up or down by one period.' },
                        { name: 'Order Menu (Bulk Actions)', description: 'Click the "Order" button above the flow list to access quick batch reordering operations:' },
                        { name: '• Reverse All Flows', description: 'Inverts the entire sequence of cash flows from first to last.' },
                        { name: '• Reverse Inflows (CF 1..N)', description: 'Inverts future return periods while preserving initial investment CF0 (ideal for evaluating front-loaded vs. back-loaded investment scenarios).' },
                        { name: '• Sort Inflows (Low → High)', description: 'Sorts future returns in ascending order to test deferred-yield sensitivity.' },
                        { name: '• Sort Inflows (High → Low)', description: 'Sorts future returns in descending order to test accelerated-yield sensitivity.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'NPV', description: 'Net Present Value - total value in today\'s dollars' },
                        { name: 'IRR', description: 'Internal Rate of Return - the rate that makes NPV = 0' },
                        { name: 'MIRR', description: 'Modified IRR - accounts for reinvestment rate' },
                        { name: 'Payback', description: 'Years until initial investment is recovered' },
                        { name: 'Discounted Payback', description: 'Payback accounting for time value of money' },
                        { name: 'PI', description: 'Profitability Index - ratio of benefits to costs' }
                    ]} />
                </div>

                <InfoBox type="note">
                    <strong>Decision Rules:</strong>
                    <br />• NPV {'>'} 0: Accept the project
                    <br />• IRR {'>'} Required Return: Accept the project
                    <br />• PI {'>'} 1: Accept the project
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Quick Management:</strong> Click the "+" button to add cash flow periods. Click the trash icon on any row to delete that period (as long as at least one flow remains). Click any <strong>CF label</strong> (e.g. "CF 1") to instantly clear its value and focus the input.
                </InfoBox>
            </HelpSection>

            {/* Bond Calculator */}
            <HelpSection
                id="bond"
                title="Bond Calculator"
                icon={FileText}
                isOpen={openSection === 'bond'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate bond prices or yields with support for callable bonds. Includes duration
                    and convexity measures for interest rate risk assessment.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Modes:</p>
                    <FieldList fields={[
                        { name: 'PRICE', description: 'Calculate bond price given YTM and other parameters' },
                        { name: 'YTM', description: 'Calculate Yield to Maturity given bond price' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Face Value', description: 'Par value of the bond (typically $1,000)' },
                        { name: 'Coupon Rate', description: 'Annual coupon rate as a percentage' },
                        { name: 'YTM/Price', description: 'Yield to maturity (for price mode) or current price (for YTM mode)' },
                        { name: 'Years to Maturity', description: 'Time until bond matures' },
                        { name: 'Call Price', description: 'Price at which issuer can call the bond' },
                        { name: 'Years to Call', description: 'Time until first call date' },
                        { name: 'Frequency', description: 'ANNUAL or SEMI-ANNUAL coupon payments' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Price/YTM', description: 'The calculated bond price or yield' },
                        { name: 'Duration (Mac)', description: 'Macaulay Duration - weighted average time to receive cash flows' },
                        { name: 'Duration (Mod)', description: 'Modified Duration - price sensitivity to yield changes' },
                        { name: 'Convexity', description: 'Second-order measure of interest rate risk' },
                        { name: 'YTC', description: 'Yield to Call - yield if bond is called early' }
                    ]} />
                </div>

                <InfoBox type="formula">
                    <strong>Price Change ≈ -Duration × Δy + ½ × Convexity × (Δy)²</strong>
                    <br />Use duration and convexity to estimate price changes for yield movements.
                </InfoBox>
            </HelpSection>

            {/* Rate Converter */}
            <HelpSection
                id="rates"
                title="Rate Converter"
                icon={Percent}
                isOpen={openSection === 'rates'}
                onToggle={handleToggle}
            >
                <p>
                    Convert between nominal (APR) and effective annual rates (EAR) with deduction/tax withholding
                    adjustments. See periodic rate and cash earnings breakdowns, compare Gross vs Net returns,
                    and compute compound doubling horizons.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Nominal Rate', description: 'The stated annual percentage rate (APR). Click the label to clear.' },
                        { name: 'Deduction %', description: 'Tax or withholding deduction percentage (default 10%, identical to the TVM tab). Click label to clear.' },
                        { name: 'Compounding', description: 'How often interest is compounded per year (Annually, Semi-Annually, Quarterly, Monthly, Semi-Monthly, Bi-Weekly, Weekly, Daily, or Continuous (e))' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Gross & Net EAR', description: 'Effective Annual Rate showing both Gross EAR (at stated APR) and Net EAR (after deduction) with respective APR baselines' },
                        { name: 'Periodic Breakdown', description: 'Detailed breakdown across 8 compounding frequencies showing Gross and Net values' },
                        { name: 'Investment Doubling Time', description: 'Compound doubling time displayed in Years, Months, and Days at both Gross Rate and Net Rate' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Period Rates Mode Toggle:</p>
                    <FieldList fields={[
                        { name: 'APR → Periodic', description: 'Breaks down your nominal rate across frequencies. Includes a Principal Amount field to view periodic cash earnings, and a toggle between "Rate %" and "Interest" (Amount) in both Gross and Net.' },
                        { name: 'Periodic → APR', description: 'Enter a periodic rate (e.g., 2% daily) to compute the equivalent Simple APR and Compound APY in both Gross and Net.' },
                        { name: 'EAR → Nominal', description: 'Enter an Effective Annual Rate (EAR %) and choose a compounding frequency (including Continuous (e)) to compute the equivalent Nominal APR and Periodic Rate (plus required Pre-Tax rates when a Deduction % is set).' }
                    ]} />
                </div>

                <InfoBox type="formula">
                    <strong>Formulas:</strong>
                    <br />• <strong>Gross EAR:</strong> (1 + r/n)^n - 1
                    <br />• <strong>Net Nominal Rate:</strong> r_net = r × (1 - Deduction/100)
                    <br />• <strong>Net EAR:</strong> (1 + r_net/n)^n - 1
                    <br />• <strong>Periodic Interest:</strong> Principal × (Periodic Rate / 100)
                    <br />• <strong>Net Periodic Interest:</strong> Principal × (Net Periodic Rate / 100)
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Periodic → APR Formulas:</strong>
                    <br />• Simple APR = Periodic Rate × Periods per Year
                    <br />• Compound APY = (1 + Periodic Rate)^Periods - 1
                    <br />• Net APR / APY applies the deduction percentage to the periodic rate
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Rule of 72:</strong> A quick estimate for doubling time is 72 ÷ interest rate.
                    For exact compounding, the app solves t = ln(2) ÷ [n × ln(1 + r/n)] for both Gross and Net rates.
                </InfoBox>
            </HelpSection>

            {/* Time Zone Converter */}
            <HelpSection
                id="timezone"
                title="Time Tools (Time Zone Converter)"
                icon={Globe}
                isOpen={openSection === 'timezone'}
                onToggle={handleToggle}
            >
                <p>
                    Convert times between different global zones or compute time differences and arithmetic offsets.
                    Switch between the <strong>Converter</strong> and <strong>Calculator</strong> modes using the toggle in the header.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Calculator Options:</p>
                    <p className="text-neutral-400 mb-2">
                        Under the <strong>Calculator</strong> tab, you can choose between two main calculators:
                    </p>
                    <ul className="list-disc list-inside space-y-1.5 text-xs text-neutral-300 pl-2 mb-3">
                        <li>
                            <strong>Time Zone Calc:</strong> Performs calculations including times, offsets, and timezone differences.
                        </li>
                        <li>
                            <strong>Date Calc (Calendar):</strong> Performs date-only calculations regardless of time zones (similar to the Windows Calculator's Date calculation feature).
                        </li>
                    </ul>
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Calculator Modes:</p>
                    <FieldList fields={[
                        { name: 'Converter Mode', description: 'Synchronize multiple global clocks. Changing the time or moving the slider on any clock automatically converts and updates the rest of the clocks in real time.' },
                        { name: 'Difference Mode (Time Zone)', description: 'Calculates the exact duration (Days, Hours, Minutes, and total seconds/minutes/hours) between two separate date-time points in different timezones.' },
                        { name: 'Add/Subtract Mode (Time Zone)', description: 'Calculates the target date-time after adding or subtracting a custom duration (Years, Months, Days, Hours, Minutes, Seconds) from a starting point.' },
                        { name: 'Difference Mode (Calendar Date)', description: 'Calculates the calendar difference between two dates in Years, Months, Weeks, and Days, as well as the total count of days.' },
                        { name: 'Add/Subtract Mode (Calendar Date)', description: 'Adds or subtracts a specified number of Years, Months, and Days from a starting date, outputting the resulting calendar date.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Features & Shortcuts:</p>
                    <FieldList fields={[
                        { name: 'Searchable City & Abbreviation Database', description: 'Search the dropdown by standard abbreviation codes (e.g. EST, JST, GMT) or any of the hundreds of mapped global cities (like Milan, Nashville, New Delhi, Stockholm, etc.). The search engine automatically prioritizes exact and prefix matches at the top of the list, filtering out unrelated items.' },
                        { name: '12-Hour / 24-Hour Format', description: 'Toggle time representation globally. In 12-Hour format, custom time boxes render an AM/PM toggle button.' },
                        { name: 'Dial Buttons', description: 'Hover or focus on custom time fields to use the increment (Up) and decrement (Down) buttons for precise hour and minute selection.' },
                        { name: 'Shareable Links', description: 'Copy the synchronized state URL to your clipboard. Sharing this link loads the exact same clocks and reference time for another user.' }
                    ]} />
                </div>

                <InfoBox type="tip">
                    <strong>Relative Time Sliders:</strong> Drag the slider underneath any clock to quickly shift hours and minutes and preview how business days or flight arrival times align between locations.
                </InfoBox>
            </HelpSection>

            {/* T-Bill Calculator */}
            <HelpSection
                id="tbill"
                title="T-Bill Calculator"
                icon={Receipt}
                isOpen={openSection === 'tbill'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate Treasury Bill purchase prices and returns using discount pricing.
                    T-Bills in Ethiopia are issued in units of <strong>5,000 ETB</strong>; this calculator
                    automatically rounds your input down to the nearest unit to provide realistic bidding results.
                    An <strong>epsilon buffer of 5 ETB</strong> is applied in Budget→Face mode to handle rounding discrepancies and ensure consistency when your budget is very close to a unit multiple.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Calculation Modes:</p>
                    <FieldList fields={[
                        { name: 'Face→Cost', description: 'Enter the desired face value. The calculator floors this to the nearest 5,000 ETB unit to determine the actual bidding amount' },
                        { name: 'Budget→Face', description: 'Enter your total investment budget. The calculator determines the maximum number of 5,000 ETB units you can afford including brokerage' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Face Value / Budget', description: 'Face value (forward mode) or total budget (reverse mode) — the primary input swaps based on selected mode' },
                        { name: 'Tenure', description: 'T-Bill duration (28, 91, 182, or 364 days), labeled with approximate periods: 1, 3, 6 months and 1 year' },
                        { name: 'Discount Rate', description: 'Annual discount rate used to calculate purchase price' },
                        { name: 'Predicted Yield', description: 'Dynamic forecast based on the latest NBE cut-off yields. Click the prediction badge to automatically apply it to the discount rate.' },
                        { name: 'Commissions %', description: 'Commission percentage charged by your broker. This includes the actual brokerage fee of 0.1% paid to the broker, an ECMA regulatory fee of 0.005%, and any other charges that may be added later.' },
                        { name: 'Auction Date', description: 'The date when the T-Bill auction occurs. The system uses this date + 1 (Settlement Date) to anchor the maturity calculation.' },
                        { name: 'Auction Navigation', description: 'Use the < and > arrows on either side of the date to quickly move backward or forward by 14 days (the standard NBE auction cycle).' },
                        { name: 'Upcoming Auctions', description: 'Reveals a floating list of the next 10 bi-weekly T-Bill auctions. Selecting a date from this list automatically updates the Auction Date and clears the results.' },
                        { name: 'CSD Custodian (Bank)', description: 'Select your target custodian (Wegagen Capital, Gadaa Securities, CBE Capital, Awash Capital, Ethio Fidelity Securities, or First Addis Investment Bank). This automatically fills the corresponding bank name and CSD account number on your application form.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Export Features:</p>
                    <ul className="space-y-2 text-xs">
                        <li className="flex gap-2">
                            <ArrowRight className="w-3 h-3 mt-1 text-emerald-500 shrink-0" />
                            <div>
                                <span className="font-bold text-white uppercase tracking-tight">PDF Export:</span>
                                <p className="text-neutral-400 mt-1">Professional PDF reports include a high-density header with total T-Bill value, simulation parameters, and the <strong>correct CSD Account No.</strong> for your selected custodian. The <strong>ISIN field is left blank</strong> for manual entry to comply with official submission requirements.</p>
                            </div>
                        </li>
                    </ul>
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Security IDs', description: 'Displays the official ESX Symbol (TBL...) and the formal ISO 6166 ISIN (ETTBL...) with a mathematically calculated check digit.' },
                        { name: 'Bid Price', description: 'The bidding price per 100 ETB of face value. Calculated as: 100 / (1 + (Rate × Tenure / 365)).' },
                        { name: 'Quantity', description: 'The number of 5,000 ETB units being purchased' },
                        { name: 'Purchase Price', description: 'The discounted amount to pay for the T-Bill (before commissions)' },
                        { name: 'Commissions', description: 'The commission amount based on the purchase price' },
                        { name: 'Total Consideration / Face Value', description: 'The primary result: total out-of-pocket cost (Forward) or the maturity value received (Reverse)' },
                        { name: 'Actual Face Value / Actual Cost', description: 'The secondary result: the exact maturity amount (Forward) or the actual amount spent (Reverse) after rounding to the nearest 5,000 unit' },
                        { name: 'Leftover', description: 'In Reverse Mode, shows remaining budget (emerald) or slight over-budget amount (amber) due to the 5 ETB buffer. In Forward Mode, labeled as Leftover (FV), it shows the Face Value discarded when rounding to the nearest 5,000 ETB unit.' },
                        { name: 'Maturity Date', description: 'The date when the T-Bill matures, calculated as: Auction Date + 1 (Settlement) + Tenure.' },
                        { name: 'Discount', description: 'The difference between face value and purchase price (gross profit)' },
                        { name: 'Net Return', description: 'Your actual profit after accounting for commissions (Face Value − Total Consideration)' },
                        { name: 'Effective Yield', description: 'Annualized return based on net profit relative to total consideration' }
                    ]} />
                </div>

                <InfoBox type="tip">
                    <strong>Copy in Words:</strong> Click the <strong>Copy icon</strong> next to
                    <em>Quantity</em>, <em>Purchase Price</em>, <em>Commissions</em>, <em>Total Consideration</em>, or <em>Actual Face Value</em>
                    to copy the amount converted into formal English words (e.g., "One Million Sixty-Five Thousand Only").
                    For Quantity, the text is formatted as "X Units Only".
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Purchase Price = Face Value / (1 + (Rate × Days / 365))</strong>
                    <br />This is the standard discount pricing formula for T-Bills.
                    <br /><br />
                    <strong>Bid Price = 100 / (1 + (Rate × Days / 365))</strong>
                    <br />The price per 100 units of face value.
                    <br /><br />
                    <strong>Effective Yield = (Net Return / Total Consideration) × (365 / Days) × 100</strong>
                    <br />Accounts for commission fees in the yield calculation.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Mode Toggle:</strong> Use the <strong>Face→Cost</strong> / <strong>Budget→Face</strong> toggle
                    in the header to switch between modes. This is useful when you have a specific budget and want to
                    know the maximum face value T-Bill you can bid on.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Unit Pricing:</strong> All outputs are derived based on a standard unit size of 5,000 ETB per bill.
                    The "Quantity" result shows exactly how many units your budget or face value allows.
                </InfoBox>
                <InfoBox type="tip">
                    <strong>Reverse Mode:</strong> In Budget→Face mode, the calculator calculates the cost of a single unit (Price + Commissions)
                    and divides your budget by this unit cost to find the maximum possible quantity.
                </InfoBox>

                <InfoBox type="note">
                    <strong>Data Refresh (Sync):</strong> The calculator uses an offline database of historical Treasury Bill auction results from the National Bank of Ethiopia (NBE) starting from <strong>August 2024</strong>.
                    <br /><br />
                    <strong>How it works:</strong> Developers execute <code>npm run sync-tbill</code> in the project terminal. This command triggers a specialized scraper that accesses the NBE website, extracts raw auction tables, handles structural inconsistencies, and appends new auction records into the dashboard's dataset (<code>data.json</code>), ensuring the predictive model is aware of the current market conditions.
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Prediction Model</strong>
                    <br />Based directly on the <code>predictNextYield()</code> function in <code>index.js</code>:
                    <br /><br />
                    Stage 1 — Holt's Linear Exponential Smoothing — explains the double-smoothing algorithm with the real parameter values (α = 0.7 for yields, α = 0.4 for supply/demand, β = 0.2–0.3) and the 18-record look-back window
                    <br /><br />
                    Stage 2 — Demand-Supply Sensitivity Adjustment — explains the baseline BTC of 1.20×, the −0.45% sensitivity factor, and how high/low demand nudges the yield forecast with a worked numeric example
                    <br /><br />
                    <strong>Prediction outputs — table mapping each output to where it appears in the UI</strong>
                    <table className="w-full mt-1 mb-2 text-[10px] border-collapse border border-blue-500/30">
                        <thead>
                            <tr className="bg-blue-900/20">
                                <th className="border border-blue-500/30 p-1 text-left font-bold text-blue-400">Output</th>
                                <th className="border border-blue-500/30 p-1 text-left font-bold text-blue-400">UI Location</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className="border border-blue-500/30 p-1">Yield</td>
                                <td className="border border-blue-500/30 p-1">Glowing "AI: X.XX%" badge next to Discount Rate</td>
                            </tr>
                            <tr>
                                <td className="border border-blue-500/30 p-1">BTC / Supply / Demand</td>
                                <td className="border border-blue-500/30 p-1">Internal (drives yield calculation)</td>
                            </tr>
                        </tbody>
                    </table>

                    <strong>Limitations</strong>
                    <div className="space-y-3 mt-2">
                        <p><strong>3-record minimum:</strong> The app’s math needs to see at least three past auctions to understand the "rhythm" of the market. If a specific T-Bill (like the 364-day one) hasn't been sold at least three times recently, the app won't make a guess because it doesn't have enough history to be helpful.</p>
                        <p><strong>Can't predict policy shocks:</strong> The app only knows what happened in the past. It has no way of knowing if the National Bank suddenly changes the law, if there is a major political announcement, or a sudden economic crisis. It’s like trying to predict the weather based only on yesterday's temperature—it can't "see" an unannounced storm coming.</p>
                        <p><strong>Shorter maturities more reliable:</strong> It is much easier to guess what will happen 28 days from now than it is to guess what will happen a year (364 days) from now. The shorter-term rates are usually more stable, so the app’s predictions for them are generally "closer to the pin" than for the long-term ones.</p>
                        <p><strong>Recalculated fresh every load:</strong> The app doesn't store "old" predictions. Every single time you open the page or hit refresh, the computer re-runs all its calculations from scratch using the most recent data it just scraped. You are always getting the most current math possible.</p>
                    </div>
                </InfoBox>
                <InfoBox type="note">
                    <strong>ISIN Accuracy:</strong> The ISIN number provided in the results is a mathematical prediction and may not always match official records. However, the <strong>ESX Symbol is always correct</strong>. For official ISIN verification, please visit <a href="https://csdtsega.nbe.gov.et" target="_blank" rel="noopener noreferrer" className="text-primary-400 underline hover:text-primary-300">csdtsega.nbe.gov.et</a> and filter the data using the ESX Symbol provided by this app.
                </InfoBox>
            </HelpSection>

            {/* Arbitrage */}
            <HelpSection
                id="fxcompare"
                title="Arbitrage"
                icon={ArrowRightLeft}
                isOpen={openSection === 'fxcompare'}
                onToggle={handleToggle}
            >
                <p>
                    Compare the historical returns of investing in Ethiopian Treasury Bills versus holding foreign currencies
                    (e.g., USD, EUR, GBP), Commodities (Gold, Silver, Platinum, Copper, Tin, Zinc, Lead, Nickel), or Cryptocurrency (Bitcoin) purchased on either the unofficial parallel (Black) market or official Bank rates.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Investment Modes:</p>
                    <ul className="space-y-3 text-xs">
                        <li className="flex gap-2">
                            <ArrowRight className="w-3 h-3 mt-1 text-emerald-500 shrink-0" />
                            <div>
                                <span className="font-bold text-white uppercase tracking-tight">Single Mode:</span>
                                <p className="text-neutral-400 mt-1">Simulates a one-time T-Bill purchase compared against holding an asset for exactly the same duration (e.g., 28 days or 364 days).</p>
                            </div>
                        </li>
                        <li className="flex gap-2">
                            <ArrowRight className="w-3 h-3 mt-1 text-emerald-500 shrink-0" />
                            <div>
                                <span className="font-bold text-white uppercase tracking-tight">Rolling Mode:</span>
                                <p className="text-neutral-400 mt-1">Simulates a long-term reinvestment strategy. Upon maturity, principal and interest are reinvested into the <em>next available auction</em>. This continues until the latest data point, comparing compounded totals against holding the asset over the entire period.</p>
                            </div>
                        </li>
                        <li className="flex gap-2">
                            <ArrowRight className="w-3 h-3 mt-1 text-emerald-500 shrink-0" />
                            <div>
                                <span className="font-bold text-white uppercase tracking-tight">Leverage Mode:</span>
                                <p className="text-neutral-400 mt-1">
                                    Analyzes the profitability of borrowing money to invest in higher-yielding fixed-income assets. Under this mode, you can select two targets:
                                </p>
                                <ul className="list-disc pl-5 mt-1 space-y-1 text-neutral-400 text-[11px]">
                                    <li><strong>T-Bill:</strong> Compares loan cost against a realistic bi-weekly rolling T-Bill reinvestment strategy following the bi-weekly NBE schedule.</li>
                                    <li><strong>Deposits:</strong> Compares loan cost against retail bank time deposits. Defaults to <strong>Full Term</strong> (a single unified deposit contract spanning the entire loan horizon, e.g. 7 Years), or selectable rolling tenures: <strong>1 Year</strong> (365-day banking year), <strong>6 Months</strong> (182d), or <strong>3 Months</strong> (91d).</li>
                                    <li><strong>Loan Extra / Total Payment (Deposits):</strong> When Time Deposits is selected, add extra periodic principal payments to the loan using the inline <strong>EXTRA / TOTAL</strong> toggle (enter the extra amount directly or set a target total periodic payment to compute the extra amount above the regular loan installment). Extra payments pay off the loan early and reduce total loan interest while the deposit continues running for the full <strong>Term (YR)</strong>, increasing Net Arbitrage Profit and lowering the Break-even Deposit Rate.</li>
                                    <li><strong>Deposit Interest & Tax Options:</strong> When Time Deposits is selected, customize the interest structure with <strong>Simple</strong> vs <strong>Compounding</strong> interest, <strong>Compounds</strong> frequency (from At Maturity to Daily), and a <strong>Deduction (%)</strong> rate.</li>
                                    <li><strong>Reinvestment Strategy & Compact Controls:</strong> Configure how returns are handled with space-saving single-row inline controls:
                                        <ul className="list-disc pl-5 mt-1 space-y-1 text-neutral-400 text-[10px]">
                                            <li><strong>% Rate:</strong> Specify a percentage (0% to 100%) of profit to reinvest using the compact 5% step buttons (<strong>&lt;</strong> / <strong>&gt;</strong>) or direct numeric input.</li>
                                            <li><strong>Fixed:</strong> Provides a dedicated toggle between <em>Reinvest</em> (fixed target reinvested) and <em>Deduct</em> (fixed cash deducted per period; under Compounding, deducted from principal <em>before</em> computing periodic net interest).</li>
                                            <li><strong>Payout / Pocketing Timing Toggle:</strong> Choose when profit pocketing and deductions are settled via the inline pill button:
                                                <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                                                    <li><em>Compounding (Default):</em> Profit pocketing or deductions are settled on every compounding period (e.g. daily or monthly). In <em>Deduct</em> mode, the fixed deduction is subtracted from the principal first before calculating periodic net interest.</li>
                                                    <li><em>End of Term:</em> Profit pocketing or withdrawals occur only at contract round maturity (annually for 1Y, semi-annually for 6M, quarterly for 3M, or at the end of the loan for Full Term), allowing interest to compound uninterrupted during the term.</li>
                                                </ul>
                                            </li>
                                        </ul>
                                    </li>
                                </ul>
                            </div>
                        </li>
                        <li className="flex gap-2">
                            <ArrowRight className="w-3 h-3 mt-1 text-emerald-500 shrink-0" />
                            <div>
                                <span className="font-bold text-white uppercase tracking-tight">Deposit Mode:</span>
                                <p className="text-neutral-400 mt-1">Compares the growth of a foreign currency deposit strategy (using configurable APR, compounding frequency, tax rate, and reinvestment rate) against an equivalent ETB local deposit strategy over a specified start and end period.</p>
                            </div>
                        </li>
                    </ul>
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">All Currency ROI Modal:</p>
                    <p className="text-xs text-neutral-400 mb-2">Click the <strong>"ALL"</strong> button next to the currency selector to open a comprehensive market overview. This power-user tool allows you to rank all 30+ supported assets (currencies, metals, and crypto) by their return on investment simultaneously.</p>
                    <FieldList fields={[
                        { name: 'Year + Month Picker', description: 'Select precise start and end periods using an intuitive two-step selection grid (Year → Month).' },
                        { name: 'Quick Presets', description: 'Instantly jump to standard windows like YTD (Year-to-Date), 1 Year, 2 Years, or All historical data.' },
                        { name: 'Expandable Cards', description: 'Click anywhere on a currency card to reveal detailed strategy insights, including ETB profit and percentage ROI.' },
                        { name: 'Asset Search', description: 'Instantly filter the ranking list to find specific currencies or commodities.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Investment Budget', description: 'The total amount in ETB you are considering for investment (acts as Loan Amount in Leverage Mode)' },
                        { name: 'Start Auction', description: 'The initial auction to begin the simulation. Defaults to approximately 6 months ago for relevant analysis.' },
                        { name: 'Currency / Asset', description: 'Choose between 20+ Foreign Currencies, 8 Metals/Commodities (Gold, Silver, Platinum, Copper, Tin, Zinc, Lead, Nickel), or Bitcoin (Crypto). Hidden in Leverage Mode.' },
                        { name: 'Tenure Strategy', description: '(Rolling & Leverage Modes) For T-Bills, choose whether to roll 28D, 91D, 182D, or 364D bills. For Deposits in Leverage Mode, defaults to Full Term (entire loan horizon), or choose 1 Year (365d), 6 Months (182d), or 3 Months (91d).' },
                        { name: 'Loan Rate & Term', description: '(Leverage Mode only) Annual interest rate and duration of the loan in years.' },
                        { name: 'Extra / Total Payment', description: '(Leverage Deposit only) Optional extra periodic payment toward the loan principal. Toggle between Extra Payment and Total Payment with live regular/extra/total previews; the deposit still runs for the full Term (YR).' },
                        { name: 'Reinvestment Strategy & Payout Timing', description: '(Leverage Mode only) Choose between % Rate (compact < / > steppers and direct input) and Fixed (Reinvest vs Deduct). For Deposits, click the inline payout pill to switch between "End of Term" and "Compounding".' },
                        { name: 'Rate Source', description: '(Deposit & Compare All Modes) Select whether to use unofficial parallel (Black) market rates or official bank exchange rates.' },
                        { name: 'Deposit Settings', description: '(Leverage Deposit only) Configure Interest Type (Simple vs Compounding), Compounds frequency, and Deduction (%) rate.' },
                        { name: 'Inflation (Optional)', description: '(Leverage Mode only) Toggle Inflation On/Off to enter an annual inflation rate (%). Discounts both periodic loan payments and investment proceeds (withdrawn cash at each round\'s maturity and final balance) into today\'s ETB.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Winner Badge', description: 'Identifies which strategy (T-Bill or Asset) yielded higher profit over the horizon' },
                        { name: 'End Value', description: 'The final ETB value received (compounded in Rolling mode). In Leverage mode, this includes the final matured investment balance plus all accumulated pocketed cash.' },
                        { name: 'Break-even Rate', description: 'The critical rate where strategies yield zero net advantage. In Rolling mode, it shows the asset price required to match T-Bills; in Leverage mode, it shows the T-Bill or Deposit rate required to cover total loan repayment (automatically lowered when extra loan payments save interest).' },
                        { name: 'Loan Cost & Accelerated Payoff', description: '(Leverage Mode) Shows regular periodic payment, total interest, and total repayment. When extra loan payments are applied in Deposit leverage, also displays Extra Pmt, Total Pmt, accelerated Payoff periods, and Interest Saved (and includes them in CSV, Excel, and PDF exports). When optional Inflation is enabled, also displays Real Cost, Real Value, Real Net Profit, and Real Net ROI (Today\'s ETB) alongside nominal figures and in all exports.' },
                        { name: 'Strategy Breakdown', description: 'A detailed log showing the Auction Date, Maturity, Yield, Quantity, Profit (Net Interest for Deposits), and Leftover Cash for every reinvestment round. Displays the exact breakdown of Reinvested, Deduction, and Pocketed cash. If a Deduction is applied to Deposits, it also breaks down each round\'s Gross Interest and Tax Paid.' }
                    ]} />
                </div>

                <InfoBox type="note">
                    <strong>Auction Schedule:</strong> Leverage simulations follow the official NBE bi-weekly schedule (Wednesdays every 14 days, referenced from April 01, 2026).
                    A <strong>1-day safety buffer</strong> is applied: if the simulation starts on or within 24 hours of an auction, it waits for the next scheduled date to ensure realistic participation timing.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Efficient Analysis:</strong> The dashboard defaults to a <strong>6-month lookback</strong> window to provide immediately relevant data. Use the "ALL" modal to quickly identify which assets have been outperforming T-Bills in recent months.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Real-Time Data:</strong> Rates are available from <strong>January 2023</strong>. Historical FX rates (prior to May 2026) come from <code>ethioblackmarket.com</code>, the rate for May 2026 is calculated dynamically using the live Telegram Wallet P2P average rate conversion, and rates starting from June 2026 are synced directly from <code>egcurrency.com</code> (with missing currencies estimated using standard global exchange rates). Metal prices (Gold, Silver, Platinum, Copper, Tin, Zinc, Lead, Nickel) come from the <code>World Bank CMO Monthly Prices</code> dataset, and Bitcoin from <code>Yahoo Finance</code>. All are converted to ETB based on parallel market averages for accuracy.
                </InfoBox>

                <InfoBox type="note">
                    <strong>Data Refresh (Sync):</strong> Run <code>npm run sync-all</code> in the terminal to update all FX, Metals, Bitcoin, official Bank rates, and T-Bill data. The app uses local <code>fxData.json</code> and <code>bankFxData.json</code> databases for speed and offline reliability.
                </InfoBox>

                <InfoBox type="note">
                    <strong>Commission Fees:</strong> T-Bill calculations assume a standard 0.105% total commission fee on the purchase price (comprising the 0.1% broker commission, 0.005% ECMA fee, and any other charges that may be added later), matching the default setting in the main T-Bill tab.
                </InfoBox>
            </HelpSection>

            {/* Ride Fare Calculator */}
            <HelpSection
                id="transport"
                title="Ride Fare Calculator"
                icon={Car}
                isOpen={openSection === 'transport'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate fuel costs and a reasonable fare for transport. Supports both Single-Trip
                    and Multi-Trip modes with up to 5 intermediate stopovers, Google Maps
                    integration for automatic distance lookup, interactive route maps with live
                    traffic visualization, and alternate route comparison — all in one tab.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Calculation Modes & Trips:</p>
                    <FieldList fields={[
                        { name: 'Single vs Multi-Trip', description: 'Toggle between a direct Single-Trip and a sequential Multi-Trip using the pill-style selector at the top header next to the Info button.' },
                        { name: 'Inputs → Price', description: 'Enter distance, fuel details, and service multiplier and wait time multiplier to calculate the fare' },
                        { name: 'Price → Breakdown', description: 'Enter a known fare to reverse-calculate fuel cost, net gain, and implied service multiplier' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Google Maps & Multi-Stop Autocomplete:</p>
                    <FieldList fields={[
                        { name: 'From / To', description: 'Type an address and select from autocomplete suggestions. Locations are restricted to Ethiopia.' },
                        { name: 'Stopovers (+ Add Stopover)', description: 'In Multi-Trip mode, add up to 5 intermediate stopovers. Autocomplete inputs have full width and can be removed using the trash button.' },
                        { name: 'Sequential Leg Metrics', description: 'Displays clear, bold HSL-colored badges (e.g., "🚗 X.X km • Y mins") in dedicated spacing rows between each input leg to prevent overlapping text.' },
                        { name: 'State & Toggle Integrity', description: 'Switching between Single and Multi-Trip modes retains all input values and preserves the exact friendly location names selected from suggestions.' },
                        { name: 'Quick Clear', description: 'Click the Map Pin icon in the From/To fields to instantly clear the location and focus the input' },
                        { name: 'Auto-Distance', description: 'When endpoints are selected, driving distance and travel times are fetched automatically via the Distance Matrix API' },
                        { name: '⇅ Swap Button', description: 'Click the swap icon between From and To fields to instantly reverse your origin and destination.' },
                        { name: '📍 Current Location', description: 'Auto-detects your GPS position on launch. Uses the Places API to resolve your coordinates to the nearest building or POI name (e.g., "Marketing Complex") with Geocoder fallback.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Map & Multi-Stop Waypoint Routing:</p>
                    <FieldList fields={[
                        { name: 'Multi-Stop Path Routing', description: 'Draws the complete path sequentially through all intermediate stopovers on the map, rather than a straight direct line.' },
                        { name: 'Amber Waypoint Markers', description: 'Renders green markers for Origin, red for Destination, and dedicated amber markers for all resolved stopovers.' },
                        { name: 'Combined Turn-by-Turn Steps', description: 'Consolidates driving steps across all legs, inserting formatted milestone banners (e.g. "Reach Stopover: [Location Name]") at each intermediate stop.' },
                        { name: 'Google Maps GPS Handoff', description: 'Clicking the Navigate button compiles the entire stop sequence with intermediate waypoints and pre-loads it directly in Google Maps for active voice GPS.' },
                        { name: 'View Map & Alternate Routes', description: 'Appears when endpoints are populated. Opens a full-screen interactive map overlay directly within the Ride tab.' },
                        { name: 'Traffic-Aware Routing', description: 'Routes are color-coded: blue (normal), yellow (slow), red (traffic jam).' },
                        { name: 'Alternative Routes', description: 'Up to 3 routes are shown with labels like Suggested, Shortest, Fastest, or Economical. Grey lines on the map indicate alternate paths — tap any to switch routes.' },
                        { name: 'SMS Button', description: 'Generates a professional trip summary message (for the passenger) with fare, distance, and payment options (TeleBirr, CBE, or Cash).' },
                        { name: 'Live Button', description: 'Opens the Live Fare Tracker for real-time GPS tracking (see below).' },
                        { name: 'Log Button', description: 'Opens the Manual Trip Log for offline entry and profitability analysis (see below).' },
                        { name: '← Back Button', description: 'Return to the calculator with your selected route data preserved.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Live Fare Tracker (GPS):</p>
                    <p className="text-xs mb-2">Track your trip in real-time using your device's GPS. Perfect for verifying distances and calculating fares on the go. Supports up to 5 individual stops per session.</p>
                    <FieldList fields={[
                        { name: 'Multi-Stop Support', description: 'Add up to 5 distinct journey legs. Each stop tracks its own distance, wait time, and fare independently.' },
                        { name: 'Total View', description: 'Switch to "Total" mode to see a combined summary of all stops, total session duration, and grand total fare.' },
                        { name: 'Integrated Tracking Control', description: 'The "Start/Stop Tracking" button is integrated directly into the Fare Card. Click the Play/Square icon to control your session.' },
                        { name: 'Wait Time Detection', description: 'Automatically detects when the vehicle is moving below 5 km/h to accumulate wait time charges.' },
                        { name: 'Running Fare', description: 'A large, live display of the fare, updated every second based on distance and wait time.' },
                        { name: 'GPS Accuracy', description: 'A real-time indicator (± meters) shows the reliability of your GPS fix.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Navigation Mode (Mission Control):</p>
                    <p className="text-xs mb-2">An immersive "Heads-Up Display" for the driver. Access it by clicking the Map icon in the Live Fare header.</p>
                    <FieldList fields={[
                        { name: 'Direct Header Controls', description: 'Quick-access buttons for Auto-Center, Rotation, and Map Theme are available directly in the top header.' },
                        { name: 'Recenter Map', description: 'The Target icon snaps the view back to your position and re-enables Auto-Follow mode.' },
                        { name: 'Rotation Lock', description: 'Toggle the Compass icon to switch between Heading-Up (Follow) and North-Up (Locked) map orientation.' },
                        { name: 'Day/Night Mode', description: 'The Sun/Moon icon allows manual switching between light and dark map themes for better visibility.' },
                        { name: 'Immersive View', description: 'Stats are moved to the extreme edges and buttons are integrated into cards to maximize the visible map area for safer driving.' },
                        { name: 'Pulsing Marker', description: 'Your position is marked by a center-locked pulsing ball that changes state based on whether tracking is active.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Trip Log (Manual Entry):</p>
                    <p className="text-xs mb-2">Record past trips or estimate costs without GPS. Supports two distinct entry modes for maximum flexibility.</p>
                    <FieldList fields={[
                        { name: 'Odo Entry', description: 'Enter specific Start and End Odometer readings to calculate distance. Best for formal vehicle logbooks.' },
                        { name: 'Total Distance', description: 'Enter the total kilometers traveled directly. Useful when readings or specific times are unknown.' },
                        { name: 'Header Toggle', description: 'Quickly switch between Odo and Total modes using the compact toggle in the modal header.' },
                        { name: 'Fixed Layout', description: 'The "Total Amount Received" and results sections remain stationary across both modes for a stable, jump-free experience.' },
                        { name: 'Analytics', description: 'Calculates Fuel Cost, Net Gain (One-Way and Round-Trip), and Gross Yield (ETB/Km) based on your inputs.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Inputs:</p>
                    <FieldList fields={[
                        { name: 'Distance (Km)', description: 'Trip distance — auto-filled from Maps or the Driving view, or entered manually' },
                        { name: 'Fuel Cost / L', description: 'Current price of fuel per liter (default 145 ETB)' },
                        { name: '1× / 2× Toggle', description: 'Switch between one-way and round-trip fare calculation. Round-trip doubles the fuel cost component of the fare.' },
                        { name: 'Wait Multiplier', description: 'Factor applied to estimated travel time (+10% buffer) to calculate total charge for wait time (default 2.5)' },
                        { name: 'Service Multiplier', description: 'Multiplier for maintenance, time, and profit (range: 2.55 – 4.5×, default 3×). Only in Inputs → Price mode.' },
                        { name: 'Price to Charge', description: 'The known fare amount. Only in Price → Breakdown mode.' }
                    ]} />
                </div>

                <InfoBox type="note">
                    <strong>Mileage (L/Km):</strong> Fixed at 0.10 L/Km — the baseline fuel consumption rate used in all fare calculations. This value is not editable and represents a standard vehicle efficiency.
                </InfoBox>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results & Hierarchical Tree:</p>
                    <FieldList fields={[
                        { name: 'Interactive Tree Summary', description: 'In Multi-Trip mode, renders an expandable tree view of your complete journey. Shows total aggregate metrics alongside individual leg breakdowns.' },
                        { name: 'Aggregate Calculations', description: 'Out-of-pocket fuel costs, wait time charges, passenger splits, net gains, and competitor comparisons are calculated using the full multi-leg distance and duration sums.' },
                        { name: 'Route & Drive Time', description: 'Shows the origin → destination names with estimated drive time. Appears when a Google Maps route is active.' },
                        { name: 'Wait Time Charge', description: 'Total charge for wait time — estimated travel time + 10% buffer, multiplied by the Wait Multiplier. Added to the fare. Only shown when using Google Maps route.' },
                        { name: 'Total to Charge', description: 'The recommended fare (forward mode) or the entered fare (reverse mode), including wait time charge' },
                        { name: 'Per Head', description: 'Price divided by 4 passengers for cost-sharing' },
                        { name: 'Fuel Cost', description: 'Distance × Mileage × Fuel Cost per Liter (always shown as round-trip for true out-of-pocket cost)' },
                        { name: 'Net Gain', description: 'Total to Charge minus Total Fuel Cost. Displayed as (One-way / Round-trip) for better comparison.' },
                        { name: 'Revenue / Km', description: 'Total to Charge per kilometer' },
                        { name: 'Gain / Km', description: 'Net Gain per kilometer' },
                        { name: 'Service ×', description: 'In reverse mode, shows what service multiplier the entered fare represents.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Market Comparison (External Apps):</p>
                    <p className="text-xs mb-2">Compare your calculated fare against real-time estimates from popular ride-sharing services. Appears whenever distance and time are available.</p>
                    <FieldList fields={[
                        { name: 'Market Comparison Toggle', description: 'Click the "Market Comparison" header at the bottom to expand/collapse detailed price breakdowns.' },
                        { name: 'Ride App Estimate', description: 'Calculated using market standard rates: 260 ETB flag down, 24 ETB/Km, and 5 ETB/Min waiting time.' },
                        { name: 'Feres Estimate', description: 'Calculated using value rates: 110 ETB flag down, 16 ETB/Km, 1 ETB/Min waiting time, plus a 7% booking fee on the total.' },
                        { name: 'Savings vs [Provider]', description: 'A live indicator showing how much cheaper (or more expensive) your calculated fare is compared to each external service.' },
                        { name: 'Compact Header', description: 'When collapsed, the header displays current totals for both providers side-by-side for quick reference.' }
                    ]} />
                </div>

                <InfoBox type="formula">
                    <strong>Price to Charge = (Distance × Mileage × Fuel Cost) × Service Multiplier + Wait Time Charge</strong>
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Market Validation:</strong> Use the Market Comparison to ensure your custom "Service Multiplier" results in a fare that is competitive with local market apps while still covering your operating costs.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Map Overlay:</strong> The interactive map is embedded directly within the Ride tab as an overlay — no need to switch tabs. Select a route on the map and it automatically syncs back to your fare calculation.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>No API Key?</strong> The calculator works without Google Maps — just enter the distance manually. The From/To inputs and map features only appear when a valid Google Maps API key is configured.
                </InfoBox>
            </HelpSection>

            {/* History */}
            <HelpSection
                id="history"
                title="History"
                icon={History}
                isOpen={openSection === 'history'}
                onToggle={handleToggle}
            >
                <p>
                    The History feature automatically tracks and stores all your calculations. Access your history
                    from the main History tab or directly from any calculator using the "View History" link.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Features:</p>
                    <FieldList fields={[
                        { name: 'Auto-Save', description: 'Every time you click "Calculate", the result is added to your history' },
                        { name: 'Module Tracking', description: 'Each entry is labeled with the calculator used (TVM, Loan, etc.)' },
                        { name: 'Timestamp', description: 'See exactly when each calculation was performed' },
                        { name: 'Persistence', description: 'Your history is saved locally on your device and remains available even after refreshing' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Accessing History:</p>
                    <ul className="space-y-2 text-xs">
                        <li className="flex gap-2">
                            <History className="w-4 h-4 text-primary-400 shrink-0" />
                            <div>
                                <span className="font-bold text-white">History Tab:</span> View all calculations from every module in one place.
                            </div>
                        </li>
                        <li className="flex gap-2">
                            <History className="w-4 h-4 text-primary-400 shrink-0" />
                            <div>
                                <span className="font-bold text-white">View History Link:</span> Each calculator has a "View History" link that opens a filtered overlay showing only that module's calculations.
                            </div>
                        </li>
                    </ul>
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Managing History:</p>
                    <ul className="space-y-2">
                        <li className="flex gap-2">
                            <Trash2 className="w-4 h-4 text-red-400 shrink-0" />
                            <div className="text-xs">
                                <span className="font-bold text-white">Clear All:</span> Use the trash icon in the main History tab to delete all saved calculations.
                            </div>
                        </li>
                        <li className="flex gap-2">
                            <Trash2 className="w-4 h-4 text-red-400 shrink-0" />
                            <div className="text-xs">
                                <span className="font-bold text-white">Clear by Module:</span> In the View History overlay, click "Clear History" to remove only that calculator's entries while preserving others.
                            </div>
                        </li>
                    </ul>
                </div>

                <InfoBox type="tip">
                    <strong>Quick Access:</strong> Look for the "View History" link in each calculator's results section or header area to quickly review past calculations for that specific tool.
                </InfoBox>

                <InfoBox type="note">
                    <strong>History Tab Position:</strong> The History tab is always positioned last in the navigation bar and cannot be reordered.
                </InfoBox>
            </HelpSection>

            {/* Settings */}
            <HelpSection
                id="settings"
                title="Settings"
                icon={Settings}
                isOpen={openSection === 'settings'}
                onToggle={handleToggle}
            >
                <p>
                    Customize your app experience by choosing which calculator tabs are visible and
                    arranging them in your preferred order. Access Settings by clicking the gear icon
                    in the app header.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Tab Visibility:</p>
                    <FieldList fields={[
                        { name: 'Toggle On/Off', description: 'Use the toggle switch next to each tab to show or hide it' },
                        { name: 'Minimum Tabs', description: 'At least 5 tabs must remain visible at all times' },
                        { name: 'Maximum Tabs', description: 'Up to 7 tabs can be displayed simultaneously' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Tab Reordering:</p>
                    <FieldList fields={[
                        { name: 'Up/Down Arrows', description: 'Click the arrows next to each tab to change its position in the navigation bar' },
                        { name: 'History Position', description: 'The History tab is always positioned last and cannot be reordered' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Available Tabs:</p>
                    <ul className="space-y-1 text-xs">
                        <li>• <strong>TVM</strong> - Time Value of Money</li>
                        <li>• <strong>Goal</strong> - Goal Planner</li>
                        <li>• <strong>Loan</strong> - Loan Calculator</li>
                        <li>• <strong>Pension</strong> - Ethiopian Pension Calculator</li>
                        <li>• <strong>Inflation</strong> - Ethiopian Birr Inflation Calculator</li>
                        <li>• <strong>Cash Flow</strong> - NPV, IRR & cash flow analysis</li>
                        <li>• <strong>Bond</strong> - Bond pricing & yields</li>
                        <li>• <strong>Rate Converter</strong> - Interest rate conversions</li>
                        <li>• <strong>Ride</strong> - Ride Fare Calculator</li>
                        <li>• <strong>T-Bill</strong> - Treasury Bill calculator</li>
                        <li>• <strong>FX-VS</strong> - FX vs T-Bill comparison</li>
                        <li>• <strong>History</strong> - View past calculations</li>
                    </ul>
                </div>

                <InfoBox type="tip">
                    <strong>Persistence:</strong> Your settings are saved locally and will persist
                    even after closing the app or refreshing the page.
                </InfoBox>

                <InfoBox type="note">
                    <strong>Auto-Swap:</strong> If you try to enable an 8th tab, the first enabled tab
                    (other than the one being enabled) will automatically be disabled to maintain the maximum of 7.
                </InfoBox>
            </HelpSection>

            {/* Data Synchronization */}
            <HelpSection
                id="sync"
                title="Data Synchronization (Sync)"
                icon={Activity}
                isOpen={openSection === 'sync'}
                onToggle={handleToggle}
            >
                <p>
                    The app uses local datasets (<code>data.json</code>, <code>fxData.json</code>) to ensure maximum speed, offline capability, and precise financial modeling. These datasets are updated through developer-run synchronization scripts.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Sync Commands:</p>
                    <FieldList fields={[
                        { name: 'npm run sync-tbill', description: 'Scrapes the NBE website for latest Treasury Bill auction results (Starts from Aug 2024). Updates cut-off yields and supply/demand metrics.' },
                        { name: 'npm run sync-fx', description: 'Fetches parallel market rates prior to May 2026, uses Telegram P2P for May 2026, and starting from June 2026 syncs from egcurrency.com using USD/ETB conversion for missing currencies.' },
                        { name: 'npm run sync-metals', description: 'Downloads the World Bank CMO Monthly Prices Excel dataset and extracts prices for 8 metals (Gold, Silver, Platinum, Copper, Lead, Tin, Nickel, Zinc). Prices are converted to ETB using the latest parallel USD rate.' },
                        { name: 'npm run sync-btc', description: 'Updates historical Bitcoin prices from Yahoo Finance (Starts from Jan 2023) and converts them to ETB using the latest parallel rates.' },
                        { name: 'npm run sync-inflation', description: 'Updates historical Ethiopian and USA inflation rates (Starts from 1966). Re-calculates CAGR and ARIMA forecast baselines.' },
                        { name: 'npm run sync-all', description: 'Executes all sync scripts in sequence (tbill → fx → metals → btc → inflation). This is the recommended way to maintain the entire application data stack.' }
                    ]} />
                </div>

                <InfoBox type="note">
                    <strong>Incremental Updates:</strong> All sync scripts are designed to be "non-destructive." They merge new records into the existing local databases without deleting historical data, ensuring your comparisons can always reach back to the beginning of the available records.
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Update Frequency:</strong> T-Bill auctions occur bi-weekly, while FX and Inflation data are typically updated monthly. Run <code>sync-all</code> periodically to ensure the predictive AI models have enough data to maintain accuracy.
                </InfoBox>
            </HelpSection>

            {/* Tax Calculator */}
            <HelpSection
                id="tax"
                title="Tax Calculator"
                icon={Landmark}
                isOpen={openSection === 'tax'}
                onToggle={handleToggle}
            >
                <p>
                    Calculate taxes across various income streams based on the latest
                    Ethiopian Tax Proclamation No.1395/2025.
                </p>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Modes:</p>
                    <FieldList fields={[
                        { name: 'Salary', description: 'Calculates Employment Income Tax, 7% Pension contribution, and Total Deductions. Includes a Taxable Allowance field for non-pensionable income.' },
                        { name: 'Rent', description: 'Calculates Rental Income Tax. Tax is applied to 50% of the annualized gross rent (allowing a 50% standard deduction).' },
                        { name: 'Business', description: 'Calculates Business Income Tax for individual taxpayers (sole proprietorships/Category A) using annual brackets.' },
                        { name: 'Sales', description: 'Calculates Category B Gross Sales/Receipts Tax based on flat bracket-based rates.' },
                        { name: 'Chance', description: 'Calculates tax on winnings from games of chance (flat 20%).' },
                        { name: 'Capital', description: 'Calculates Capital Gains Tax on disposal of assets using the inflation-adjusted formula.' },
                        { name: 'Interest', description: 'Calculates flat withholding tax on interest income from savings deposits (flat 10% under Proclamation No.1395/2025).' },
                        { name: 'Dividend', description: 'Calculates flat withholding tax on dividend income from company shares (flat 15% under Proclamation No.1395/2025).' },
                        { name: 'Brokerage', description: 'Calculates capital market brokerage commissions and statutory charges (VAT, ESX exchange, and ECMA regulatory fees) based on actual CBE Capital Investment Bank S.C. transactions. Other Investment banks and Brokers may have different rates. Based on current 2026 rates, they are following the same payment percentages for each category of payment. Note: The rates for each category of payment are as follows: Buy/Sale of Shares(0.5%), Subscription of new share(0.5%), Subscription of Treasury Bill(0.1%). The "Fixed Income" security type covers corporate bonds, government bonds traded on the secondary market, debentures, sukuk, and other debt securities listed or traded on the ESX. This is distinct from the "Treasury Bill" type, which applies only to primary market T-Bill subscriptions through NBE auctions.' }
                    ]} />
                </div>

                <div className="pt-2">
                    <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Results:</p>
                    <FieldList fields={[
                        { name: 'Gross Amount', description: 'Your inputted gross amount (e.g. Gross Salary, Rent, Wins, consideration, or gross Interest/Dividend). In Salary mode, both monthly and annual figures are displayed.' },
                        { name: 'Pension', description: 'Calculated employee pension contribution (7% of gross, Salary mode only). Displays both monthly and annual figures.' },
                        { name: 'Tax Amount', description: 'Calculated tax based on the selected mode. In Salary mode, displays both monthly and annual figures.' },
                        { name: 'Total Deduction', description: 'The sum of employment tax and pension contribution (Salary mode only). Displays both monthly and annual figures.' },
                        { name: 'Quarterly Payment', description: 'Calculated rental tax payable every quarter (Annual Tax divided by 4, Rent mode only).' },
                        { name: 'Net Income', description: 'Gross amount minus tax (and pension if applicable). In Salary mode, displays both monthly and annual figures.' }
                    ]} />
                </div>

                <InfoBox type="formula">
                    <strong>Employment Tax Brackets:</strong>
                    <br />0 - 2,000 ETB: 0%
                    <br />2,001 - 4,000 ETB: 15% - 300
                    <br />4,001 - 7,000 ETB: 20% - 500
                    <br />7,001 - 10,000 ETB: 25% - 850
                    <br />10,001 - 14,000 ETB: 30% - 1350
                    <br />Over 14,000 ETB: 35% - 2050
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Rental Income Tax Brackets (Annual):</strong>
                    <br /><span className="text-[10px] text-neutral-400">Note: Applied to exactly 50% of the annualized gross rental income.</span>
                    <br /><span className="text-[10px] text-neutral-400">Quarterly Payment: Total Annual Tax divided by 4.</span>
                    <br />0 - 24,000 ETB: 0%
                    <br />24,001 - 48,000 ETB: 15% - 3600
                    <br />48,001 - 84,000 ETB: 20% - 6000
                    <br />84,001 - 120,000 ETB: 25% - 10200
                    <br />120,001 - 168,000 ETB: 30% - 16200
                    <br />Over 168,000 ETB: 35% - 24600
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Business Income Tax Brackets (Annual):</strong>
                    <br /><span className="text-[10px] text-neutral-400">Note: Applied to individual business owners (Category "A" / "C" sole proprietors).</span>
                    <br />0 - 24,000 ETB: 0%
                    <br />24,001 - 48,000 ETB: 15% - 3600
                    <br />48,001 - 84,000 ETB: 20% - 6000
                    <br />84,001 - 120,000 ETB: 25% - 10200
                    <br />120,001 - 168,000 ETB: 30% - 16200
                    <br />Over 168,000 ETB: 35% - 24600
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Category B Sales Tax Brackets (Annual Gross Sales):</strong>
                    <br /><span className="text-[10px] text-neutral-400">Note: Flat tax on total annual gross receipts under Proclamation No.1395/2025.</span>
                    <br />0 – 100,000 ETB: 2%
                    <br />100,001 – 500,000 ETB: 3%
                    <br />500,001 – 1,000,000 ETB: 5%
                    <br />1,000,001 – 1,500,000 ETB: 7%
                    <br />1,500,001 – under 2,000,000 ETB: 9%
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Capital Gains Tax Formula:</strong>
                    <br />Taxable Gain = C - (A + B)
                    <br />• C = Selling Price (Consideration)
                    <br />• A = Purchase Price (Original Cost)
                    <br />• B = 30% Inflation Adjustment (A × 30%)
                    <br />Tax Owed = Taxable Gain × 15%
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Interest & Dividend Income Tax Rates:</strong>
                    <br />• Interest Income Tax: 10% flat rate (withholding on savings deposits)
                    <br />• Dividend Income Tax: 15% flat rate (withholding on distributions)
                </InfoBox>

                <InfoBox type="formula">
                    <strong>Brokerage & Market Charges:</strong>
                    <br />• <strong>Equity (Main Market):</strong> 1.6% commission + 15% VAT on commission, 0.36% ESX exchange fee, 0.15% ECMA regulatory fee
                    <br />• <strong>Equity (OTC / Unlisted):</strong> 2.0% commission + 15% VAT on commission, 0.50% ESX exchange fee, 0.15% ECMA regulatory fee
                    <br />• <strong>Mutual Funds & ETFs:</strong> 2.0% commission + 15% VAT on commission, 0.36% ESX exchange fee, 0.15% ECMA regulatory fee
                    <br />• <strong>Corporate Bonds / Fixed Income:</strong> 0.1% commission + 15% VAT on commission, 0.021% ESX exchange fee, 0.005% ECMA regulatory fee
                    <br />• <strong>T-Bill (Primary Market):</strong> 0.1% commission + 15% VAT on commission, 0% ESX exchange fee (exempt), 0.005% ECMA regulatory fee
                    <br /><span className="text-[10px] text-neutral-400">Note: Transactions calculate the total settlement cost (Transaction Value + Brokerage + VAT + ESX + ECMA).</span>
                </InfoBox>
            </HelpSection>

            {/* Common Concepts */}
            <HelpSection
                id="concepts"
                title="Financial Concepts"
                icon={Lightbulb}
                isOpen={openSection === 'concepts'}
                onToggle={handleToggle}
            >
                <div className="space-y-4">
                    <div>
                        <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Time Value of Money</p>
                        <p className="text-xs text-neutral-400">
                            Money available today is worth more than the same amount in the future because
                            it can be invested to earn returns. This is the foundation of all financial calculations.
                        </p>
                    </div>

                    <div>
                        <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Present Value vs Future Value</p>
                        <p className="text-xs text-neutral-400">
                            PV is what a future sum is worth today. FV is what a current amount will grow to
                            in the future. They are related by the interest rate and time period.
                        </p>
                    </div>

                    <div>
                        <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Ordinary Annuity vs Annuity Due</p>
                        <p className="text-xs text-neutral-400">
                            Ordinary annuity (END): Payments at the end of each period (most loans).
                            Annuity due (BEGIN): Payments at the beginning of each period (rent, leases).
                        </p>
                    </div>

                    <div>
                        <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">APR vs EAR</p>
                        <p className="text-xs text-neutral-400">
                            APR (Annual Percentage Rate) is the stated nominal rate.
                            EAR (Effective Annual Rate) is the actual rate accounting for compounding.
                            EAR is always ≥ APR.
                        </p>
                    </div>

                    <div>
                        <p className="font-bold text-white text-xs uppercase tracking-wider mb-2">Compound vs Simple Interest</p>
                        <p className="text-xs text-neutral-400">
                            Simple interest: Interest calculated only on the principal.
                            Compound interest: Interest calculated on principal plus accumulated interest.
                            Compound interest grows faster over time.
                        </p>
                    </div>
                </div>
            </HelpSection>

            {/* Yehulu SACCO Projection */}
            <HelpSection
                id="sacco"
                title="Yehulu SACCO Projection"
                icon={PiggyBank}
                isOpen={openSection === 'sacco'}
                onToggle={handleToggle}
            >
                <p>
                    Models multi-account wealth growth across your <strong>Digital</strong>, <strong>Share</strong>, and <strong>Regular</strong> SACCO accounts, incorporating Ethiopian tax rules, standing daily sweeps, and Class F → A tier requirements.
                </p>

                <FieldList
                    fields={[
                        {
                            name: 'Starting Digital / Share / Regular',
                            description: 'Your initial balances in ETB. Starting Share and Starting Regular display live required-minimum badges (Req ≥X) based on your Starting Digital balance and selected APR class.'
                        },
                        {
                            name: 'Monthly Deposit',
                            description: 'Gross monthly deposit into your Digital account. The Net badge shows remaining cash after monthly standing sweeps (Monthly Deposit − Total Monthly Sweep).'
                        },
                        {
                            name: 'Digital APR (%)',
                            description: 'Nominal annual rate compounded daily, net of 10% withholding tax. Use the < and > arrows to cycle through Class F (25%) to Class A (50%) tiers, or type any custom rate.'
                        },
                        {
                            name: 'Share Dividend (%)',
                            description: 'Gross annual dividend rate on Shares. The 15% dividend tax applies only when transferred to Digital; dividends reinvested into Share are tax-exempt.'
                        },
                        {
                            name: 'Daily → Share / Daily → Regular',
                            description: 'Standing daily deductions swept from Digital into Share (default 150 ETB/day = +4,500/mo) and Regular (default 100 ETB/day = +3,000/mo).'
                        },
                        {
                            name: 'Time Horizon & Dividend Payout',
                            description: 'Projection length (1–30 years) and whether Share dividends are reinvested into Shares tax-free (default) or transferred to your Digital balance (after 15% dividend tax).'
                        },
                        {
                            name: 'Inflation (Optional) & Calculate',
                            description: 'Toggle Inflation On/Off to enter an annual inflation rate (%). Click Calculate to display the projection — when Inflation is On, Total Wealth, Net Profit, ROI, account balances, the interactive chart, and the Year-by-Year table all update to real (today\'s ETB) values with nominal figures shown for reference.'
                        },
                        {
                            name: 'Class Progress Mode',
                            description: 'Switch to the Class Progress tab at the top to calculate your required monthly/daily transfers from your Monthly Salary and evaluate monthly progression to the next interest class. Includes a one-tap button to apply the calculated sweeps and target class APR directly into Projection mode.'
                        }
                    ]}
                />

                <InfoBox type="formula">
                    <strong>Monthly Class Progression Criteria (100% Total):</strong><br />
                    • <strong>Digital → Regular (30%):</strong> 3% of monthly salary ÷ 30 transferred daily<br />
                    • <strong>Digital → Share (20%):</strong> 3% of monthly salary ÷ 30 transferred daily<br />
                    • <strong>Additional Digital Deposit (30%):</strong> 3% of monthly salary deposited monthly<br />
                    • <strong>Invite People (15%):</strong> 1% per person invited per month (up to 15 people)<br />
                    • <strong>Constructive Comments (5%):</strong> Giving constructive feedback to the SACCO<br />
                    <strong>Monthly Thresholds:</strong> F (≥40%), E (≥50%), D (≥60%), C (≥70%), B (≥80%), A (≥90%).
                </InfoBox>

                <InfoBox type="formula">
                    <strong>After-Tax Effective Rates (365-Day Calendar Year):</strong><br />
                    • <strong>Digital Net Daily Rate:</strong> (APR × 0.90) / 365 (daily sweeps are deducted from Digital <em>before</em> computing daily net interest)<br />
                    • <strong>Share Net Yield:</strong> Gross Dividend × 0.85 when transferred to Digital (15% tax); 100% of Gross Dividend when reinvested in Share (tax-exempt)<br />
                    • <strong>Regular Net EAR:</strong> (1 + (10% × 0.90) / 2)<sup>2</sup> − 1 = 9.20%
                </InfoBox>

                <InfoBox type="note">
                    <strong>Class Hierarchy (F → A):</strong> Requires ≥1% of Digital in Regular savings plus a Share-to-Digital ratio of 1/60 (Class F, 25%) up to 1/10 (Class A, 50%). Expand <strong>Class F → A Hierarchy</strong> to view Blended Net EARs and tap any row to apply its APR.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Next 30 Days Daily Balances Modal:</strong> Tap the calendar icon in the header or <strong>View Next 30 Days Daily Balances</strong> on the summary card to see a day-by-day 30-day table (Digital, Share, Regular, and Total). Each day deducts the daily sweeps from Digital first, then applies daily net interest to Digital only (Share and Regular reflect daily sweeps only, excluding annual dividends and semi-annual interest), with the Monthly Deposit credited on Day 30.
                </InfoBox>

                <InfoBox type="tip">
                    <strong>Interactive Chart &amp; Labels:</strong> Hover or tap any year on the projection chart to inspect exact account balances. Click any input label to clear and focus the field immediately.
                </InfoBox>
            </HelpSection>

            {/* Tips & Best Practices */}
            <HelpSection
                id="tips"
                title="Tips & Best Practices"
                icon={Lightbulb}
                isOpen={openSection === 'tips'}
                onToggle={handleToggle}
            >
                <div className="space-y-3">
                    <InfoBox type="tip">
                        <strong>Click Label to Clear:</strong> Standardized interaction across all calculators!
                        Click any input field's <strong>label</strong> to instantly clear it and focus the
                        input. The field stays blank while focused and only defaults to 0 when you
                        leave the field (blur) without entering data. (Note: Date and Location fields are excluded).
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>Double-Click / Long-Press to Copy:</strong> Every data field (input and result)
                        supports quick copying. Double-click on Desktop or long-press on Mobile to copy
                        the value. Look for the "Copied!" badge for confirmation.
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>Copy in Words:</strong> In <strong>T-Bill</strong> and <strong>Tax (Salary & Rent)</strong> calculators, hovering over results reveals a Copy icon that copies the exact amount written fully in English words (e.g., "One Million Only").
                    </InfoBox>

                    <InfoBox type="note">
                        <strong>Developer Sync:</strong> To update all data sources (T-Bills, FX Rates, Gold, Bitcoin, and Inflation)
                        simultaneously, run <code>npm run sync-all</code> in the terminal. This incrementally
                        updates the local datasets to ensure forecasts and comparisons reflect the latest market data.
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>Clear Button:</strong> Use the trash icon button at the bottom to clear results.
                        In most tabs, this only removes the result box while preserving your inputs.
                        In <strong>TVM</strong> and <strong>Cash Flow</strong>, it also resets input fields (preserving rates in Cash Flow).
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>History:</strong> All calculations are automatically saved. Use "View History" in any calculator
                        to see that module's past calculations, or visit the History tab for all entries. You can clear history per-module or all at once.
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>Sign Convention:</strong> Be consistent with positive and negative signs. Generally:
                        money you pay = negative, money you receive = positive.
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>Decimal Precision:</strong> Results are calculated with high precision. For practical use,
                        round to appropriate decimal places (2 for currency, 2-4 for percentages).
                    </InfoBox>

                    <InfoBox type="tip">
                        <strong>Export Alignment:</strong> PDF exports for Loan Amortization and Leverage Analysis are professionally formatted with <strong>right-justified</strong> numeric columns and headers. Financial amounts are strictly displayed with <strong>2 decimal places</strong> for consistency.
                    </InfoBox>

                    <InfoBox type="note">
                        <strong>Verify Results:</strong> For important financial decisions, always verify calculations
                        using multiple methods and consult with financial professionals.
                    </InfoBox>
                </div>
            </HelpSection>

        </div>
    );
};

export default HelpGuide;
