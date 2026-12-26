import type { PondAlert, PondProfile } from '../types/aquaculture';
import { isStaleTimestamp } from './validation';

export function buildAlertsForPonds(ponds: PondProfile[], acknowledgedIds: Set<string>): PondAlert[] {
  const alerts: PondAlert[] = [];

  for (const pond of ponds) {
    const t = pond.thresholds;
    const latest = pond.latest;
    const nowIso = latest?.timestamp ?? new Date().toISOString();

    if (pond.isRealChannel && pond.connectionState === 'error') {
      const id = `${pond.id}-cloud-err`;
      alerts.push({
        id,
        pondId: pond.id,
        pondName: pond.name,
        category: 'cloud_disconnected',
        severity: 'critical',
        timestamp: new Date().toISOString(),
        title: {
          en: 'Cloud Connection Unavailable',
          te: 'క్లౌడ్ కనెక్షన్ అందుబాటులో లేదు',
          hi: 'क्लाउड कनेक्शन उपलब्ध नहीं',
        },
        description: {
          en: pond.connectionError || 'Unable to reach ThingSpeak channel 3613220.',
          te: 'ThingSpeak ఛానెల్ 3613220 నుండి డేటా అందడం లేదు.',
          hi: 'ThingSpeak चैनल 3613220 से डेटा प्राप्त नहीं हो सका।',
        },
        action: {
          en: 'Verify Read API Key in System Configuration or inspect ESP32 Wi-Fi connectivity.',
          te: 'సెట్టింగులలో Read API Key తనిఖీ చేయండి లేదా ESP32 Wi-Fi కనెక్షన్ చూడండి.',
          hi: 'कॉन्फ़िगरेशन में Read API Key जांचें या ESP32 Wi-Fi कनेक्टिविटी देखें।',
        },
        acknowledged: acknowledgedIds.has(id),
        isSimulated: false,
      });
    }

    if (!latest) {
      if (pond.connectionState !== 'loading') {
        const id = `${pond.id}-sensor-offline`;
        alerts.push({
          id,
          pondId: pond.id,
          pondName: pond.name,
          category: 'sensor_disconnected',
          severity: 'warning',
          timestamp: nowIso,
          title: {
            en: 'No Sensor Telemetry Received',
            te: 'సెన్సర్ డేటా అందలేదు',
            hi: 'कोई सेंसर डेटा प्राप्त नहीं हुआ',
          },
          description: {
            en: `${pond.name} currently has no valid readings available.`,
            te: `${pond.name} నుండి సరైన రీడింగ్స్ లేవు.`,
            hi: `${pond.name} से कोई वैध रीडिंग उपलब्ध नहीं है।`,
          },
          action: {
            en: 'Check probe power supply, wiring, and ThingSpeak channel feed status.',
            te: 'ప్రోబ్ విద్యుత్ సరఫరా మరియు వైరింగ్ తనిఖీ చేయండి.',
            hi: 'प्रोब पावर सप्लाई, वायरिंग और ThingSpeak फ़ीड स्थिति जांचें।',
          },
          acknowledged: acknowledgedIds.has(id),
          isSimulated: pond.isSimulated,
        });
      }
      continue;
    }

    if (latest.faults && latest.faults.length > 0) {
      const id = `${pond.id}-probe-fault`;
      alerts.push({
        id,
        pondId: pond.id,
        pondName: pond.name,
        category: 'sensor_disconnected',
        severity: 'warning',
        timestamp: latest.timestamp ?? nowIso,
        title: {
          en: 'Sensor Probe Fault Detected',
          te: 'సెన్సర్ ప్రోబ్ లోపం గుర్తించబడింది',
          hi: 'सेंसर प्रोब में त्रुटि पाई गई',
        },
        description: {
          en: `${latest.faults.join('; ')}. Valid readings from other probes continue streaming normally.`,
          te: `${latest.faults.join('; ')}. ఇతర సెన్సర్ల సరైన రీడింగ్స్ కొనసాగుతున్నాయి.`,
          hi: `${latest.faults.join('; ')}। अन्य प्रोब की वैध रीडिंग सामान्य रूप से जारी हैं।`,
        },
        action: {
          en: 'Inspect the faulted probe connector, calibration, and analog signal wiring.',
          te: 'లోపం ఉన్న ప్రోబ్ కనెక్టర్ మరియు వైరింగ్ తనిఖీ చేయండి.',
          hi: 'त्रुटि वाले प्रोब कनेक्टर, कैलिब्रेशन और वायरिंग की जांच करें।',
        },
        readingSummary: latest.faults[0],
        acknowledged: acknowledgedIds.has(id),
        isSimulated: pond.isSimulated,
      });
    }

    if (pond.isRealChannel && !pond.isSimulated && isStaleTimestamp(latest.timestamp, 20)) {
      const id = `${pond.id}-stale`;
      alerts.push({
        id,
        pondId: pond.id,
        pondName: pond.name,
        category: 'sensor_disconnected',
        severity: 'warning',
        timestamp: latest.timestamp ?? nowIso,
        title: {
          en: 'Stale Sensor Feed (> 20 min)',
          te: 'పాత సెన్సర్ డేటా (> 20 నిమిషాలు)',
          hi: 'पुराना सेंसर डेटा (> 20 मिनट)',
        },
        description: {
          en: 'Latest ThingSpeak entry is older than 20 minutes.',
          te: 'చివరి ThingSpeak ఎంట్రీ 20 నిమిషాల కంటే పాతది.',
          hi: 'नवीनतम ThingSpeak प्रविष्टि 20 मिनट से अधिक पुरानी है।',
        },
        action: {
          en: 'Confirm the ESP32 unit is powered and uploading at its scheduled interval.',
          te: 'ESP32 పరికరం ఆన్‌లో ఉండి డేటా పంపుతోందో తనిఖీ చేయండి.',
          hi: 'सुनिश्चित करें कि ESP32 चालू है और नियमित रूप से डेटा भेज रहा है।',
        },
        acknowledged: acknowledgedIds.has(id),
        isSimulated: false,
      });
    }

    if (latest.dissolvedOxygen !== null) {
      if (latest.dissolvedOxygen < t.doCriticalMin) {
        const id = `${pond.id}-do-crit`;
        alerts.push({
          id,
          pondId: pond.id,
          pondName: pond.name,
          category: 'low_do',
          severity: 'critical',
          timestamp: nowIso,
          title: {
            en: 'Critical Low Dissolved Oxygen',
            te: 'అత్యంత తక్కువ కరిగిన ఆక్సిజన్ (DO)',
            hi: 'अत्यंत कम घुलित ऑक्सीजन (DO)',
          },
          description: {
            en: `DO dropped to ${latest.dissolvedOxygen.toFixed(2)} mg/L (critical threshold: ${t.doCriticalMin.toFixed(1)} mg/L).`,
            te: `DO ${latest.dissolvedOxygen.toFixed(2)} mg/L కి పడిపోయింది (ప్రమాద స్థాయి: ${t.doCriticalMin.toFixed(1)} mg/L).`,
            hi: `DO गिरकर ${latest.dissolvedOxygen.toFixed(2)} mg/L हो गया (गंभीर सीमा: ${t.doCriticalMin.toFixed(1)} mg/L)।`,
          },
          action: {
            en: 'Inspect aerator operation immediately, verify DO probe calibration, and reduce feeding until recovered.',
            te: 'వెంటనే ఏరేటర్ పనితీరును పరిశీలించండి, DO ప్రోబ్ తనిఖీ చేయండి మరియు ఆహారం తగ్గించండి.',
            hi: 'तुरंत एरेटर संचालन जांचें, DO प्रोब सत्यापित करें और स्थिति सुधरने तक चारा कम करें।',
          },
          readingSummary: `DO: ${latest.dissolvedOxygen.toFixed(2)} mg/L`,
          acknowledged: acknowledgedIds.has(id),
          isSimulated: pond.isSimulated,
        });
      } else if (latest.dissolvedOxygen < t.doWarnMin) {
        const id = `${pond.id}-do-warn`;
        alerts.push({
          id,
          pondId: pond.id,
          pondName: pond.name,
          category: 'low_do',
          severity: 'warning',
          timestamp: nowIso,
          title: {
            en: 'Low Dissolved Oxygen Warning',
            te: 'తక్కువ ఆక్సిజన్ హెచ్చరిక',
            hi: 'कम ऑक्सीजन चेतावनी',
          },
          description: {
            en: `DO is ${latest.dissolvedOxygen.toFixed(2)} mg/L (warning below ${t.doWarnMin.toFixed(1)} mg/L).`,
            te: `DO ${latest.dissolvedOxygen.toFixed(2)} mg/L గా ఉంది (హెచ్చరిక: ${t.doWarnMin.toFixed(1)} mg/L).`,
            hi: `DO ${latest.dissolvedOxygen.toFixed(2)} mg/L है (चेतावनी सीमा: ${t.doWarnMin.toFixed(1)} mg/L)।`,
          },
          action: {
            en: 'Verify aerator readiness and review 60-minute DO forecast.',
            te: 'ఏరేటర్ సిద్ధతను తనిఖీ చేసి 60 నిమిషాల DO అంచనా చూడండి.',
            hi: 'एरेटर की तैयारी जांचें और 60 मिनट का DO पूर्वानुमान देखें।',
          },
          readingSummary: `DO: ${latest.dissolvedOxygen.toFixed(2)} mg/L`,
          acknowledged: acknowledgedIds.has(id),
          isSimulated: pond.isSimulated,
        });
      }

      // Aerator mismatch detection (low DO while aerator reports OFF)
      if (latest.dissolvedOxygen < t.doAeratorOn && latest.aeratorOn === false) {
        const id = `${pond.id}-aerator-fault`;
        alerts.push({
          id,
          pondId: pond.id,
          pondName: pond.name,
          category: 'aerator_malfunction',
          severity: 'critical',
          timestamp: nowIso,
          title: {
            en: 'Aerator OFF During Low DO',
            te: 'తక్కువ DO సమయంలో ఏరేటర్ ఆఫ్‌లో ఉంది',
            hi: 'कम DO के समय एरेटर बंद है',
          },
          description: {
            en: `DO (${latest.dissolvedOxygen.toFixed(2)} mg/L) is below ON threshold (${t.doAeratorOn.toFixed(1)} mg/L) while Field 5 reports OFF.`,
            te: `DO (${latest.dissolvedOxygen.toFixed(2)} mg/L) ఆన్ స్థాయి కంటే తక్కువగా ఉన్నా ఏరేటర్ ఆఫ్‌లో ఉంది.`,
            hi: `DO (${latest.dissolvedOxygen.toFixed(2)} mg/L) चालू सीमा से कम है जबकि एरेटर बंद दिख रहा है।`,
          },
          action: {
            en: 'Check local ESP32 relay breaker, motor contactor, and power supply immediately.',
            te: 'స్థానిక ESP32 రిలే, మోటార్ కాంటాక్టర్ మరియు విద్యుత్ సరఫరా తనిఖీ చేయండి.',
            hi: 'स्थानीय ESP32 रिले, मोटर कॉन्टैक्टर और बिजली आपूर्ति तुरंत जांचें।',
          },
          readingSummary: `DO: ${latest.dissolvedOxygen.toFixed(2)} mg/L · Aerator: OFF`,
          acknowledged: acknowledgedIds.has(id),
          isSimulated: pond.isSimulated,
        });
      }
    }

    if (latest.ph !== null && (latest.ph < t.phMin || latest.ph > t.phMax)) {
      const severe =
        latest.ph < t.phMin - t.phWarnMargin || latest.ph > t.phMax + t.phWarnMargin;
      const id = `${pond.id}-ph`;
      alerts.push({
        id,
        pondId: pond.id,
        pondName: pond.name,
        category: 'abnormal_ph',
        severity: severe ? 'critical' : 'warning',
        timestamp: nowIso,
        title: {
          en: 'Abnormal pH Reading',
          te: 'అసాధారణ pH స్థాయి',
          hi: 'असामान्य pH स्तर',
        },
        description: {
          en: `pH is ${latest.ph.toFixed(2)} (target range: ${t.phMin.toFixed(1)}–${t.phMax.toFixed(1)}).`,
          te: `pH ${latest.ph.toFixed(2)} గా ఉంది (సూచించిన పరిధి: ${t.phMin.toFixed(1)}–${t.phMax.toFixed(1)}).`,
          hi: `pH ${latest.ph.toFixed(2)} है (लक्ष्य सीमा: ${t.phMin.toFixed(1)}–${t.phMax.toFixed(1)})।`,
        },
        action: {
          en: 'Cross-check with calibrated handheld meter and inspect total alkalinity.',
          te: 'కాలిబ్రేటెడ్ మీటర్‌తో మళ్లీ తనిఖీ చేసి ఆల్కలినిటీ పరిశీలించండి.',
          hi: 'कैलिब्रेटेड मीटर से दोबारा जांचें और कुल क्षारीयता (Alkalinity) देखें।',
        },
        readingSummary: `pH: ${latest.ph.toFixed(2)}`,
        acknowledged: acknowledgedIds.has(id),
        isSimulated: pond.isSimulated,
      });
    }

    if (latest.temperature !== null && (latest.temperature < t.tempMin || latest.temperature > t.tempMax)) {
      const severe =
        latest.temperature < t.tempMin - t.tempWarnMargin ||
        latest.temperature > t.tempMax + t.tempWarnMargin;
      const id = `${pond.id}-temp`;
      alerts.push({
        id,
        pondId: pond.id,
        pondName: pond.name,
        category: 'temperature',
        severity: severe ? 'critical' : 'warning',
        timestamp: nowIso,
        title: {
          en: latest.temperature > t.tempMax ? 'High Water Temperature' : 'Low Water Temperature',
          te: latest.temperature > t.tempMax ? 'అధిక నీటి ఉష్ణోగ్రత' : 'తక్కువ నీటి ఉష్ణోగ్రత',
          hi: latest.temperature > t.tempMax ? 'उच्च जल तापमान' : 'कम जल तापमान',
        },
        description: {
          en: `Temperature is ${latest.temperature.toFixed(1)} °C (target: ${t.tempMin}–${t.tempMax} °C).`,
          te: `ఉష్ణోగ్రత ${latest.temperature.toFixed(1)} °C (పరిధి: ${t.tempMin}–${t.tempMax} °C).`,
          hi: `तापमान ${latest.temperature.toFixed(1)} °C है (सीमा: ${t.tempMin}–${t.tempMax} °C)।`,
        },
        action: {
          en: 'Monitor dissolved oxygen solubility (warm water holds less oxygen) and adjust feeding schedule.',
          te: 'అధిక ఉష్ణోగ్రతలో ఆక్సిజన్ తగ్గుతుంది; ఆహార షెడ్యూల్‌ను సమీక్షించండి.',
          hi: 'गर्म पानी में ऑक्सीजन कम घुलती है; चारा देने का समय समायोजित करें।',
        },
        readingSummary: `Temp: ${latest.temperature.toFixed(1)} °C`,
        acknowledged: acknowledgedIds.has(id),
        isSimulated: pond.isSimulated,
      });
    }

    if (latest.turbidity !== null && latest.turbidity >= t.turbidityWarn) {
      const severe = latest.turbidity >= t.turbidityCritical;
      const id = `${pond.id}-turb`;
      alerts.push({
        id,
        pondId: pond.id,
        pondName: pond.name,
        category: 'turbidity',
        severity: severe ? 'critical' : 'warning',
        timestamp: nowIso,
        title: {
          en: 'Elevated Turbidity Warning',
          te: 'అధిక మసకదనం హెచ్చరిక',
          hi: 'उच्च गंदलापन चेतावनी',
        },
        description: {
          en: `Turbidity reached ${latest.turbidity.toFixed(0)} NTU (warning at ${t.turbidityWarn} NTU).`,
          te: `మసకదనం ${latest.turbidity.toFixed(0)} NTU కు చేరింది.`,
          hi: `गंदलापन ${latest.turbidity.toFixed(0)} NTU तक पहुँच गया।`,
        },
        action: {
          en: 'Verify optical window cleanliness on the turbidity probe and check Secchi visibility or sediment load.',
          te: 'సెన్సర్ లెన్స్ శుభ్రత మరియు చెరువు అడుగున బురద స్థాయిని తనిఖీ చేయండి.',
          hi: 'सेंसर लेंस की सफाई और तालाब में गाद/प्लवक की स्थिति जांचें।',
        },
        readingSummary: `Turbidity: ${latest.turbidity.toFixed(0)} NTU`,
        acknowledged: acknowledgedIds.has(id),
        isSimulated: pond.isSimulated,
      });
    }
  }

  const order = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => {
    if (a.acknowledged !== b.acknowledged) return a.acknowledged ? 1 : -1;
    return order[a.severity] - order[b.severity];
  });
}
