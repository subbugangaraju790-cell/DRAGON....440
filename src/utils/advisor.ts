import type { AdvisorIssue, PondProfile } from '../types/aquaculture';

export function buildAdvisorIssues(pond: PondProfile): AdvisorIssue[] {
  const issues: AdvisorIssue[] = [];
  const latest = pond.latest;
  const t = pond.thresholds;
  const f = pond.forecast;

  if (!latest) {
    issues.push({
      id: 'no-telemetry',
      priority: 'P1',
      riskLevel: 'high',
      title: {
        en: 'Telemetry stream unavailable',
        te: 'టెలిమెట్రీ డేటా అందుబాటులో లేదు',
        hi: 'टेलीमेट्री डेटा उपलब्ध नहीं है',
      },
      cause: {
        en: 'ThingSpeak channel may require a Read API Key, or the ESP32 field node may be offline.',
        te: 'ThingSpeak Read API Key అవసరం కావచ్చు లేదా ESP32 ఆఫ్‌లైన్‌లో ఉండవచ్చు.',
        hi: 'ThingSpeak Read API Key आवश्यक हो सकती है या ESP32 नोड ऑफ़लाइन हो सकता है।',
      },
      action: {
        en: 'Enter your Read API Key in System Configuration, check node power, or inspect the pond visually on site.',
        te: 'సిస్టమ్ సెట్టింగులలో Read API Key నమోదు చేయండి మరియు చెరువును ప్రత్యక్షంగా తనిఖీ చేయండి.',
        hi: 'कॉन्फ़िगरेशन में Read API Key दर्ज करें और तालाब का प्रत्यक्ष निरीक्षण करें।',
      },
      explanation: {
        en: 'Automated advisories cannot evaluate water safety without valid, recent readings.',
        te: 'సరైన రీడింగ్స్ లేకుండా నీటి భద్రతను అంచనా వేయలేము.',
        hi: 'वैध रीडिंग के बिना जल सुरक्षा का स्वचालित मूल्यांकन संभव नहीं है।',
      },
      supportingReadings: 'No valid sensor fields loaded',
    });
    return issues;
  }

  // Check declining DO trend
  if (
    latest.dissolvedOxygen !== null &&
    (latest.dissolvedOxygen < t.doWarnMin || f.trendLabel === 'falling' || f.trendLabel === 'rapidly_falling')
  ) {
    const isCritical =
      latest.dissolvedOxygen < t.doCriticalMin || f.riskLevel === 'high';
    issues.push({
      id: 'do-risk',
      priority: isCritical ? 'P1' : 'P2',
      riskLevel: isCritical ? 'critical' : 'moderate',
      title: {
        en: isCritical ? 'Critical oxygen depletion risk' : 'Declining dissolved oxygen trend',
        te: isCritical ? 'తీవ్ర ఆక్సిజన్ తగ్గుదల ప్రమాదం' : 'ఆక్సిజన్ తగ్గుతున్న ధోరణి',
        hi: isCritical ? 'गंभीर ऑक्सीजन कमी का जोखिम' : 'घटती घुलित ऑक्सीजन प्रवृत्ति',
      },
      cause: {
        en: 'High respiration load (stock biomass, plankton die-off, organic sludge), elevated water temperature, or insufficient aeration.',
        te: 'అధిక చేపల/రొయ్యల సాంద్రత, నీటి ఉష్ణోగ్రత పెరుగుదల లేదా ఏరేటర్ సామర్థ్యం సరిపోకపోవడం.',
        hi: 'अधिक जैविक भार, उच्च तापमान, प्लवक क्षय या अपर्याप्त एरेशन।',
      },
      action: {
        en: 'Check aerator operation, verify the DO probe against a handheld meter, pause heavy feeding, and monitor pond surface behavior.',
        te: 'ఏరేటర్ పనితీరు తనిఖీ చేయండి, DO ప్రోబ్‌ను సరిచూసుకోండి, ఆహారం తాత్కాలికంగా నిలిపివేయండి.',
        hi: 'एरेटर संचालन जांचें, DO प्रोब सत्यापित करें, भारी चारा रोकें और तालाब की सतह देखें।',
      },
      explanation: {
        en: 'DO is decreasing continuously. Sustained low oxygen stresses shrimp/fish, slows growth, and increases susceptibility to secondary issues.',
        te: 'DO నిరంతరం తగ్గుతోంది. ఏరేటర్ ఆన్‌లో ఉందో తనిఖీ చేసి ఆక్సిజన్ స్థాయిని నిశితంగా గమనించండి.',
        hi: 'DO लगातार घट रहा है। एरेटर संचालन, DO प्रोब और तालाब की स्थिति की तुरंत निगरानी करें।',
      },
      supportingReadings: `DO: ${latest.dissolvedOxygen.toFixed(2)} mg/L · Slope: ${
        f.slopePerHour !== null ? `${f.slopePerHour >= 0 ? '+' : ''}${f.slopePerHour.toFixed(2)} mg/L/hr` : 'N/A'
      } · Aerator: ${latest.aeratorOn === true ? 'ON' : latest.aeratorOn === false ? 'OFF' : 'N/A'}`,
    });
  }

  // pH imbalance
  if (latest.ph !== null && (latest.ph < t.phMin || latest.ph > t.phMax)) {
    const high = latest.ph > t.phMax;
    issues.push({
      id: 'ph-imbalance',
      priority: 'P2',
      riskLevel: Math.abs(latest.ph - (high ? t.phMax : t.phMin)) > t.phWarnMargin ? 'high' : 'moderate',
      title: {
        en: high ? 'Elevated pond pH' : 'Low pond pH',
        te: high ? 'అధిక pH స్థాయి' : 'తక్కువ pH స్థాయి',
        hi: high ? 'उच्च pH स्तर' : 'कम pH स्तर',
      },
      cause: {
        en: high
          ? 'Intense afternoon algae photosynthesis or low buffering alkalinity.'
          : 'Excess organic decomposition, heavy rain runoff, or low alkalinity.',
        te: high
          ? 'మధ్యాహ్నం ఆల్గే కిరణజన్య సంయోగక్రియ ఎక్కువగా జరగడం.'
          : 'భారీ వర్షపు నీరు లేదా సేంద్రియ వ్యర్థాల కుళ్లిపోవడం.',
        hi: high
          ? 'दोपहर में अत्यधिक शैवाल प्रकाश संश्लेषण या कम क्षारीयता।'
          : 'अधिक जैविक अपघटन, बारिश का पानी या कम क्षारीयता।',
      },
      action: {
        en: 'Confirm with a calibrated pH probe, measure total alkalinity, and avoid abrupt chemical corrections without technical advice.',
        te: 'కాలిబ్రేటెడ్ pH మీటర్‌తో నిర్ధారించి ఆల్కలినిటీ పరీక్షించండి.',
        hi: 'कैलिब्रेटेड pH मीटर से पुष्टि करें और कुल क्षारीयता मापें।',
      },
      explanation: {
        en: high
          ? 'High pH increases toxic un-ionized ammonia fraction even at moderate total ammonia levels.'
          : 'Low pH stresses gill function and reduces beneficial nitrifying bacteria activity.',
        te: 'అసమతుల్య pH జలచరాల మొప్పలపై ఒత్తిడి కలిగిస్తుంది.',
        hi: 'असंतुलित pH मछलियों/झींगों पर तनाव डालता है और अमोनिया विषाक्तता बढ़ा सकता है।',
      },
      supportingReadings: `pH: ${latest.ph.toFixed(2)} (target ${t.phMin.toFixed(1)}–${t.phMax.toFixed(1)})`,
    });
  }

  // Temperature stress
  if (latest.temperature !== null && (latest.temperature < t.tempMin || latest.temperature > t.tempMax)) {
    const hot = latest.temperature > t.tempMax;
    issues.push({
      id: 'temp-stress',
      priority: 'P3',
      riskLevel: 'moderate',
      title: {
        en: hot ? 'Water temperature above target' : 'Water temperature below target',
        te: hot ? 'నీటి ఉష్ణోగ్రత ఎక్కువగా ఉంది' : 'నీటి ఉష్ణోగ్రత తక్కువగా ఉంది',
        hi: hot ? 'जल तापमान लक्ष्य से अधिक है' : 'जल तापमान लक्ष्य से कम है',
      },
      cause: {
        en: hot ? 'Strong solar heating or shallow water column.' : 'Cold weather front or overnight radiant cooling.',
        te: hot ? 'తీవ్రమైన ఎండ లేదా తక్కువ నీటి లోతు.' : 'చల్లని వాతావరణం.',
        hi: hot ? 'तेज धूप या कम पानी की गहराई।' : 'ठंडा मौसम या रात की ठंडक।',
      },
      action: {
        en: hot
          ? 'Maintain aeration to prevent thermal stratification and verify afternoon DO levels.'
          : 'Avoid overfeeding during cooler temperatures when metabolic rate slows.',
        te: hot
          ? 'నీటి పొరల విభజన తగ్గించేందుకు ఏరేషన్ కొనసాగించండి.'
          : 'చల్లని సమయంలో ఆహారాన్ని నియంత్రించండి.',
        hi: hot
          ? 'थर्मल स्ट्रैटिफिकेशन रोकने के लिए एरेशन बनाए रखें।'
          : 'कम तापमान में चारा मात्रा नियंत्रित करें।',
      },
      explanation: {
        en: 'Water temperature governs oxygen solubility and metabolic demand simultaneously.',
        te: 'ఉష్ణోగ్రత ఆక్సిజన్ కరిగే సామర్థ్యాన్ని ప్రభావితం చేస్తుంది.',
        hi: 'तापमान ऑक्सीजन की घुलनशीलता और चयापचय दोनों को प्रभावित करता है।',
      },
      supportingReadings: `Temp: ${latest.temperature.toFixed(1)} °C (target ${t.tempMin}–${t.tempMax} °C)`,
    });
  }

  // Turbidity
  if (latest.turbidity !== null && latest.turbidity >= t.turbidityWarn) {
    issues.push({
      id: 'turbidity-high',
      priority: 'P3',
      riskLevel: latest.turbidity >= t.turbidityCritical ? 'high' : 'moderate',
      title: {
        en: 'High turbidity / suspended solids',
        te: 'అధిక మసకదనం / నీటి కలుషితం',
        hi: 'उच्च गंदलापन / निलंबित कण',
      },
      cause: {
        en: 'Suspended silt, dense algal bloom, uneaten feed, or biofilm fouling on the optical sensor lens.',
        te: 'నీటిలో బురద, అధిక ఆల్గే లేదా సెన్సర్ లెన్స్‌పై మలినాలు.',
        hi: 'निलंबित मिट्टी, घना शैवाल या ऑप्टिकल सेंसर लेंस पर गंदगी।',
      },
      action: {
        en: 'Clean and verify the turbidity probe first, then evaluate pond water transparency visually with a Secchi disc.',
        te: 'ముందుగా సెన్సర్ లెన్స్ శుభ్రం చేసి సెక్కీ డిస్క్‌తో పారదర్శకత చూడండి.',
        hi: 'पहले सेंसर लेंस साफ करें और फिर सेक्की डिस्क से पानी की पारदर्शिता जांचें।',
      },
      explanation: {
        en: 'Excess turbidity limits light penetration and increases oxygen demand at night.',
        te: 'అధిక మసకదనం రాత్రివేళ ఆక్సిజన్ వినియోగాన్ని పెంచుతుంది.',
        hi: 'अधिक गंदलापन रात में ऑक्सीजन की खपत बढ़ा देता है।',
      },
      supportingReadings: `Turbidity: ${latest.turbidity.toFixed(0)} NTU (warn ≥ ${t.turbidityWarn} NTU)`,
    });
  }

  if (issues.length === 0) {
    issues.push({
      id: 'nominal',
      priority: 'OK',
      riskLevel: 'low',
      title: {
        en: 'All monitored parameters within configured target range',
        te: 'అన్ని పర్యవేక్షణ విలువలు సాధారణ స్థాయిలో ఉన్నాయి',
        hi: 'सभी निगरानी किए गए पैरामीटर निर्धारित सीमा के भीतर हैं',
      },
      cause: {
        en: 'Balanced aeration, stable weather, and steady feeding rhythm.',
        te: 'సమతుల్య ఏరేషన్ మరియు స్థిరమైన వాతావరణం.',
        hi: 'संतुलित एरेशन और स्थिर मौसम।',
      },
      action: {
        en: 'Continue routine pre-dawn checks, sensor cleaning, and scheduled water-quality lab tests (ammonia, nitrite, alkalinity).',
        te: 'రోజువారీ తెల్లవారుజాము తనిఖీలు మరియు సెన్సర్ శుభ్రత కొనసాగించండి.',
        hi: 'नियमित सुबह की जांच, सेंसर सफाई और लैब परीक्षण जारी रखें।',
      },
      explanation: {
        en: 'No threshold violations detected in the latest reading. Note that IoT sensors do not replace ammonia, nitrite, or microbiological tests.',
        te: 'తాజా రీడింగ్‌లో హెచ్చరికలు లేవు. అమ్మోనియా మరియు నైట్రైట్ పరీక్షలను విడిగా చేయండి.',
        hi: 'नवीनतम रीडिंग में कोई उल्लंघन नहीं है। अमोनिया/नाइट्राइट जांच अलग से करवाते रहें।',
      },
      supportingReadings: `DO: ${latest.dissolvedOxygen ?? 'N/A'} mg/L · pH: ${latest.ph ?? 'N/A'} · Temp: ${latest.temperature ?? 'N/A'} °C`,
    });
  }

  return issues;
}
