import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import { HistoryProvider } from './context/HistoryContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { TransportProvider } from './context/TransportContext';
import SettingsModal from './components/SettingsModal';

// Features
import TVMCalculator from './features/tvm/TVMCalculator';
import LoanCalculator from './features/loan/LoanCalculator';
import CashFlowCalculator from './features/flow/CashFlowCalculator';
import BondCalculator from './features/bond/BondCalculator';
import RateConverter from './features/rates/RateConverter';
import GoalPlanner from './features/goal/GoalPlanner';
import HistoryView from './features/history/HistoryView';
import TBillCalculator from './features/tbill/TBillCalculator';
import PensionCalculator from './features/pension/PensionCalculator';
import InflationCalculator from './features/inflation/InflationCalculator';
import RideFareCalculator from './features/transport/RideFareCalculator';
import FxCompare from './features/fxcompare/FxCompare';
import TaxCalculator from './features/tax/TaxCalculator';
import TimeZoneConverter from './features/timezone/TimeZoneConverter';
import SaccoProjection from './features/sacco/SaccoProjection';
import { Analytics } from "@vercel/analytics/react";
import { initGlobalClipboard } from './utils/clipboard';


const TAB_TO_SETTING = {
    tvm: 'showTVM',
    goal: 'showGoal',
    loan: 'showLoan',
    pension: 'showPension',
    transport: 'showTransport',
    flow: 'showFlow',
    bond: 'showBond',
    timezone: 'showTimeZone',
    rates: 'showRates',
    tbill: 'showTBill',
    tax: 'showTax',
    fxcompare: 'showFxCompare',
    sacco: 'showSacco',
    inflation: 'showInflation',
    history: 'showHistory'
};

function AppContent() {
    const { settings } = useSettings();
    const [activeTab, setActiveTab] = useState(() => {
        const tabOrder = settings.tabOrder || ['tvm', 'goal', 'loan', 'tax', 'pension', 'tbill', 'fxcompare', 'sacco', 'inflation', 'transport', 'flow', 'bond', 'timezone', 'rates', 'history'];
        const firstEnabled = tabOrder.find(id => settings[TAB_TO_SETTING[id]]);
        return firstEnabled || 'tvm';
    });
    const [showHelp, setShowHelp] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [mapsReady, setMapsReady] = useState(false);
    const [tbillBrokerageRate, setTbillBrokerageRate] = useState(0.105);

    const toggleHelp = () => setShowHelp(true);
    const closeHelp = () => setShowHelp(false);
    const toggleSettings = () => setShowSettings(true);
    const closeSettings = () => setShowSettings(false);

    // Auto-switch away from disabled tab
    useEffect(() => {
        const settingKey = TAB_TO_SETTING[activeTab];
        if (settingKey && !settings[settingKey]) {
            const tabOrder = settings.tabOrder || ['tvm', 'goal', 'loan', 'tax', 'pension', 'tbill', 'fxcompare', 'sacco', 'inflation', 'transport', 'flow', 'bond', 'timezone', 'rates', 'history'];
            const firstEnabled = tabOrder.find(id => settings[TAB_TO_SETTING[id]]);
            if (firstEnabled) {
                setActiveTab(firstEnabled);
            }
        }
    }, [settings, activeTab]);

    // Load Google Maps: try the serverless proxy first (production),
    // fall back to VITE_GOOGLE_MAPS_API_KEY from .env (local dev)
    useEffect(() => {
        if (window.google?.maps?.DistanceMatrixService) {
            setMapsReady(true);
            return;
        }

        const loadScript = (url) => {
            // Check if this specific script is already in the document (avoids StrictMode duplicates)
            if (document.querySelector(`script[src="${url}"]`)) {
                return;
            }

            const script = document.createElement('script');
            script.src = url;
            script.async = true;
            script.onload = () => {
                // With loading=async, sub-modules (DistanceMatrixService, Places, etc.)
                // may not be available immediately when the script element fires onload.
                // Poll until the full API is ready.
                let attempts = 0;
                const poll = setInterval(() => {
                    attempts++;
                    if (window.google?.maps?.DistanceMatrixService) {
                        clearInterval(poll);
                        setMapsReady(true);
                    } else if (attempts > 30) {
                        clearInterval(poll);
                        console.error('Google Maps sub-modules did not initialize in time');
                    }
                }, 100);
            };
            script.onerror = () => console.error('Failed to load Google Maps script');
            document.head.appendChild(script);
        };

        fetch('/api/maps')
            .then(res => res.json())
            .then(data => {
                if (data.scriptUrl) {
                    loadScript(data.scriptUrl);
                }
            })
            .catch(() => {
                // Fallback for local dev (npm run dev) where /api/maps doesn't exist
                const devKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
                if (devKey && devKey !== 'YOUR_API_KEY_HERE') {
                    loadScript(`https://maps.googleapis.com/maps/api/js?key=${devKey}&libraries=places,geometry,marker&v=weekly&loading=async`);
                }
            });
    }, []);

    return (
        <Layout
            activeTab={activeTab}
            onTabChange={setActiveTab}
            showHelp={showHelp}
            onCloseHelp={closeHelp}
        >
            <div className={activeTab === 'tvm' ? 'block h-full' : 'hidden'}>
                <TVMCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'loan' ? 'block h-full' : 'hidden'}>
                <LoanCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'flow' ? 'block h-full' : 'hidden'}>
                <CashFlowCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'bond' ? 'block h-full' : 'hidden'}>
                <BondCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'rates' ? 'block h-full' : 'hidden'}>
                <RateConverter toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'timezone' ? 'block h-full' : 'hidden'}>
                <TimeZoneConverter toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'goal' ? 'block h-full' : 'hidden'}>
                <GoalPlanner toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'history' ? 'block h-full' : 'hidden'}>
                <HistoryView toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'tbill' ? 'block h-full' : 'hidden'}>
                <TBillCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} brokerageRate={tbillBrokerageRate} setBrokerageRate={setTbillBrokerageRate} />
            </div>
            <div className={activeTab === 'tax' ? 'block h-full' : 'hidden'}>
                <TaxCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'fxcompare' ? 'block h-full' : 'hidden'}>
                <FxCompare toggleHelp={toggleHelp} toggleSettings={toggleSettings} tbillBrokerageRate={tbillBrokerageRate} />
            </div>
            <div className={activeTab === 'sacco' ? 'block h-full' : 'hidden'}>
                <SaccoProjection toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'pension' ? 'block h-full' : 'hidden'}>
                <PensionCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'inflation' ? 'block h-full' : 'hidden'}>
                <InflationCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} />
            </div>
            <div className={activeTab === 'transport' ? 'block h-full' : 'hidden'}>
                <RideFareCalculator toggleHelp={toggleHelp} toggleSettings={toggleSettings} mapsReady={mapsReady} isActive={activeTab === 'transport'} />
            </div>
            <SettingsModal isOpen={showSettings} onClose={closeSettings} />
        </Layout>
    );
}

function App() {
    useEffect(() => {
        initGlobalClipboard();
    }, []);

    return (
        <SettingsProvider>
            <HistoryProvider>
                <TransportProvider>
                    <AppContent />
                    <Analytics />
                </TransportProvider>

            </HistoryProvider>
        </SettingsProvider>
    );
}

export default App;



