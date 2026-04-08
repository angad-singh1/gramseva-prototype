// STATE

var state = {
  lang: 'hi',
  userText: '',
  parsed: {},
  results: []
};


// SCHEMES CONFIG (hardcoded for prototype)
var SCHEMES = [
  {
    id: 'PM_KISAN',
    name: 'PM-KISAN',
    fullName: 'PM Kisan Samman Nidhi',
    benefit: '₹6,000/year — 3 installments of ₹2,000 directly to bank',
    check: function(u) {
      return u.isfarmer && u.income < 200000;
    },
    failReason: 'Must be a farmer (किसान) with income below ₹2 lakh/year'
  },
  {
    id: 'AYUSHMAN',
    name: 'Ayushman Bharat',
    fullName: 'PM Jan Arogya Yojana',
    benefit: '₹5 lakh/year free health insurance',
    check: function(u) {
      return u.income < 180000 && !u.hasGovtJob;
    },
    failReason: 'Income must be below ₹1.8 lakh/year or no government job'
  },
  {
    id: 'PM_AWAS',
    name: 'PM Awas Yojana',
    fullName: 'Pradhan Mantri Awas Yojana (Gramin)',
    benefit: 'Up to ₹1.2 lakh subsidy for building a pucca house',
    check: function(u) {
      return !u.hasPuccaHouse && u.income < 300000;
    },
    failReason: 'Must not own a pucca house and income below ₹3 lakh'
  }
];

// SCREEN NAVIGATION

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(function(s) {
    s.classList.remove('active');
  });
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
}

// LANGUAGE SELECTION
function selectLang(lang) {
  state.lang = lang;
  var ex = document.getElementById('voice-example');
  var exEn = document.getElementById('voice-example-en');
  var label = document.getElementById('voice-lang-label');

  if (lang === 'en') {
    ex.textContent = '"I have 2 acres of land, I am a farmer, annual income 1.5 lakh, family of 4 people"';
    exEn.textContent = 'Tap the mic and speak clearly';
    label.textContent = 'Tell us about yourself';
  } else if (lang === 'mr') {
    ex.textContent = '"माझ्याकडे 2 एकर जमीन आहे, मी शेतकरी आहे, वार्षिक उत्पन्न दीड लाख आहे"';
    exEn.textContent = 'Tap mic and speak in Marathi';
    label.textContent = 'तुमची माहिती सांगा';
  } else {
    ex.textContent = '"मेरे पास 2 एकड़ ज़मीन है, मैं किसान हूं, सालाना आय डेढ़ लाख है, परिवार में 4 लोग हैं"';
    exEn.textContent = '"I have 2 acres of land, I am a farmer, annual income 1.5 lakh, family of 4"';
    label.textContent = 'अपनी जानकारी बताएं';
  }
  showScreen('s-voice');
}

// VOICE RECOGNITION

var recognition = null;
var isListening = false;

function toggleMic() {
  if (isListening) {
    stopMic();
  } else {
    startMic();
  }
}

function startMic() {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    setMicStatus('Voice not supported. Please type below.', true);
    return;
  }
  recognition = new SR();
  recognition.lang = state.lang === 'hi' ? 'hi-IN' : state.lang === 'mr' ? 'mr-IN' : 'en-IN';
  recognition.continuous = false;
  recognition.interimResults = true;

  recognition.onstart = function() {
    isListening = true;
    document.getElementById('micBtn').classList.add('listening');
    setMicStatus('🔴 सुन रहा है… / Listening…');
    document.getElementById('micLabel').textContent = 'रोकने के लिए दबाएं / Tap to stop';
  };

  recognition.onresult = function(e) {
    var transcript = '';
    for (var i = 0; i < e.results.length; i++) {
      transcript += e.results[i][0].transcript;
    }
    document.getElementById('textInput').value = transcript;
  };

  recognition.onerror = function(e) {
    setMicStatus('माइक काम नहीं किया। नीचे टाइप करें।', true);
    stopMic();
  };

  recognition.onend = function() {
    stopMic();
    if (document.getElementById('textInput').value.trim()) {
      setMicStatus('✅ सुन लिया / Got it!');
    }
  };

  recognition.start();
}

function stopMic() {
  isListening = false;
  document.getElementById('micBtn').classList.remove('listening');
  document.getElementById('micLabel').textContent = 'यहाँ दबाएं और बोलें / Tap & Speak';
  if (recognition) { try { recognition.stop(); } catch(e) {} }
}

function setMicStatus(msg, isError) {
  var el = document.getElementById('micStatus');
  el.textContent = msg;
  el.className = 'mic-status' + (isError ? ' error' : '');
}
 
// INPUT PARSER
function parseInput(text) {
  text = text.toLowerCase();

  var isfarmer = /किसान|farmer|kisan|kheti|खेती|शेतकरी/.test(text);

  // Extract income — handle lakh/लाख
  var income = 0;
  var incomeLakhMatch = text.match(/(\d+\.?\d*)\s*(lakh|लाख|lac)/i);
  var incomeKMatch = text.match(/(\d+)\s*k\b/i);
  var incomeRawMatch = text.match(/(\d{4,6})/);
  // Handle "डेढ़" = 1.5 lakh
  if (/डेढ़|dhed|dedh|1\.5/.test(text)) {
    income = 150000;
  } else if (incomeLakhMatch) {
    income = parseFloat(incomeLakhMatch[1]) * 100000;
  } else if (incomeKMatch) {
    income = parseInt(incomeKMatch[1]) * 1000;
  } else if (incomeRawMatch) {
    income = parseInt(incomeRawMatch[1]);
  } else {
    income = 120000; // default assumption
  }

  var hasPuccaHouse = /pucca|पक्का|pakka|brick|cement/.test(text);
  var hasGovtJob = /sarkari|government job|सरकारी नौकरी|govt/.test(text);

  var landMatch = text.match(/(\d+\.?\d*)\s*(acre|एकड़|bigha|बीघा)/i);
  var land = landMatch ? parseFloat(landMatch[1]) : 0;

  return { isfarmer, income, hasPuccaHouse, hasGovtJob, land };
}


// ELIGIBILITY CHECK

function checkEligibility(parsed) {
  return SCHEMES.map(function(scheme) {
    var eligible = scheme.check(parsed);
    return {
      name: scheme.name,
      fullName: scheme.fullName,
      benefit: scheme.benefit,
      eligible: eligible,
      reason: eligible ? null : scheme.failReason
    };
  });
}


// SUBMIT & LOADING

function submitInput() {
  var text = document.getElementById('textInput').value.trim();
  if (!text) {
    setMicStatus('कुछ बोलें या टाइप करें / Please speak or type something', true);
    return;
  }
  state.userText = text;
  state.parsed = parseInput(text);
  showScreen('s-loading');
  runLoadingAnimation();
}

function runLoadingAnimation() {
  var bar = document.getElementById('progressBar');
  var label = document.getElementById('schemeChecking');
  var checkLabels = [
    'PM-KISAN जाँच रहे हैं…',
    'Ayushman Bharat जाँच रहे हैं…',
    'PM Awas Yojana जाँच रहे हैं…',
    'परिणाम तैयार हो रहे हैं…'
  ];
  var step = 0;

  function tick() {
    step++;
    bar.style.width = (step * 25) + '%';
    label.textContent = checkLabels[step - 1] || '';
    if (step < 4) {
      setTimeout(tick, 600);
    } else {
      setTimeout(showResults, 500);
    }
  }
  setTimeout(tick, 300);
}


// RENDER RESULTS

function showResults() {
  state.results = checkEligibility(state.parsed);

  var eligible = state.results.filter(function(r) { return r.eligible; });
  var notEligible = state.results.filter(function(r) { return !r.eligible; });

  // Summary banner
  document.getElementById('resultsSummary').innerHTML =
    '<strong>' + eligible.length + ' योजना मिली</strong> जिसके लिए आप पात्र हैं।<br/>' +
    'You qualify for <strong>' + eligible.length + ' scheme' + (eligible.length !== 1 ? 's' : '') + '</strong>.';

  // Eligible cards
  var eList = document.getElementById('eligibleList');
  eList.innerHTML = '';
  if (eligible.length === 0) {
    eList.innerHTML = '<p style="color:var(--text3);font-size:14px;margin-bottom:12px;">कोई योजना नहीं मिली / No eligible schemes found</p>';
  }
  eligible.forEach(function(r) {
    eList.innerHTML +=
      '<div class="scheme-card eligible">' +
        '<div class="scheme-top">' +
          '<div class="scheme-name">' + r.name + '</div>' +
          '<span class="badge yes">पात्र ✓</span>' +
        '</div>' +
        '<div class="scheme-detail">' + r.benefit + '</div>' +
      '</div>';
  });

  // Not eligible cards
  var nList = document.getElementById('notEligibleList');
  nList.innerHTML = '';
  notEligible.forEach(function(r) {
    nList.innerHTML +=
      '<div class="scheme-card not-eligible">' +
        '<div class="scheme-top">' +
          '<div class="scheme-name">' + r.name + '</div>' +
          '<span class="badge no">अपात्र ✗</span>' +
        '</div>' +
        '<div class="scheme-reason">कारण: ' + r.reason + '</div>' +
      '</div>';
  });

  showScreen('s-results');

  // Auto-read results aloud
  setTimeout(function() {
    var msg = eligible.length > 0
      ? 'बधाई हो। आप ' + eligible.map(function(r){return r.name;}).join(' और ') + ' के लिए पात्र हैं। अगले कदम देखने के लिए नीचे दबाएं।'
      : 'माफ़ करें। आप किसी योजना के लिए पात्र नहीं हैं। कृपया CSC केंद्र पर जाएं।';
    speak(msg);
  }, 400);
}

function goToSteps() {
  showScreen('s-steps');
  setTimeout(function() {
    speak('PM-KISAN के लिए आवेदन करने के लिए, पहले आधार कार्ड, ज़मीन का कागज़ और बैंक पासबुक लेकर Rampur CSC केंद्र जाएं। ऑपरेटर से फॉर्म भरवाएं। रसीद लेना न भूलें।');
  }, 300);
}


// TEXT-TO-SPEECH

function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  var utt = new SpeechSynthesisUtterance(text);
  utt.lang = state.lang === 'hi' ? 'hi-IN' : state.lang === 'mr' ? 'mr-IN' : 'en-IN';
  utt.rate = 0.88;
  utt.pitch = 1.0;
  window.speechSynthesis.speak(utt);
}

function replayAudio() {
  speak('PM-KISAN के लिए आवेदन करने के लिए, पहले आधार कार्ड, ज़मीन का कागज़ और बैंक पासबुक लेकर Rampur CSC केंद्र जाएं। ऑपरेटर से फॉर्म भरवाएं। रसीद लेना न भूलें।');
}


// DEMO MODE 

function runDemo() {
  state.lang = 'hi';
  state.userText = 'मैं किसान हूं, मेरे पास 2 एकड़ ज़मीन है, सालाना आय डेढ़ लाख है, परिवार में 4 लोग हैं';
  document.getElementById('textInput').value = state.userText;
  state.parsed = parseInput(state.userText);
  showScreen('s-loading');

  // Reset progress bar
  document.getElementById('progressBar').style.width = '0%';
  runLoadingAnimation();
}
