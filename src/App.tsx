import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  SPECIES_PRESETS,
  type AccountProfile,
  type AeratorLogEntry,
  type AeratorProtectionConfig,
  type Language,
  type NavSection,
  type PondProfile,
  type SensorReading,
  type ThresholdProfile,
} from './types/aquaculture';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { TRANSLATIONS } from './i18n/translations';
import { evaluatePondHealth } from './utils/validation';
import { computeDOForecast } from './utils/forecasting';
import { generateSimulatedReadings } from './utils/demoData';
import { buildAlertsForPonds } from './utils/alerts';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/views/OverviewView';
import { Pond3DView } from './components/Pond3DView';
import { Hardware3DView } from './components/Hardware3DView';
import { SensorsView } from './components/views/SensorsView';
import { PredictionView } from './components/views/PredictionView';
import { AdvisorView } from './components/views/AdvisorView';
import { AeratorView } from './components/views/AeratorView';
import { MultiPondView } from './components/views/MultiPondView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { DataStoreView } from './components/views/DataStoreView';
import { AlertsView } from './components/views/AlertsView';
import { LanguageSettingsView } from './components/views/LanguageSettingsView';
import { ConfigView } from './components/views/ConfigView';
import { MobileFarmerView } from './components/views/MobileFarmerView';
import { AuthModal } from './components/AuthModal';

const DEFAULT_CHANNEL_ID = '3613220';

function buildPondProfile(params: {
  id: string;
  name: string;
  code: string;
  areaAcres: number;
  depthMeters: number;
  isRealChannel: boolean;
  channelId?: string;
  isSimulated: boolean;
  connectionState: PondProfile['connectionState'];
  connectionError?: string | null;
  lastSuccessfulFetch: string | null;
  readings: SensorReading[];
  thresholds: ThresholdProfile;
}): PondProfile {
  const validReadings = params.readings.filter((r) => r.isValid);
  const latest = validReadings.length > 0 ? validReadings[validReadings.length - 1] : null;
  const previous = validReadings.length > 1 ? validReadings[validReadings.length - 2] : null;
  const { status, score } = evaluatePondHealth(latest, params.thresholds);
  const forecast = computeDOForecast(params.readings, params.thresholds);

  return {
    id: params.id,
    name: params.name,
    code: params.code,
    areaAcres: params.areaAcres,
    depthMeters: params.depthMeters,
    speciesLabel: params.thresholds.name,
    isRealChannel: params.isRealChannel,
    channelId: params.channelId,
    isSimulated: params.isSimulated,
    connectionState: params.connectionState,
    connectionError: params.connectionError ?? null,
    lastUpdated: latest?.timestamp ?? null,
    lastSuccessfulFetch: params.lastSuccessfulFetch,
    readings: params.readings,
    latest,
    previous,
    healthStatus: status,
    healthScore: score,
    thresholds: params.thresholds,
    forecast,
  };
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('dragon_lang');
    return saved === 'te' || saved === 'hi' ? saved : 'en';
  });
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [farmerMobileMode, setFarmerMobileMode] = useState(false);
  const [activePondId, setActivePondId] = useState<string>('pond-1');

  // ThingSpeak settings (read-only key held in session state; never hardcoded)
  const [channelId, setChannelId] = useState<string>(() => localStorage.getItem('dragon_ts_channel') || DEFAULT_CHANNEL_ID);
  const [readApiKey, setReadApiKey] = useState<string>('');
  const [resultCount, setResultCount] = useState<number>(100);
  const [refreshSeconds, setRefreshSeconds] = useState<number>(20);
  const [simulationModePond1, setSimulationModePond1] = useState<boolean>(false);

  // Live ThingSpeak state
  const [tsReadings, setTsReadings] = useState<SensorReading[]>([]);
  const [tsState, setTsState] = useState<'loading' | 'connected' | 'error'>('loading');
  const [tsError, setTsError] = useState<string | null>(null);
  const [lastSuccessfulFetch, setLastSuccessfulFetch] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [secondsToRefresh, setSecondsToRefresh] = useState<number>(20);

  // Server capability flags
  const [serverStatus, setServerStatus] = useState({
    hasServerThingSpeakKey: false,
    hasTelegram: false,
    hasGemini: false,
  });

  // Configurable thresholds
  const [thresholds, setThresholds] = useState<ThresholdProfile>(() => SPECIES_PRESETS[0]);

  // Aerator protection & simulation state
  const [aeratorConfig, setAeratorConfig] = useState<AeratorProtectionConfig>({
    mode: 'auto',
    simulatedControlEnabled: false,
    simulatedRelayOn: true,
    minOnMinutes: 10,
    startupGraceSeconds: 30,
    faultFailsafeOn: true,
  });
  const [aeratorLogs, setAeratorLogs] = useState<AeratorLogEntry[]>([]);

  // Alert acknowledgements
  const [acknowledgedIds, setAcknowledgedIds] = useState<Set<string>>(new Set());

  // Customer / DBA authentication state
  const [account, setAccount] = useState<AccountProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPortal, setAuthPortal] = useState<'customer' | 'dba'>('customer');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const t = TRANSLATIONS[language];

  const syncAccountProfile = useCallback(async () => {
    try {
      const resp = await authFetch('/api/auth/me');
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || 'Could not load account profile.');
      }
      const data = await resp.json();
      setAccount(data.user ?? null);
      setAuthError(null);
      return data.user as AccountProfile | null;
    } catch (err) {
      setAccount(null);
      setAuthError(err instanceof Error ? err.message : 'Unable to verify account.');
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        await syncAccountProfile();
      } else {
        setAccount(null);
        setAuthError(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [syncAccountProfile]);

  const openAuthModal = useCallback((portal: 'customer' | 'dba' = 'customer') => {
    setAuthPortal(portal);
    setAuthError(null);
    setAuthModalOpen(true);
  }, []);

  const handleSignIn = useCallback(
    async (portal: 'customer' | 'dba') => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        await signInWithGoogle();
        const profile = await syncAccountProfile();
        if (profile && (portal === 'customer' || profile.role === 'dba')) {
          setAuthModalOpen(false);
        }
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
          setAuthError('Google Sign-In failed. Please allow popups and try again.');
        }
      } finally {
        setAuthLoading(false);
      }
    },
    [syncAccountProfile],
  );

  const handleSignOut = useCallback(async () => {
    await logOut();
    setAccount(null);
    setAuthModalOpen(false);
  }, []);

  // Fetch safe server env status once
  useEffect(() => {
    fetch('/api/config/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setServerStatus({
            hasServerThingSpeakKey: Boolean(data.hasServerThingSpeakKey),
            hasTelegram: Boolean(data.hasTelegram),
            hasGemini: Boolean(data.hasGemini),
          });
        }
      })
      .catch(() => {});
  }, []);

  // Persist language & channel ID preferences
  useEffect(() => {
    localStorage.setItem('dragon_lang', language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('dragon_ts_channel', channelId);
  }, [channelId]);

  // Stable demo series generated once for Ponds 02–04 and optional Pond 01 simulation
  const demoSeriesRef = useRef({
    pond1_sim: generateSimulatedReadings('pond1_sim', 48),
    pond2: generateSimulatedReadings('pond2', 48),
    pond3: generateSimulatedReadings('pond3', 48),
    pond4: generateSimulatedReadings('pond4', 48),
  });

  const fetchThingSpeak = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const resp = await fetch('/api/thingspeak/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId,
          readApiKey: readApiKey || undefined,
          results: resultCount,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setTsState('error');
        setTsError(data.error || `Failed to connect to ThingSpeak channel ${channelId}.`);
      } else {
        setTsReadings(Array.isArray(data.feeds) ? data.feeds : []);
        setTsState('connected');
        setTsError(null);
        setLastSuccessfulFetch(data.fetchedAt || new Date().toISOString());
      }
    } catch {
      setTsState('error');
      setTsError('Network error reaching server ThingSpeak proxy.');
    } finally {
      setIsRefreshing(false);
      setSecondsToRefresh(refreshSeconds);
    }
  }, [channelId, readApiKey, resultCount, refreshSeconds]);

  // Initial fetch & interval polling (default every 20 seconds)
  useEffect(() => {
    fetchThingSpeak();
    const pollId = window.setInterval(fetchThingSpeak, refreshSeconds * 1000);
    return () => window.clearInterval(pollId);
  }, [fetchThingSpeak, refreshSeconds]);

  // Countdown tick
  useEffect(() => {
    const tickId = window.setInterval(() => {
      setSecondsToRefresh((s) => (s > 1 ? s - 1 : refreshSeconds));
    }, 1000);
    return () => window.clearInterval(tickId);
  }, [refreshSeconds]);

  // Compose all 4 pond profiles cleanly (never mixing real & simulated series!)
  const ponds: PondProfile[] = useMemo(() => {
    const pond1 = simulationModePond1
      ? buildPondProfile({
          id: 'pond-1',
          name: 'Pond 01',
          code: 'POND 01',
          areaAcres: 2.5,
          depthMeters: 1.6,
          isRealChannel: true,
          channelId,
          isSimulated: true,
          connectionState: 'demo',
          connectionError: null,
          lastSuccessfulFetch: new Date().toISOString(),
          readings: demoSeriesRef.current.pond1_sim,
          thresholds,
        })
      : buildPondProfile({
          id: 'pond-1',
          name: 'Pond 01',
          code: 'POND 01',
          areaAcres: 2.5,
          depthMeters: 1.6,
          isRealChannel: true,
          channelId,
          isSimulated: false,
          connectionState: tsState,
          connectionError: tsError,
          lastSuccessfulFetch,
          readings: tsReadings,
          thresholds,
        });

    const pond2 = buildPondProfile({
      id: 'pond-2',
      name: 'Pond 02',
      code: 'POND 02',
      areaAcres: 2.0,
      depthMeters: 1.5,
      isRealChannel: false,
      isSimulated: true,
      connectionState: 'demo',
      lastSuccessfulFetch: demoSeriesRef.current.pond2.at(-1)?.timestamp ?? null,
      readings: demoSeriesRef.current.pond2,
      thresholds,
    });

    const pond3 = buildPondProfile({
      id: 'pond-3',
      name: 'Pond 03',
      code: 'POND 03',
      areaAcres: 3.0,
      depthMeters: 1.8,
      isRealChannel: false,
      isSimulated: true,
      connectionState: 'demo',
      lastSuccessfulFetch: demoSeriesRef.current.pond3.at(-1)?.timestamp ?? null,
      readings: demoSeriesRef.current.pond3,
      thresholds: SPECIES_PRESETS[2],
    });

    const pond4 = buildPondProfile({
      id: 'pond-4',
      name: 'Pond 04',
      code: 'POND 04',
      areaAcres: 1.8,
      depthMeters: 1.4,
      isRealChannel: false,
      isSimulated: true,
      connectionState: 'demo',
      lastSuccessfulFetch: demoSeriesRef.current.pond4.at(-1)?.timestamp ?? null,
      readings: demoSeriesRef.current.pond4,
      thresholds: SPECIES_PRESETS[1],
    });

    return [pond1, pond2, pond3, pond4];
  }, [simulationModePond1, channelId, tsState, tsError, lastSuccessfulFetch, tsReadings, thresholds]);

  const activePond = ponds.find((p) => p.id === activePondId) ?? ponds[0];
  const alerts = useMemo(() => buildAlertsForPonds(ponds, acknowledgedIds), [ponds, acknowledgedIds]);
  const unacknowledgedAlerts = alerts.filter((a) => !a.acknowledged).length;

  const effectiveAeratorOn = aeratorConfig.simulatedControlEnabled
    ? aeratorConfig.simulatedRelayOn
    : Boolean(activePond.latest?.aeratorOn);

  const handleToggleSimRelay = () => {
    const next = !aeratorConfig.simulatedRelayOn;
    setAeratorConfig((prev) => ({ ...prev, simulatedRelayOn: next }));
    setAeratorLogs((prev) => [
      {
        id: `${Date.now()}`,
        timestamp: new Date().toISOString(),
        pondId: activePond.id,
        state: next ? 'ON' : 'OFF',
        source: 'simulation',
        reason: `Operator toggled simulated relay ${next ? 'ON' : 'OFF'} (${aeratorConfig.mode} mode)`,
      },
      ...prev,
    ]);
  };

  const handleAcknowledge = (id: string) => {
    setAcknowledgedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  if (farmerMobileMode) {
    return (
      <MobileFarmerView
        pond={activePond}
        alerts={alerts}
        effectiveAeratorOn={effectiveAeratorOn}
        language={language}
        onChangeLanguage={setLanguage}
        onRefresh={fetchThingSpeak}
        onExit={() => setFarmerMobileMode(false)}
        t={t}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#070b09] text-slate-100 flex">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        t={t}
        unacknowledgedAlerts={unacknowledgedAlerts}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          ponds={ponds}
          activePond={activePond}
          onSelectPond={setActivePondId}
          language={language}
          onChangeLanguage={setLanguage}
          onRefresh={fetchThingSpeak}
          isRefreshing={isRefreshing}
          secondsToRefresh={secondsToRefresh}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleFarmerMobileView={() => setFarmerMobileMode(true)}
          account={account}
          onOpenAuth={openAuthModal}
          t={t}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewView
              pond={activePond}
              ponds={ponds}
              alerts={alerts}
              effectiveAeratorOn={effectiveAeratorOn}
              isSimAeratorActive={aeratorConfig.simulatedControlEnabled}
              language={language}
              t={t}
              onNavigate={setActiveSection}
              onSelectPond={setActivePondId}
              onEnableSimulation={() => setSimulationModePond1(true)}
            />
          )}

          {activeSection === 'pond3d' && (
            <Pond3DView
              pond={activePond}
              effectiveAeratorOn={effectiveAeratorOn}
              t={t}
            />
          )}

          {activeSection === 'hardware3d' && (
            <Hardware3DView
              pond={activePond}
              effectiveAeratorOn={effectiveAeratorOn}
              t={t}
            />
          )}

          {activeSection === 'sensors' && (
            <SensorsView
              pond={activePond}
              resultCount={resultCount}
              onChangeResultCount={setResultCount}
              secondsToRefresh={secondsToRefresh}
              isRefreshing={isRefreshing}
              onRefresh={fetchThingSpeak}
              t={t}
            />
          )}

          {activeSection === 'prediction' && (
            <PredictionView pond={activePond} language={language} t={t} />
          )}

          {activeSection === 'advisor' && (
            <AdvisorView pond={activePond} language={language} t={t} />
          )}

          {activeSection === 'aerator' && (
            <AeratorView
              pond={activePond}
              effectiveAeratorOn={effectiveAeratorOn}
              config={aeratorConfig}
              logs={aeratorLogs}
              onUpdateConfig={(patch) => setAeratorConfig((prev) => ({ ...prev, ...patch }))}
              onUpdateThresholds={(patch) => setThresholds((prev) => ({ ...prev, ...patch }))}
              onToggleSimRelay={handleToggleSimRelay}
              t={t}
            />
          )}

          {activeSection === 'multipond' && (
            <MultiPondView
              ponds={ponds}
              activePondId={activePondId}
              alerts={alerts}
              onSelectPond={setActivePondId}
              onNavigate={setActiveSection}
              t={t}
            />
          )}

          {activeSection === 'analytics' && <AnalyticsView pond={activePond} t={t} />}

          {activeSection === 'datastore' && (
            <DataStoreView
              pond={activePond}
              effectiveAeratorOn={effectiveAeratorOn}
              account={account}
              authReady={authReady}
              onOpenAuth={openAuthModal}
              t={t}
            />
          )}

          {activeSection === 'alerts' && (
            <AlertsView
              alerts={alerts}
              language={language}
              onAcknowledge={handleAcknowledge}
              telegramConfigured={serverStatus.hasTelegram}
              t={t}
            />
          )}

          {activeSection === 'language' && (
            <LanguageSettingsView
              language={language}
              onChangeLanguage={setLanguage}
              onOpenFarmerMobile={() => setFarmerMobileMode(true)}
              t={t}
            />
          )}

          {activeSection === 'config' && (
            <ConfigView
              channelId={channelId}
              readApiKey={readApiKey}
              refreshSeconds={refreshSeconds}
              simulationModePond1={simulationModePond1}
              thresholds={thresholds}
              serverStatus={serverStatus}
              onSaveThingSpeak={(cid, key, sec) => {
                setChannelId(cid);
                setReadApiKey(key);
                setRefreshSeconds(sec);
                setSimulationModePond1(false);
              }}
              onToggleSimulationPond1={setSimulationModePond1}
              onSelectPreset={(preset) => setThresholds({ ...preset })}
              onUpdateThresholds={(patch) => setThresholds((prev) => ({ ...prev, ...patch }))}
              t={t}
            />
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        initialPortal={authPortal}
        account={account}
        authLoading={authLoading}
        authError={authError}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
