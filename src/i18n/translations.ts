import type { Language } from '../types/aquaculture';

export interface Translations {
  brandName: string;
  tagline: string;
  projectTitle: string;
  nav: {
    overview: string;
    pond3d: string;
    hardware3d: string;
    sensors: string;
    prediction: string;
    advisor: string;
    aerator: string;
    multipond: string;
    analytics: string;
    datastore: string;
    alerts: string;
    language: string;
    config: string;
  };
  status: {
    healthy: string;
    caution: string;
    critical: string;
    offline: string;
    live: string;
    simulation: string;
    demoData: string;
    on: string;
    off: string;
    unknown: string;
    connected: string;
    disconnected: string;
    loading: string;
  };
  common: {
    refresh: string;
    autoRefreshIn: string;
    lastUpdated: string;
    previous: string;
    trend: string;
    noData: string;
    resetCamera: string;
    view3D: string;
    view2D: string;
    acknowledge: string;
    acknowledged: string;
    search: string;
    exportCsv: string;
    save: string;
    open3D: string;
    farmerMobileView: string;
    exitMobileView: string;
    activePond: string;
    speciesPreset: string;
    hideControls: string;
    showControls: string;
    predictedEstimateLabel: string;
    simulationNotice: string;
    veterinaryWarning: string;
    insufficientData: string;
    aeratorSafetyNotice: string;
  };
  kpis: {
    do: string;
    ph: string;
    temperature: string;
    turbidity: string;
    pondHealth: string;
    aeratorStatus: string;
  };
  prediction: {
    title: string;
    subtitle: string;
    do15: string;
    do30: string;
    do60: string;
    slopeLabel: string;
    depletionRisk: string;
    thresholdEta: string;
    methodTitle: string;
    backtestTitle: string;
    actualVsPredicted: string;
  };
  advisor: {
    title: string;
    subtitle: string;
    runAiButton: string;
    analyzing: string;
    detectedIssue: string;
    possibleCause: string;
    riskLevel: string;
    recommendedAction: string;
    supportingReadings: string;
    educationTitle: string;
    categories: {
      waterQuality: { title: string; body: string };
      probiotics: { title: string; body: string };
      sanitation: { title: string; body: string };
      parasites: { title: string; body: string };
      disease: { title: string; body: string };
      veterinary: { title: string; body: string };
    };
  };
  aerator: {
    title: string;
    subtitle: string;
    onThreshold: string;
    offThreshold: string;
    operatingMode: string;
    auto: string;
    manual: string;
    minOnTime: string;
    gracePeriod: string;
    sensorFaultProtection: string;
    simControlTitle: string;
    turnOnSim: string;
    turnOffSim: string;
    historyTitle: string;
  };
  alerts: {
    title: string;
    all: string;
    critical: string;
    warning: string;
    info: string;
    noAlerts: string;
    sendTelegram: string;
  };
  mobile: {
    title: string;
    quickStatus: string;
    recentAlerts: string;
    recommendations: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brandName: 'DRAGON AQUACULTURE',
    tagline: 'MONITOR. PREDICT. PROTECT.',
    projectTitle: 'AI-Based Smart Aquaculture Monitoring System with Automatic Aerator Control',
    nav: {
      overview: 'Overview',
      pond3d: '3D Pond View',
      hardware3d: '3D Hardware',
      sensors: 'Live Sensors',
      prediction: 'AI Prediction',
      advisor: 'AI Pond Advisor',
      aerator: 'Aerator Control',
      multipond: 'Multi-Pond',
      analytics: 'Analytics',
      datastore: 'Data Store & Export',
      alerts: 'Alert Centre',
      language: 'Language',
      config: 'Configuration',
    },
    status: {
      healthy: 'Healthy',
      caution: 'Caution',
      critical: 'Critical',
      offline: 'Offline',
      live: 'Live ThingSpeak',
      simulation: 'SIMULATION MODE',
      demoData: 'DEMO DATA',
      on: 'ON',
      off: 'OFF',
      unknown: 'No Data',
      connected: 'Connected',
      disconnected: 'Offline / Error',
      loading: 'Syncing...',
    },
    common: {
      refresh: 'Refresh',
      autoRefreshIn: 'Next refresh in',
      lastUpdated: 'Last updated',
      previous: 'Prev',
      trend: 'Trend',
      noData: 'No Data',
      resetCamera: 'Reset Camera',
      view3D: '3D View',
      view2D: '2D Schematic',
      acknowledge: 'Acknowledge',
      acknowledged: 'Acknowledged',
      search: 'Search alerts...',
      exportCsv: 'Export CSV',
      save: 'Save Changes',
      open3D: 'Open 3D View',
      farmerMobileView: 'Mobile Field View',
      exitMobileView: 'Desktop View',
      activePond: 'Active Pond',
      speciesPreset: 'Species Profile',
      hideControls: 'Hide Controls',
      showControls: 'Show Controls',
      predictedEstimateLabel: 'Forecast estimate (not a measured sensor value)',
      simulationNotice: 'SIMULATION MODE — Displayed values are synthetic demonstration data, not physical sensor measurements.',
      veterinaryWarning: 'Do not administer antibiotics, medicines, or chemical dosages based solely on sensor readings. Always consult a qualified aquatic animal health veterinarian before treatment.',
      insufficientData: 'Insufficient historical data for reliable AI prediction.',
      aeratorSafetyNotice: 'Physical relay switching is managed locally by the ESP32 controller. ThingSpeak provides read-only monitoring. Web toggle controls operate in separate Simulation Mode until an authenticated command backend with device acknowledgement is deployed.',
    },
    kpis: {
      do: 'Dissolved Oxygen',
      ph: 'pH Level',
      temperature: 'Water Temperature',
      turbidity: 'Turbidity',
      pondHealth: 'Pond Health',
      aeratorStatus: 'Aerator Status',
    },
    prediction: {
      title: 'AI Predictive Analytics Centre',
      subtitle: 'Transparent time-series DO forecasting with uncertainty bounds and backtest validation',
      do15: 'Next 15 Min (Est.)',
      do30: 'Next 30 Min (Est.)',
      do60: 'Next 60 Min (Est.)',
      slopeLabel: 'DO Rate of Change',
      depletionRisk: 'Oxygen Depletion Risk',
      thresholdEta: 'Critical Threshold ETA',
      methodTitle: 'Forecasting Methodology',
      backtestTitle: 'Validation Backtest (Measured History)',
      actualVsPredicted: 'Actual vs. Predicted DO',
    },
    advisor: {
      title: 'AI Pond Advisor',
      subtitle: 'Actionable water-quality diagnostics, safety guidance, and multilingual alerts',
      runAiButton: 'Generate Deep AI Assessment',
      analyzing: 'Analyzing telemetry...',
      detectedIssue: 'Detected Issue',
      possibleCause: 'Possible Cause',
      riskLevel: 'Risk Level',
      recommendedAction: 'Recommended Action',
      supportingReadings: 'Supporting Readings',
      educationTitle: 'Aquaculture Management Knowledge Categories',
      categories: {
        waterQuality: {
          title: 'Water-Quality Management',
          body: 'Track DO twice daily (pre-dawn trough and late afternoon peak). Balance aeration cycles, feeding rates, and periodic water exchange using measured salinity, alkalinity, and ammonia tests.',
        },
        probiotics: {
          title: 'Probiotics',
          body: 'Beneficial Bacillus-based water and soil probiotics support organic waste breakdown when DO and pH remain within species range. Avoid application during acute low-oxygen events.',
        },
        sanitation: {
          title: 'Pond Sanitation',
          body: 'Maintain clean feeding trays, remove accumulated sludge after harvest, sun-dry embankments, and disinfect nets and boots between ponds to curb cross-contamination.',
        },
        parasites: {
          title: 'Parasite Management',
          body: 'Watch for flashing, surface piping, or reduced feed response. Confirm suspected gill or skin parasites microscopically through a local laboratory before choosing any control step.',
        },
        disease: {
          title: 'Disease Diagnosis',
          body: 'Sensor anomalies signal stress conditions, not specific pathogens. Combine behavioral observations with PCR or bacteriological lab diagnostics for accurate identification.',
        },
        veterinary: {
          title: 'Veterinary Consultation',
          body: 'Never self-prescribe antibiotics or regulated chemicals from dashboard readings. Engage a certified aquatic veterinarian or aquaculture extension officer for treatment protocols.',
        },
      },
    },
    aerator: {
      title: 'Automatic Aerator Monitoring',
      subtitle: 'ESP32 relay telemetry, hysteresis protection, and simulated control bench',
      onThreshold: 'ON Request Threshold',
      offThreshold: 'OFF Request Threshold',
      operatingMode: 'Operating Mode',
      auto: 'Automatic',
      manual: 'Manual',
      minOnTime: 'Minimum ON Time',
      gracePeriod: 'Startup Grace Period',
      sensorFaultProtection: 'Sensor Fault Fail-Safe',
      simControlTitle: 'Simulated Control Mode',
      turnOnSim: 'Simulate Aerator ON',
      turnOffSim: 'Simulate Aerator OFF',
      historyTitle: 'Aerator Operating History',
    },
    alerts: {
      title: 'Smart Alert Centre',
      all: 'All',
      critical: 'Critical',
      warning: 'Warning',
      info: 'Info',
      noAlerts: 'No active alerts match the current filter.',
      sendTelegram: 'Send Test Telegram Alert',
    },
    mobile: {
      title: 'Field Monitor',
      quickStatus: 'Current Pond Health',
      recentAlerts: 'Recent Alerts',
      recommendations: 'Advisor Guidance',
    },
  },
  te: {
    brandName: 'డ్రాగన్ ఆక్వాకల్చర్',
    tagline: 'పర్యవేక్షణ. అంచనా. రక్షణ.',
    projectTitle: 'ఆటోమేటిక్ ఏరేటర్ నియంత్రణతో AI ఆధారిత స్మార్ట్ ఆక్వాకల్చర్ పర్యవేక్షణ వ్యవస్థ',
    nav: {
      overview: 'అవలోకనం',
      pond3d: '3D చెరువు',
      hardware3d: '3D హార్డ్‌వేర్',
      sensors: 'లైవ్ సెన్సర్లు',
      prediction: 'AI అంచనా',
      advisor: 'AI సలహాదారు',
      aerator: 'ఏరేటర్ నియంత్రణ',
      multipond: 'బహుళ చెరువులు',
      analytics: 'విశ్లేషణ',
      datastore: 'డేటా స్టోర్ & ఎక్స్‌పోర్ట్',
      alerts: 'హెచ్చరికలు',
      language: 'భాష',
      config: 'సెట్టింగులు',
    },
    status: {
      healthy: 'ఆరోగ్యకరం',
      caution: 'జాగ్రత్త',
      critical: 'ప్రమాదకరం',
      offline: 'ఆఫ్‌లైన్',
      live: 'లైవ్ థింగ్‌స్పీక్',
      simulation: 'సిమ్యులేషన్ మోడ్',
      demoData: 'డెమో డేటా',
      on: 'ఆన్',
      off: 'ఆఫ్',
      unknown: 'డేటా లేదు',
      connected: 'కనెక్ట్ అయింది',
      disconnected: 'ఆఫ్‌లైన్ / లోపం',
      loading: 'సింక్ అవుతోంది...',
    },
    common: {
      refresh: 'రిఫ్రెష్',
      autoRefreshIn: 'తదుపరి రిఫ్రెష్',
      lastUpdated: 'చివరి అప్‌డేట్',
      previous: 'మునుపటి',
      trend: 'ధోరణి',
      noData: 'డేటా లేదు',
      resetCamera: 'కెమెరా రీసెట్',
      view3D: '3D వీక్షణ',
      view2D: '2D చిత్రం',
      acknowledge: 'గుర్తించు',
      acknowledged: 'గుర్తించబడింది',
      search: 'హెచ్చరికలు వెతకండి...',
      exportCsv: 'CSV డౌన్‌లోడ్',
      save: 'మార్పులు సేవ్ చేయి',
      open3D: '3D వీక్షణ తెరువు',
      farmerMobileView: 'మొబైల్ ఫీల్డ్ వ్యూ',
      exitMobileView: 'డెస్క్‌టాప్ వ్యూ',
      activePond: 'ఎంచుకున్న చెరువు',
      speciesPreset: 'జాతి ప్రొఫైల్',
      hideControls: 'కంట్రోల్స్ దాచు',
      showControls: 'కంట్రోల్స్ చూపు',
      predictedEstimateLabel: 'అంచనా విలువ (కొలిచిన సెన్సర్ విలువ కాదు)',
      simulationNotice: 'సిమ్యులేషన్ మోడ్ — చూపుతున్న విలువలు డెమో డేటా మాత్రమే, భౌతిక సెన్సర్ కొలతలు కావు.',
      veterinaryWarning: 'కేవలం సెన్సర్ రీడింగ్స్ ఆధారంగా యాంటీబయాటిక్స్ లేదా మందుల మోతాదులను నిర్ణయించవద్దు. చికిత్సకు ముందు అర్హత గల ఆక్వాటిక్ పశువైద్యుడిని సంప్రదించండి.',
      insufficientData: 'నమ్మదగిన AI అంచనా కోసం తగినంత చారిత్రక డేటా లేదు.',
      aeratorSafetyNotice: 'భౌతిక రిలే స్విచింగ్‌ను ESP32 కంట్రోలర్ నిర్వహిస్తుంది. ThingSpeak పర్యవేక్షణ కోసం మాత్రమే. వెబ్ బటన్లు సిమ్యులేషన్ మోడ్‌లో మాత్రమే పనిచేస్తాయి.',
    },
    kpis: {
      do: 'కరిగిన ఆక్సిజన్ (DO)',
      ph: 'pH స్థాయి',
      temperature: 'నీటి ఉష్ణోగ్రత',
      turbidity: 'మసకదనం (Turbidity)',
      pondHealth: 'చెరువు ఆరోగ్యం',
      aeratorStatus: 'ఏరేటర్ స్థితి',
    },
    prediction: {
      title: 'AI అంచనా విశ్లేషణ కేంద్రం',
      subtitle: ' అనిశ్చితి పరిధులతో పారదర్శక టైమ్-సిరీస్ DO అంచనాలు',
      do15: 'తదుపరి 15 నిమి. (అంచనా)',
      do30: 'తదుపరి 30 నిమి. (అంచనా)',
      do60: 'తదుపరి 60 నిమి. (అంచనా)',
      slopeLabel: 'DO మార్పు రేటు',
      depletionRisk: 'ఆక్సిజన్ తగ్గుదల ప్రమాదం',
      thresholdEta: 'ప్రమాద స్థాయి సమయం',
      methodTitle: 'అంచనా పద్ధతి',
      backtestTitle: 'చారిత్రక ధృవీకరణ',
      actualVsPredicted: 'వాస్తవ vs అంచనా DO',
    },
    advisor: {
      title: 'AI చెరువు సలహాదారు',
      subtitle: 'నీటి నాణ్యత నిర్ధారణ మరియు భద్రతా సూచనలు',
      runAiButton: 'లోతైన AI విశ్లేషణ పొందండి',
      analyzing: 'విశ్లేషిస్తోంది...',
      detectedIssue: 'గుర్తించిన సమస్య',
      possibleCause: 'సంభవించే కారణం',
      riskLevel: 'ప్రమాద స్థాయి',
      recommendedAction: 'సూచించిన చర్య',
      supportingReadings: 'ఆధార రీడింగ్స్',
      educationTitle: 'ఆక్వాకల్చర్ నిర్వహణ మార్గదర్శకాలు',
      categories: {
        waterQuality: {
          title: 'నీటి నాణ్యత నిర్వహణ',
          body: 'తెల్లవారుజామున మరియు సాయంత్రం DO స్థాయిని తనిఖీ చేయండి. ఆహారం, ఏరేషన్ మరియు నీటి మార్పిడిని సమతుల్యం చేయండి.',
        },
        probiotics: {
          title: 'ప్రోబయోటిక్స్',
          body: 'DO మరియు pH సాధారణ స్థాయిలో ఉన్నప్పుడు ప్రోబయోటిక్స్ సేంద్రియ వ్యర్థాలను తగ్గించడంలో సహాయపడతాయి. ఆక్సిజన్ తక్కువగా ఉన్నప్పుడు వాడవద్దు.',
        },
        sanitation: {
          title: 'చెరువు పరిశుభ్రత',
          body: 'ఫీడింగ్ ట్రేలను శుభ్రంగా ఉంచండి, వలలు మరియు పరికరాలను చెరువుల మధ్య క్రిమిసంహారకం చేయండి.',
        },
        parasites: {
          title: 'పరాన్నజీవుల నియంత్రణ',
          body: 'చేపలు లేదా రొయ్యలు అసాధారణంగా ప్రవర్తిస్తే ప్రయోగశాలలో మైక్రోస్కోప్ ద్వారా నిర్ధారించండి.',
        },
        disease: {
          title: 'వ్యాధి నిర్ధారణ',
          body: 'సెన్సర్ మార్పులు ఒత్తిడిని సూచిస్తాయి, వ్యాధిని కాదు. PCR లేదా ల్యాబ్ పరీక్షల ద్వారా నిర్ధారించండి.',
        },
        veterinary: {
          title: 'పశువైద్య సలహా',
          body: 'స్వయంగా యాంటీబయాటిక్స్ వాడవద్దు. అర్హత గల ఆక్వాటిక్ వైద్యుడిని సంప్రదించండి.',
        },
      },
    },
    aerator: {
      title: 'ఆటోమేటిక్ ఏరేటర్ పర్యవేక్షణ',
      subtitle: 'ESP32 రిలే స్థితి, రక్షణ సెట్టింగులు మరియు సిమ్యులేషన్ నియంత్రణ',
      onThreshold: 'ఆన్ అభ్యర్థన స్థాయి',
      offThreshold: 'ఆఫ్ అభ్యర్థన స్థాయి',
      operatingMode: 'నిర్వహణ మోడ్',
      auto: 'ఆటోమేటిక్',
      manual: 'మాన్యువల్',
      minOnTime: 'కనీస ఆన్ సమయం',
      gracePeriod: 'ప్రారంభ విరామం',
      sensorFaultProtection: 'సెన్సర్ లోప రక్షణ',
      simControlTitle: 'సిమ్యులేటెడ్ నియంత్రణ మోడ్',
      turnOnSim: 'సిమ్యులేటెడ్ ఏరేటర్ ఆన్',
      turnOffSim: 'సిమ్యులేటెడ్ ఏరేటర్ ఆఫ్',
      historyTitle: 'ఏరేటర్ నిర్వహణ చరిత్ర',
    },
    alerts: {
      title: 'స్మార్ట్ హెచ్చరిక కేంద్రం',
      all: 'అన్నీ',
      critical: 'ప్రమాదకరం',
      warning: 'హెచ్చరిక',
      info: 'సమాచారం',
      noAlerts: 'ప్రస్తుత ఫిల్టర్‌లో హెచ్చరికలు లేవు.',
      sendTelegram: 'టెలిగ్రామ్ పరీక్ష హెచ్చరిక పంపు',
    },
    mobile: {
      title: 'ఫీల్డ్ మానిటర్',
      quickStatus: 'ప్రస్తుత చెరువు ఆరోగ్యం',
      recentAlerts: 'ఇటీవలి హెచ్చరికలు',
      recommendations: 'సలహాలు',
    },
  },
  hi: {
    brandName: 'ड्रैगन एक्वाकल्चर',
    tagline: 'निगरानी. पूर्वानुमान. सुरक्षा.',
    projectTitle: 'स्वचालित एरेटर नियंत्रण के साथ AI आधारित स्मार्ट एक्वाकल्चर निगरानी प्रणाली',
    nav: {
      overview: 'अवलोकन',
      pond3d: '3D तालाब',
      hardware3d: '3D हार्डवेयर',
      sensors: 'लाइव सेंसर',
      prediction: 'AI पूर्वानुमान',
      advisor: 'AI सलाहकार',
      aerator: 'एरेटर नियंत्रण',
      multipond: 'कई तालाब',
      analytics: 'विश्लेषण',
      datastore: 'डेटा स्टोर व निर्यात',
      alerts: 'अलर्ट केंद्र',
      language: 'भाषा',
      config: 'कॉन्फ़िगरेशन',
    },
    status: {
      healthy: 'स्वस्थ',
      caution: 'सावधानी',
      critical: 'गंभीर',
      offline: 'ऑफ़लाइन',
      live: 'लाइव थिंगस्पीक',
      simulation: 'सिमुलेशन मोड',
      demoData: 'डेमो डेटा',
      on: 'चालू',
      off: 'बंद',
      unknown: 'डेटा नहीं',
      connected: 'कनेक्टेड',
      disconnected: 'ऑफ़लाइन / त्रुटि',
      loading: 'सिंक हो रहा...',
    },
    common: {
      refresh: 'रिफ्रेश',
      autoRefreshIn: 'अगला रिफ्रेश',
      lastUpdated: 'अंतिम अपडेट',
      previous: 'पिछला',
      trend: 'रुझान',
      noData: 'डेटा नहीं',
      resetCamera: 'कैमरा रीसेट',
      view3D: '3D दृश्य',
      view2D: '2D आरेख',
      acknowledge: 'स्वीकार करें',
      acknowledged: 'स्वीकृत',
      search: 'अलर्ट खोजें...',
      exportCsv: 'CSV निर्यात',
      save: 'परिवर्तन सहेजें',
      open3D: '3D दृश्य खोलें',
      farmerMobileView: 'मोबाइल फील्ड व्यू',
      exitMobileView: 'डेस्कटॉप व्यू',
      activePond: 'सक्रिय तालाब',
      speciesPreset: 'प्रजाति प्रोफ़ाइल',
      hideControls: 'नियंत्रण छुपाएं',
      showControls: 'नियंत्रण दिखाएं',
      predictedEstimateLabel: 'पूर्वानुमान अनुमान (मापा गया सेंसर मान नहीं)',
      simulationNotice: 'सिमुलेशन मोड — प्रदर्शित मान केवल प्रदर्शन डेटा हैं, वास्तविक भौतिक सेंसर रीडिंग नहीं।',
      veterinaryWarning: 'केवल सेंसर रीडिंग के आधार पर एंटीबायोटिक्स या दवा की खुराक न दें। उपचार से पहले योग्य जलीय पशु चिकित्सक से सलाह लें।',
      insufficientData: 'विश्वसनीय AI पूर्वानुमान के लिए पर्याप्त ऐतिहासिक डेटा उपलब्ध नहीं है।',
      aeratorSafetyNotice: 'भौतिक रिले स्विचिंग ESP32 नियंत्रक द्वारा संचालित होती है। ThingSpeak केवल निगरानी के लिए है। वेब बटन केवल सिमुलेशन मोड में चलते हैं।',
    },
    kpis: {
      do: 'घुलित ऑक्सीजन (DO)',
      ph: 'pH स्तर',
      temperature: 'पानी का तापमान',
      turbidity: 'गंदलापन (Turbidity)',
      pondHealth: 'तालाब स्वास्थ्य',
      aeratorStatus: 'एरेटर स्थिति',
    },
    prediction: {
      title: 'AI पूर्वानुमान विश्लेषण केंद्र',
      subtitle: 'अनिश्चितता सीमा के साथ पारदर्शी टाइम-सीरीज़ DO पूर्वानुमान',
      do15: 'अगले 15 मिनट (अनुमान)',
      do30: 'अगले 30 मिनट (अनुमान)',
      do60: 'अगले 60 मिनट (अनुमान)',
      slopeLabel: 'DO परिवर्तन दर',
      depletionRisk: 'ऑक्सीजन कमी जोखिम',
      thresholdEta: 'गंभीर स्तर समय',
      methodTitle: 'पूर्वानुमान विधि',
      backtestTitle: 'ऐतिहासिक सत्यापन',
      actualVsPredicted: 'वास्तविक बनाम अनुमानित DO',
    },
    advisor: {
      title: 'AI तालाब सलाहकार',
      subtitle: 'जल-गुणवत्ता निदान, सुरक्षा सुझाव और बहुभाषी चेतावनियां',
      runAiButton: 'गहन AI विश्लेषण प्राप्त करें',
      analyzing: 'विश्लेषण जारी...',
      detectedIssue: 'पाई गई समस्या',
      possibleCause: 'संभावित कारण',
      riskLevel: 'जोखिम स्तर',
      recommendedAction: 'सुझाई गई कार्रवाई',
      supportingReadings: 'सहायक रीडिंग',
      educationTitle: 'मत्स्य/झींगा पालन प्रबंधन श्रेणियां',
      categories: {
        waterQuality: {
          title: 'जल-गुणवत्ता प्रबंधन',
          body: 'सुबह और शाम DO की जांच करें। प्रजाति के अनुसार एरेटर, चारा और पानी के आदान-प्रदान का संतुलन रखें।',
        },
        probiotics: {
          title: 'प्रोबायोटिक्स',
          body: 'सही DO और pH स्तर पर प्रोबायोटिक्स जैविक कचरा कम करने में मदद करते हैं। कम ऑक्सीजन की स्थिति में उपयोग न करें।',
        },
        sanitation: {
          title: 'तालाब स्वच्छता',
          body: 'फीडिंग ट्रे साफ रखें और क्रॉस-संदूषण रोकने के लिए जाल एवं उपकरणों को कीटाणुरहित करें।',
        },
        parasites: {
          title: 'परजीवी प्रबंधन',
          body: 'असामान्य व्यवहार दिखने पर किसी भी उपचार से पहले प्रयोगशाला में जांच करवाएं।',
        },
        disease: {
          title: 'रोग निदान',
          body: 'सेंसर में बदलाव तनाव दर्शाते हैं, निश्चित रोग नहीं। सटीक पहचान के लिए PCR या लैब परीक्षण कराएं।',
        },
        veterinary: {
          title: 'पशु चिकित्सक परामर्श',
          body: 'डैशबोर्ड देखकर स्वयं दवा या एंटीबायोटिक्स न दें। हमेशा प्रमाणित जलीय पशु चिकित्सक से सलाह लें।',
        },
      },
    },
    aerator: {
      title: 'स्वचालित एरेटर निगरानी',
      subtitle: 'ESP32 रिले स्थिति, सुरक्षा नियम और सिमुलेशन नियंत्रण',
      onThreshold: 'चालू करने की सीमा',
      offThreshold: 'बंद करने की सीमा',
      operatingMode: 'संचालन मोड',
      auto: 'स्वचालित',
      manual: 'मैनुअल',
      minOnTime: 'न्यूनतम चालू समय',
      gracePeriod: 'स्टार्टअप प्रतीक्षा समय',
      sensorFaultProtection: 'सेंसर त्रुटि सुरक्षा',
      simControlTitle: 'सिमुलेशन नियंत्रण मोड',
      turnOnSim: 'सिमुलेशन एरेटर चालू करें',
      turnOffSim: 'सिमुलेशन एरेटर बंद करें',
      historyTitle: 'एरेटर संचालन इतिहास',
    },
    alerts: {
      title: 'स्मार्ट अलर्ट केंद्र',
      all: 'सभी',
      critical: 'गंभीर',
      warning: 'चेतावनी',
      info: 'सूचना',
      noAlerts: 'वर्तमान फ़िल्टर में कोई अलर्ट नहीं है।',
      sendTelegram: 'टेलीग्राम परीक्षण अलर्ट भेजें',
    },
    mobile: {
      title: 'फील्ड मॉनिटर',
      quickStatus: 'वर्तमान तालाब स्वास्थ्य',
      recentAlerts: 'हाल के अलर्ट',
      recommendations: 'सलाहकार सुझाव',
    },
  },
};
