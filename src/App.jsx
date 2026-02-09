import React, { useEffect, useMemo, useRef, useState } from "react";
import { auth } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import AuthPanel from "./AuthPanel";
import { loadProgressFromCloud, saveProgressToCloud, mergeProgress } from "./cloudSync";

/**
 * 🎯 Features:
 * - Local progress tracking (streak, minutes, words learned, quiz accuracy)
 * - Activities: Flashcards, Quiz, Mouse & Cheese game (snake-style), Pronunciation practice
 * - Game uses canvas + arrow keys
 * - Each cheese = speaks a new French word via Web Speech API (TTS)
 */

/** Themed vocab packs (expand anytime) */
const THEMED_VOCAB = [
  {
    theme: "Greetings & politeness",
    words: [
      { fr: "bonjour", en: "hello" },
      { fr: "salut", en: "hi" },
      { fr: "bonsoir", en: "good evening" },
      { fr: "au revoir", en: "goodbye" },
      { fr: "merci", en: "thank you" },
      { fr: "s’il vous plaît", en: "please" },
      { fr: "de rien", en: "you’re welcome" },
      { fr: "pardon", en: "sorry / excuse me" },
      { fr: "oui", en: "yes" },
      { fr: "non", en: "no" },
    ],
  },
  {
    theme: "Introductions",
    words: [
      { fr: "je m’appelle…", en: "my name is…" },
      { fr: "et vous ?", en: "and you?" },
      { fr: "enchanté(e)", en: "nice to meet you" },
      { fr: "je suis…", en: "I am…" },
      { fr: "tu es…", en: "you are…" },
    ],
  },
  {
    theme: "Question words",
    words: [
      { fr: "qui", en: "who" },
      { fr: "quoi", en: "what" },
      { fr: "où", en: "where" },
      { fr: "quand", en: "when" },
      { fr: "pourquoi", en: "why" },
      { fr: "comment", en: "how" },
      { fr: "combien", en: "how many / how much" },
    ],
  },
  {
    theme: "Numbers 0–20",
    words: [
      { fr: "zéro", en: "zero" },
      { fr: "un", en: "one" },
      { fr: "deux", en: "two" },
      { fr: "trois", en: "three" },
      { fr: "quatre", en: "four" },
      { fr: "cinq", en: "five" },
      { fr: "six", en: "six" },
      { fr: "sept", en: "seven" },
      { fr: "huit", en: "eight" },
      { fr: "neuf", en: "nine" },
      { fr: "dix", en: "ten" },
      { fr: "onze", en: "eleven" },
      { fr: "douze", en: "twelve" },
      { fr: "treize", en: "thirteen" },
      { fr: "quatorze", en: "fourteen" },
      { fr: "quinze", en: "fifteen" },
      { fr: "seize", en: "sixteen" },
      { fr: "dix-sept", en: "seventeen" },
      { fr: "dix-huit", en: "eighteen" },
      { fr: "dix-neuf", en: "nineteen" },
      { fr: "vingt", en: "twenty" },
    ],
  },
  {
    theme: "Family & relationships",
    words: [
      { fr: "famille", en: "family" },
      { fr: "mère", en: "mother" },
      { fr: "père", en: "father" },
      { fr: "sœur", en: "sister" },
      { fr: "frère", en: "brother" },
      { fr: "ami(e)", en: "friend" },
      { fr: "couple", en: "couple" },
    ],
  },
  {
    theme: "Professions",
    words: [
      { fr: "professeur", en: "teacher" },
      { fr: "médecin", en: "doctor" },
      { fr: "ingénieur", en: "engineer" },
      { fr: "cuisinier", en: "cook" },
      { fr: "étudiant", en: "student" },
      { fr: "serveur", en: "waiter" },
      { fr: "artiste", en: "artist" },
    ],
  },
  {
    theme: "Describing people",
    words: [
      { fr: "sympa", en: "nice" },
      { fr: "drôle", en: "funny" },
      { fr: "jeune", en: "young" },
      { fr: "vieux", en: "old" },
      { fr: "grand", en: "tall / big" },
      { fr: "petit", en: "small / short" },
      { fr: "beau", en: "handsome / beautiful" },
      { fr: "gentil", en: "kind" },
    ],
  },
  {
    theme: "Daily activities",
    words: [
      { fr: "se lever", en: "to get up" },
      { fr: "travailler", en: "to work" },
      { fr: "étudier", en: "to study" },
      { fr: "faire du sport", en: "to exercise" },
      { fr: "se doucher", en: "to shower" },
      { fr: "se coucher", en: "to go to bed" },
    ],
  },
  {
    theme: "Common verbs",
    words: [
      { fr: "aller", en: "to go" },
      { fr: "manger", en: "to eat" },
      { fr: "boire", en: "to drink" },
      { fr: "aimer", en: "to like" },
      { fr: "vouloir", en: "to want" },
      { fr: "dormir", en: "to sleep" },
    ],
  },
  {
    theme: "Time words",
    words: [
      { fr: "aujourd’hui", en: "today" },
      { fr: "demain", en: "tomorrow" },
      { fr: "hier", en: "yesterday" },
      { fr: "maintenant", en: "now" },
      { fr: "plus tard", en: "later" },
      { fr: "matin", en: "morning" },
      { fr: "soir", en: "evening" },
    ],
  },
  {
    theme: "Food & drinks",
    words: [
      { fr: "eau", en: "water" },
      { fr: "café", en: "coffee" },
      { fr: "thé", en: "tea" },
      { fr: "pain", en: "bread" },
      { fr: "fromage", en: "cheese" },
      { fr: "poulet", en: "chicken" },
      { fr: "poisson", en: "fish" },
      { fr: "salade", en: "salad" },
    ],
  },
  {
    theme: "Meals",
    words: [
      { fr: "petit déjeuner", en: "breakfast" },
      { fr: "déjeuner", en: "lunch" },
      { fr: "dîner", en: "dinner" },
      { fr: "dessert", en: "dessert" },
      { fr: "plat du jour", en: "dish of the day" },
    ],
  },
  {
    theme: "Ordering phrases",
    words: [
      { fr: "je voudrais…", en: "I would like…" },
      { fr: "le menu", en: "the menu" },
      { fr: "l’addition", en: "the bill" },
      { fr: "c’est combien ?", en: "how much is it?" },
      { fr: "s’il vous plaît", en: "please" },
    ],
  },
  {
    theme: "City places",
    words: [
      { fr: "hôtel", en: "hotel" },
      { fr: "gare", en: "station" },
      { fr: "rue", en: "street" },
      { fr: "musée", en: "museum" },
      { fr: "pharmacie", en: "pharmacy" },
      { fr: "restaurant", en: "restaurant" },
    ],
  },
  {
    theme: "Directions",
    words: [
      { fr: "à gauche", en: "left" },
      { fr: "à droite", en: "right" },
      { fr: "tout droit", en: "straight ahead" },
      { fr: "près", en: "near" },
      { fr: "loin", en: "far" },
    ],
  },
  {
    theme: "Transportation",
    words: [
      { fr: "bus", en: "bus" },
      { fr: "train", en: "train" },
      { fr: "métro", en: "subway" },
      { fr: "taxi", en: "taxi" },
      { fr: "billet", en: "ticket" },
    ],
  },
  {
    theme: "Clothing & everyday objects",
    words: [
      { fr: "chemise", en: "shirt" },
      { fr: "pantalon", en: "pants" },
      { fr: "robe", en: "dress" },
      { fr: "chaussures", en: "shoes" },
      { fr: "sac", en: "bag" },
    ],
  },
  {
    theme: "Prices",
    words: [
      { fr: "cher", en: "expensive" },
      { fr: "bon marché", en: "cheap" },
      { fr: "prix", en: "price" },
      { fr: "taille", en: "size" },
    ],
  },
  {
    theme: "Paying & returning",
    words: [
      { fr: "carte", en: "card" },
      { fr: "espèces", en: "cash" },
      { fr: "reçu", en: "receipt" },
      { fr: "remboursement", en: "refund" },
    ],
  },
  {
    theme: "Body parts",
    words: [
      { fr: "tête", en: "head" },
      { fr: "ventre", en: "stomach" },
      { fr: "bras", en: "arm" },
      { fr: "jambe", en: "leg" },
      { fr: "dos", en: "back" },
    ],
  },
  {
    theme: "Symptoms",
    words: [
      { fr: "douleur", en: "pain" },
      { fr: "fièvre", en: "fever" },
      { fr: "fatigué(e)", en: "tired" },
      { fr: "malade", en: "sick" },
    ],
  },
  {
    theme: "Pharmacy / doctor phrases",
    words: [
      { fr: "au secours !", en: "help!" },
      { fr: "docteur", en: "doctor" },
      { fr: "médicament", en: "medicine" },
      { fr: "j’ai mal", en: "it hurts / I’m in pain" },
    ],
  },
  {
    theme: "Feelings",
    words: [
      { fr: "heureux", en: "happy" },
      { fr: "triste", en: "sad" },
      { fr: "stressé(e)", en: "stressed" },
      { fr: "calme", en: "calm" },
    ],
  },
  {
    theme: "Likes & dislikes",
    words: [
      { fr: "j’aime", en: "I like" },
      { fr: "j’adore", en: "I love" },
      { fr: "je n’aime pas", en: "I don’t like" },
      { fr: "je préfère", en: "I prefer" },
    ],
  },
  {
    theme: "Opinions",
    words: [
      { fr: "je pense que…", en: "I think that…" },
      { fr: "à mon avis", en: "in my opinion" },
      { fr: "c’est bien", en: "it’s good" },
      { fr: "c’est mauvais", en: "it’s bad" },
    ],
  },
];

const VOCAB = THEMED_VOCAB.flatMap((pack) => pack.words);

const LS_KEY = "frenchForHer.progress.v1";

/** ---------- helpers ---------- */
function todayKey() {
  // local date yyyy-mm-dd
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveProgress(p) {
  localStorage.setItem(LS_KEY, JSON.stringify(p));
}

function normalizeForCompare(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getDeviceId() {
  const key = "frenchForHer.deviceId";
  let id = localStorage.getItem(key);
  if (!id) {
    id = "device_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, id);
  }
  return id;
}


// Levenshtein distance
function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,     // delete
        dp[i][j - 1] + 1,     // insert
        dp[i - 1][j - 1] + cost // substitute
      );
    }
  }
  return dp[m][n];
}

function similarityScore(expected, heard) {
  const a = normalizeForCompare(expected);
  const b = normalizeForCompare(heard);
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  const dist = levenshtein(a, b);
  const sim = 1 - dist / maxLen;
  return Math.round(sim * 100);
}

function isSpeechRecognitionSupported() {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/** ---------- TTS: speak French word ---------- */
function speakFrench(text) {
  // Works best in Chrome/Safari. Must be triggered after user interaction.
  if (!("speechSynthesis" in window)) return;

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "fr-FR";
  utter.rate = 0.92;
  utter.pitch = 1.02;

  // Try to pick a French voice if available
  const voices = window.speechSynthesis.getVoices?.() || [];
  const frenchVoice =
    voices.find((v) => v.lang?.toLowerCase().startsWith("fr")) ||
    voices.find((v) => (v.name || "").toLowerCase().includes("french"));

  if (frenchVoice) utter.voice = frenchVoice;

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}

/** ---------- App ---------- */
export default function App() {
  const [tab, setTab] = useState("flashcards"); // flashcards | quiz | game
  const [themeFilter, setThemeFilter] = useState("All");
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState("—");
  const [cloudReady, setCloudReady] = useState(false);
  const cloudReadyRef = useRef(false);
  const cloudSaveTimerRef = useRef(null);
  const deviceIdRef = useRef(getDeviceId());

  const [progress, setProgress] = useState(() => {
    const existing = loadProgress();
    if (existing) return existing;

    // initial
    return {
      lastActiveDay: null,
      streak: 0,
      totalMinutes: 0,
      totalWordsLearned: 0,
      learnedWords: [], // array of fr strings
      // daily buckets
      daily: {
        // [dayKey]: { minutes, wordsLearned, quizCorrect, quizTotal }
      },
    };
  });

  // session timer -> counts minutes while page is open
  const sessionStartRef = useRef(Date.now());
  const lastMinuteTickRef = useRef(Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastMinuteTickRef.current;
      if (elapsed >= 60_000) {
        const mins = Math.floor(elapsed / 60_000);
        lastMinuteTickRef.current += mins * 60_000;
        addMinutes(mins);
      }
    }, 2_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    // load voices (some browsers need a small delay)
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  useEffect(() => {
  const unsub = onAuthStateChanged(auth, (u) => {
    console.log("firebase user:", u);
    setUser(u);
  });

  return () => unsub();
}, []);

  useEffect(() => {
    async function run() {
      if (!user) {
        setSyncStatus("Signed out");
        setCloudReady(false);
        cloudReadyRef.current = false;
        return;
      }

      setSyncStatus("Loading cloud…");
      try {
        const cloud = await loadProgressFromCloud(user.uid);

        if (cloud) {
          setProgress((localP) => mergeProgress(localP, cloud));
        } else {
          // No cloud data yet; we'll upload local on first save
        }

        cloudReadyRef.current = true;
        setCloudReady(true);
        setSyncStatus("Synced ✅");
      } catch (e) {
        cloudReadyRef.current = true; // still allow saving attempts later
        setCloudReady(true);
        setSyncStatus("Offline / cloud unavailable");
      }
    }

    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (!cloudReady) return;

    setSyncStatus("Syncing…");

    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);

    cloudSaveTimerRef.current = setTimeout(async () => {
      try {
        // 🔴 NEW: always merge with latest cloud before saving
        const latestCloud = await loadProgressFromCloud(user.uid);

        const merged =
          latestCloud
            ? mergeProgress(progress, latestCloud)
            : progress;

        await saveProgressToCloud(user.uid, merged);

        setSyncStatus("Synced ✅");
      } catch {
        setSyncStatus("Offline / sync failed");
      }
    }, 1200);


    return () => {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    };
  }, [progress, user, cloudReady]);

  useEffect(() => {
    if (!user) return;
    if (!cloudReady) return;

    let cancelled = false;

    async function pullOnce() {
      try {
        const cloud = await loadProgressFromCloud(user.uid);
        if (!cloud || cancelled) return;

        // Merge cloud into local so other devices show up quickly
        setProgress((localP) => mergeProgress(localP, cloud));
      } catch {
        // ignore polling errors (offline)
      }
    }

    pullOnce();

    const id = setInterval(pullOnce, 10_000);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [user, cloudReady]);


  function showToast(msg) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1800);
  }

  function ensureTodayBucket(p) {
    const t = todayKey();
    const daily = { ...(p.daily || {}) };
    if (!daily[t]) {
      daily[t] = { minutes: 0, wordsLearned: 0, quizCorrect: 0, quizTotal: 0 };
    }
    return { ...p, daily };
  }

  function touchStreak(p) {
    const t = todayKey();
    const last = p.lastActiveDay;

    if (!last) {
      return { ...p, lastActiveDay: t, streak: 1 };
    }
    if (last === t) return p;

    // compute yesterday key
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

    if (last === y) {
      return { ...p, lastActiveDay: t, streak: p.streak + 1 };
    }
    return { ...p, lastActiveDay: t, streak: 1 };
  }

  function addMinutes(mins) {
    if (!mins) return;

    const deviceId = deviceIdRef.current;

    setProgress((prev) => {
      let p = ensureTodayBucket(prev);
      p = touchStreak(p);

      const t = todayKey();

      // NEW: per-device minute bucket
      const dailyDeviceMinutes = { ...(p.dailyDeviceMinutes || {}) };
      const perDay = { ...(dailyDeviceMinutes[t] || {}) };

      perDay[deviceId] = (perDay[deviceId] || 0) + mins;
      dailyDeviceMinutes[t] = perDay;

      // Keep the existing daily[t].minutes for UI/back-compat for now,
      // but compute it as sum across devices for today.
      const sumTodayMinutes = Object.values(perDay).reduce((s, v) => s + (v || 0), 0);

      const daily = {
        ...p.daily,
        [t]: {
          ...p.daily[t],
          minutes: sumTodayMinutes,
        },
      };

      // Recompute totalMinutes from dailyDeviceMinutes across all days/devices
      const totalMinutes = Object.values(dailyDeviceMinutes).reduce((sum, dayObj) => {
        return sum + Object.values(dayObj || {}).reduce((s, v) => s + (v || 0), 0);
      }, 0);

      return { ...p, dailyDeviceMinutes, daily, totalMinutes };
    });
  }


  function markWordLearned(wordFr) {
    setProgress((prev) => {
      let p = ensureTodayBucket(prev);
      p = touchStreak(p);
      const t = todayKey();

      const already = new Set(p.learnedWords || []);
      if (already.has(wordFr)) return p;

      const learnedWords = [...(p.learnedWords || []), wordFr];
      const daily = {
        ...p.daily,
        [t]: { ...p.daily[t], wordsLearned: p.daily[t].wordsLearned + 1 },
      };
      return {
        ...p,
        learnedWords,
        daily,
        totalWordsLearned: (p.totalWordsLearned || 0) + 1,
      };
    });
  }

  function recordQuizResult(correct) {
    setProgress((prev) => {
      let p = ensureTodayBucket(prev);
      p = touchStreak(p);
      const t = todayKey();
      const bucket = p.daily[t];
      const daily = {
        ...p.daily,
        [t]: {
          ...bucket,
          quizTotal: bucket.quizTotal + 1,
          quizCorrect: bucket.quizCorrect + (correct ? 1 : 0),
        },
      };
      return { ...p, daily };
    });
  }

  function resetAll() {
    const fresh = {
      lastActiveDay: null,
      streak: 0,
      totalMinutes: 0,
      totalWordsLearned: 0,
      learnedWords: [],
      daily: {},
    };
    setProgress(fresh);
    saveProgress(fresh);
    showToast("Reset complete ✨");
  }

  const today = todayKey();
  const todayBucket = progress.daily?.[today] || { minutes: 0, wordsLearned: 0, quizCorrect: 0, quizTotal: 0 };
  const accuracy = todayBucket.quizTotal ? Math.round((todayBucket.quizCorrect / todayBucket.quizTotal) * 100) : 0;

  const activeVocab = useMemo(() => {
    if (themeFilter === "All") return VOCAB;
    const pack = THEMED_VOCAB.find((t) => t.theme === themeFilter);
    return pack?.words?.length ? pack.words : VOCAB;
  }, [themeFilter]);

  return (
    <div className="container">
      <div className="header">
        <div className="brand">
          <div className="logo"><span>🇫🇷💋</span></div>
          <div className="title">
            <h1>How to: French</h1>
            <p>A playful French practice space (flashcards • quizzes • mouse & cheese)</p>
          </div>
        </div>
        <div className="topActions">
          <AuthPanel user={user} />
          <span className="pill">☁️ {syncStatus}</span>
          <button className="button" onClick={() => { speakFrench("Bonjour !"); showToast("Voice check: Bonjour !"); }}>
            🔊 Test voice
          </button>
          <button className="button" onClick={resetAll}>↩ Reset</button>
        </div>
      </div>

      {user ? (
        <div className="grid">
          {/* Left: activities */}
          <div className="card">
            <div className="cardHead">
              <div>
                <h2>Activities</h2>
                <p>Switch modes often. Small variety = faster learning + better motivation.</p>
              </div>
              <div className="row">
                <span className="pill">🔥 Streak: <b style={{ color: "var(--text)" }}>{progress.streak}</b></span>
                <span className="pill">📅 Today: <b style={{ color: "var(--text)" }}>{today}</b></span>
              </div>
            </div>

            <div className="tabs">
              <button className={`tab ${tab === "flashcards" ? "active" : ""}`} onClick={() => setTab("flashcards")}>
                ✨ Flashcards
              </button>
              <button className={`tab ${tab === "quiz" ? "active" : ""}`} onClick={() => setTab("quiz")}>
                🧠 Quiz
              </button>
              <button className={`tab ${tab === "game" ? "active" : ""}`} onClick={() => setTab("game")}>
                🧀 Mouse & Cheese
              </button>
              <button className={`tab ${tab === "pronounce" ? "active" : ""}`} onClick={() => setTab("pronounce")}>
                🗣️ Pronunciation
              </button>
            </div>

            <div className="themeRow">
              <div className="smallNote">Theme</div>
              <div className="themeControls">
                <select
                  className="themeSelect"
                  value={themeFilter}
                  onChange={(e) => setThemeFilter(e.target.value)}
                  aria-label="Select vocabulary theme"
                >
                  <option value="All">All</option>
                  {THEMED_VOCAB.map((pack) => (
                    <option key={pack.theme} value={pack.theme}>{pack.theme}</option>
                  ))}
                </select>
                <span className="pill">Words: <b style={{ color: "var(--text)" }}>{activeVocab.length}</b></span>
              </div>
            </div>

            <div className="content">
              {tab === "flashcards" && (
                <Flashcards
                  key={`flash-${themeFilter}`}
                  vocab={activeVocab}
                  onSpeak={(fr) => speakFrench(fr)}
                  onLearn={(fr) => { markWordLearned(fr); showToast(`Learned: ${fr}`); }}
                />
              )}
              {tab === "quiz" && (
                <Quiz
                  key={`quiz-${themeFilter}`}
                  vocab={activeVocab}
                  onSpeak={(fr) => speakFrench(fr)}
                  onResult={(correct) => {
                    recordQuizResult(correct);
                    showToast(correct ? "Correct ✅" : "Not quite — try again 💜");
                  }}
                />
              )}
              {tab === "game" && (
                <MouseCheeseGame
                  vocab={activeVocab}
                  learnedSet={new Set(progress.learnedWords || [])}
                  onNewWord={(pair) => {
                    // speak + record
                    speakFrench(pair.fr);
                    markWordLearned(pair.fr);
                    showToast(`🧀 ${pair.fr} — ${pair.en}`);
                  }}
                />
              )}
              {tab === "pronounce" && (
                <PronunciationPractice
                  vocab={VOCAB}
                  onSpeak={(fr) => speakFrench(fr)}
                  onLearn={(fr) => {
                    markWordLearned(fr);
                    showToast(`Learned: ${fr}`);
                  }}
                />
              )}
              <div className="hr" />
              <p className="smallNote">
                Tip: For the best voice-over, use Chrome or Safari and click once inside the page first (browser audio policy).
                In the game, use   <span className="kbd">↑</span> <span className="kbd">↓</span> <span className="kbd">←</span> <span className="kbd">→</span> .
              </p>
            </div>
          </div>

          {/* Right: progress */}
          <div className="card">
            <div className="cardHead">
              <div>
                <h2>Daily Progress</h2>
                <p>Everything saves automatically on this device.</p>
              </div>
              <span className="badge">localStorage</span>
            </div>

            <div className="stats">
              <div className="stat">
                <div className="label">Today minutes</div>
                <div className="value">{todayBucket.minutes}</div>
                <div className="hint">Auto-counts while the tab is open.</div>
              </div>
              <div className="stat">
                <div className="label">Today words learned</div>
                <div className="value">{todayBucket.wordsLearned}</div>
                <div className="hint">From any activity.</div>
              </div>
              <div className="stat">
                <div className="label">Quiz accuracy (today)</div>
                <div className="value">{accuracy}%</div>
                <div className="hint">{todayBucket.quizCorrect}/{todayBucket.quizTotal} correct</div>
              </div>
              <div className="stat">
                <div className="label">Total words learned</div>
                <div className="value">{progress.totalWordsLearned}</div>
                <div className="hint">Unique French words mastered.</div>
              </div>
            </div>

            <div style={{ padding: "0 16px 16px" }}>
              <div className="panel">
                <p className="big">Tonight’s mini plan</p>
                <p className="sub">5 mins flashcards → 5 mins quiz → 5 mins mouse & cheese. Repeat once.</p>
                <div className="hr" />
                <div className="row">
                  <span className="pill">⏱ Total minutes: <b style={{ color: "var(--text)" }}>{progress.totalMinutes}</b></span>
                  <span className="pill">📚 Learned: <b style={{ color: "var(--text)" }}>{(progress.learnedWords || []).length}</b></span>
                </div>
                <div className="hr" />
                <p className="smallNote">
                  Learned words:{" "}
                  {(progress.learnedWords || []).slice(-12).reverse().map((w) => (
                    <span key={w} className="badge" style={{ marginRight: 6, display: "inline-block", marginBottom: 6 }}>
                      {w}
                    </span>
                  ))}
                  {(!progress.learnedWords || progress.learnedWords.length === 0) && (
                    <span className="smallNote">Start playing to collect cheese 🧀</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="cardHead">
            <div>
              <h2>Sign in to begin</h2>
              <p>Your activities and progress will appear here once you’re logged in.</p>
            </div>
          </div>
        </div>
      )}

      <div className={`toast ${toast ? "show" : ""}`}>
        <span>✨</span>
        <span>{toast}</span>
      </div>
    </div>
  );
}

/** ---------- Flashcards ---------- */
function Flashcards({ vocab, onSpeak, onLearn }) {
  const [i, setI] = useState(0);
  const [showMeaning, setShowMeaning] = useState(false);

  const card = vocab[i % vocab.length];

  return (
    <div className="flash">
      <div className="flashCard" onClick={() => setShowMeaning((s) => !s)} role="button" tabIndex={0}>
        <div className="flashWord">{card.fr}</div>
        <div className="flashMeaning">{showMeaning ? card.en : "Tap to reveal meaning"}</div>
        <div className="flashMeta">
          <span className="flashCount">Card {i + 1}/{vocab.length}</span>
        </div>
      </div>

      <div className="row">
        <button className="button" onClick={() => { onSpeak(card.fr); }}>
          🔊 Speak
        </button>
        <button className="button" onClick={() => { onLearn(card.fr); }}>
          ✅ Mark learned
        </button>
        <button className="button" onClick={() => { setI((n) => (n - 1 + vocab.length) % vocab.length); setShowMeaning(false); }}>
          ← Prev
        </button>
        <button className="button" onClick={() => { setI((n) => (n + 1) % vocab.length); setShowMeaning(false); }}>
          Next →
        </button>
      </div>
    </div>
  );
}

/** ---------- Quiz ---------- */
function Quiz({ vocab, onSpeak, onResult }) {
  const [q, setQ] = useState(() => makeQuestion(vocab));
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState("");

  function pick(choice) {
    if (locked) return;
    const correct = choice === q.answer;
    setLocked(true);
    setFeedback(correct ? "Correct ✅" : `Not quite — answer: ${q.answer}`);
    onResult(correct);

    setTimeout(() => {
      setQ(makeQuestion(vocab));
      setLocked(false);
      setFeedback("");
    }, 900);
  }

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <p className="big" style={{ marginBottom: 2 }}>{q.prompt}</p>
          <p className="sub" style={{ marginTop: 0 }}>Choose the correct French word.</p>
        </div>
        <button className="button" onClick={() => onSpeak(q.answer)}>🔊 Speak answer</button>
      </div>

      <div className="hr" />

      <div className="choiceGrid">
        {q.choices.map((c) => (
          <div key={c} className="choice" onClick={() => pick(c)}>
            <b style={{ fontSize: 16 }}>{c}</b>
          </div>
        ))}
      </div>

      <div className="hr" />
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="badge">English → French</span>
        <span className="smallNote">{feedback}</span>
      </div>
    </div>
  );
}

function makeQuestion(vocab) {
  const correct = vocab[Math.floor(Math.random() * vocab.length)];
  const distractors = shuffle(vocab.filter((v) => v.fr !== correct.fr)).slice(0, 3);
  const choices = shuffle([correct.fr, ...distractors.map((d) => d.fr)]);
  return {
    prompt: `“${correct.en}” in French is…`,
    answer: correct.fr,
    choices,
  };
}

/** ---------- Mouse & Cheese Game (Snake-style) ---------- */
function MouseCheeseGame({ vocab, learnedSet, onNewWord }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [lastWord, setLastWord] = useState(null);
  const [speed, setSpeed] = useState(7); // frames per second-ish

  // game refs (so we don't re-render on every tick)
  const dirRef = useRef({ x: 1, y: 0 });
  const nextDirRef = useRef({ x: 1, y: 0 });
  const mouseRef = useRef([{ x: 8, y: 8 }]); // segments
  const cheeseRef = useRef({ x: 14, y: 10 });
  const gridRef = useRef({ w: 24, h: 16 });
  const deadRef = useRef(false);

  // pick next vocab word: prefer unlearned
  const pickWord = useMemo(() => {
    const unlearned = vocab.filter((v) => !learnedSet.has(v.fr));
    const pool = unlearned.length ? unlearned : vocab;
    return () => pool[Math.floor(Math.random() * pool.length)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocab, learnedSet.size]);

  // key controls
  useEffect(() => {
    function onKeyDown(e) {
      const k = e.key;
      const isArrow = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k);
      if (isArrow) e.preventDefault();

      const cur = dirRef.current;
      let nd = null;
      if (k === "ArrowUp") nd = { x: 0, y: -1 };
      if (k === "ArrowDown") nd = { x: 0, y: 1 };
      if (k === "ArrowLeft") nd = { x: -1, y: 0 };
      if (k === "ArrowRight") nd = { x: 1, y: 0 };

      if (!nd) return;

      // prevent reversing into itself
      if (mouseRef.current.length > 1 && nd.x === -cur.x && nd.y === -cur.y) return;

      nextDirRef.current = nd;
    }
    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // place cheese not on mouse
  function placeCheese() {
    const { w, h } = gridRef.current;
    const occupied = new Set(mouseRef.current.map((s) => `${s.x},${s.y}`));
    let x, y;
    do {
      x = Math.floor(Math.random() * w);
      y = Math.floor(Math.random() * h);
    } while (occupied.has(`${x},${y}`));
    cheeseRef.current = { x, y };
  }

  function reset() {
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    mouseRef.current = [{ x: 8, y: 8 }];
    cheeseRef.current = { x: 14, y: 10 };
    deadRef.current = false;
    setScore(0);
    setLastWord(null);
  }

  // render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const scale = 24; // pixels per tile
    const { w, h } = gridRef.current;
    canvas.width = w * scale;
    canvas.height = h * scale;

    let lastTime = 0;
    let acc = 0;
    const step = 1000 / speed;

    function drawTile(x, y, kind) {
      const px = x * scale;
      const py = y * scale;

      // background grid
      ctx.fillStyle = "rgba(255,255,255,.03)";
      ctx.fillRect(px, py, scale, scale);

      if (kind === "mouse") {
        // mouse body
        ctx.fillStyle = "rgba(124,92,255,.9)";
        ctx.fillRect(px + 3, py + 3, scale - 6, scale - 6);

        // ears
        ctx.fillStyle = "rgba(255,90,165,.9)";
        ctx.fillRect(px + 5, py + 5, 6, 6);
        ctx.fillRect(px + scale - 11, py + 5, 6, 6);
      }
      if (kind === "head") {
        ctx.fillStyle = "rgba(61,255,176,.92)";
        ctx.fillRect(px + 2, py + 2, scale - 4, scale - 4);
        // eyes
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(px + 5, py + 7, 5, 5);
        ctx.fillRect(px + scale - 10, py + 7, 5, 5);
      }
      if (kind === "cheese") {
        ctx.fillStyle = "rgba(255,213,107,.95)";
        ctx.fillRect(px + 5, py + 5, scale - 10, scale - 10);
        // holes
        ctx.fillStyle = "rgba(0,0,0,.20)";
        ctx.fillRect(px + 9, py + 10, 3, 3);
        ctx.fillRect(px + 14, py + 13, 3, 3);
        ctx.fillRect(px + 11, py + 15, 3, 3);
      }
    }

    function draw() {
      // clear
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // subtle vignette
      ctx.fillStyle = "rgba(0,0,0,.12)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // grid and pieces
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          drawTile(x, y, null);
        }
      }

      // cheese
      drawTile(cheeseRef.current.x, cheeseRef.current.y, "cheese");

      // mouse
      const mouse = mouseRef.current;
      mouse.forEach((seg, idx) => drawTile(seg.x, seg.y, idx === 0 ? "head" : "mouse"));

      // overlay if dead
      if (deadRef.current) {
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.font = "bold 22px system-ui";
        ctx.fillText("Game Over", 18, 40);
        ctx.font = "14px system-ui";
        ctx.fillText("Press Start to try again.", 18, 62);
      }
    }

    function tick() {
      if (deadRef.current) return;

      // apply queued direction
      dirRef.current = nextDirRef.current;

      const mouse = mouseRef.current;
      const head = mouse[0];
      const { x: dx, y: dy } = dirRef.current;
      const { w, h } = gridRef.current;

      const next = { x: head.x + dx, y: head.y + dy };

      // wrap-around edges (friendlier)
      if (next.x < 0) next.x = w - 1;
      if (next.x >= w) next.x = 0;
      if (next.y < 0) next.y = h - 1;
      if (next.y >= h) next.y = 0;

      // collision with self
      const hitSelf = mouse.some((s, idx) => idx !== 0 && s.x === next.x && s.y === next.y);
      if (hitSelf) {
        deadRef.current = true;
        return;
      }

      mouse.unshift(next); // new head

      // cheese?
      if (next.x === cheeseRef.current.x && next.y === cheeseRef.current.y) {
        setScore((s) => s + 1);

        // speak new word + show it
        const pair = pickWord();
        setLastWord(pair);
        onNewWord(pair);

        placeCheese();

        // slight speed-up over time
        setSpeed((sp) => clamp(sp + 0.25, 6, 12));
      } else {
        mouse.pop(); // normal move (no growth)
      }
    }

    function loop(ts) {
      if (!running) {
        draw();
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      if (!lastTime) lastTime = ts;
      const dt = ts - lastTime;
      lastTime = ts;
      acc += dt;

      while (acc >= step) {
        tick();
        acc -= step;
      }

      draw();
      rafRef.current = requestAnimationFrame(loop);
    }

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, speed, pickWord, onNewWord]);

  return (
    <div className="canvasWrap">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="pill">Score: <b style={{ color: "var(--text)" }}>{score}</b></span>
        <span className="pill">
          Controls: <span className="kbd">↑</span> <span className="kbd">↓</span> <span className="kbd">←</span> <span className="kbd">→</span>
        </span>
      </div>

      <div className="canvasBox">
        <canvas ref={canvasRef} />
      </div>

      <div className="row">
        {!running ? (
          <button
            className="button"
            onClick={() => {
              reset();
              setRunning(true);
              // prime TTS by speaking a tiny phrase once (helps some browsers)
              speakFrench("On y va !");
            }}
          >
            ▶ Start
          </button>
        ) : (
          <button className="button" onClick={() => setRunning(false)}>⏸ Pause</button>
        )}
        <button className="button" onClick={() => { reset(); setRunning(false); }}>
          ↩ Reset
        </button>
      </div>

      <div className="panel">
        <p className="big" style={{ marginBottom: 4 }}>Word drop (voice-over)</p>
        <p className="sub" style={{ marginTop: 0 }}>
          Eat cheese to hear a new French word or phrase. Repeat it out loud while you keep playing.
        </p>
        <div className="hr" />
        {lastWord ? (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 900 }}>{lastWord.fr}</div>
              <div style={{ color: "var(--muted)", marginTop: 4 }}>{lastWord.en}</div>
            </div>
            <button className="button" onClick={() => speakFrench(lastWord.fr)}>🔊 Repeat</button>
          </div>
        ) : (
          <p className="smallNote">No word yet — grab the first cheese 🧀</p>
        )}
      </div>
    </div>
  );
}

/** ---------- Pronunciation practice ---------- */
function PronunciationPractice({ vocab, onSpeak, onLearn }) {
  const [index, setIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [score, setScore] = useState(null);
  const [status, setStatus] = useState("");
  const [interim, setInterim] = useState("");
  const recogRef = useRef(null);

  const target = vocab[index % vocab.length];

  useEffect(() => {
    // cleanup on unmount
    return () => {
      try {
        recogRef.current?.stop?.();
      } catch {}
    };
  }, []);

  function start() {
    if (!isSpeechRecognitionSupported()) {
      setStatus("SpeechRecognition not supported here. Use Chrome on desktop.");
      return;
    }

    setHeard("");
    setInterim("");
    setScore(null);
    setStatus("Listening… speak clearly and naturally.");
    setListening(true);

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recog = new SR();
    recogRef.current = recog;

    // French recognition model
    recog.lang = "fr-FR";

    // Give fast feedback
    recog.continuous = false;
    recog.interimResults = true;
    recog.maxAlternatives = 3;

    recog.onresult = (event) => {
      let interimText = "";
      let finalText = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript || "";
        if (res.isFinal) finalText += txt;
        else interimText += txt;
      }

      if (interimText) setInterim(interimText.trim());
      if (finalText) setHeard(finalText.trim());
    };

    recog.onerror = (e) => {
      // common: "not-allowed" if mic denied
      setStatus(`Mic/recognition error: ${e.error || "unknown"}.`);
      setListening(false);
    };

    recog.onend = () => {
      setListening(false);
      setInterim("");

      // Compute score if we got something
      if (heardRef.current.trim().length === 0) {
        setStatus("No speech detected. Try again (and make sure mic permission is allowed).");
        return;
      }

      const s = similarityScore(target.fr, heardRef.current);
      setScore(s);

      if (s >= 90) setStatus("Excellent ✅ (native-level match)");
      else if (s >= 75) setStatus("Great 💜 (very close)");
      else if (s >= 55) setStatus("Good start 👍 (try again slower)");
      else setStatus("Try again — focus on the syllables 👂");
    };

    // Start recognition (must be user-initiated)
    try {
      recog.start();
    } catch (e) {
      setStatus("Couldn’t start recognition (try refreshing and allowing mic).");
      setListening(false);
    }
  }

  function stop() {
    try {
      recogRef.current?.stop?.();
    } catch {}
    setListening(false);
    setStatus("Stopped.");
  }

  // Keep latest "heard" for onend scoring
  const heardRef = useRef("");
  useEffect(() => {
    heardRef.current = heard;
  }, [heard]);

  const supported = isSpeechRecognitionSupported();

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <p className="big" style={{ marginBottom: 2 }}>Pronunciation Practice</p>
          <p className="sub" style={{ marginTop: 0 }}>
            Chrome-only. Click “Start”, say the French word, and get a similarity score.
          </p>
        </div>
        <span className="badge">{supported ? "Chrome supported ✅" : "Not supported ❌"}</span>
      </div>

      <div className="hr" />

      <div className="flashCard" style={{ minHeight: 0 }}>
        <div className="flashWord">{target.fr}</div>
        <div className="flashMeaning">{target.en}</div>
        <div className="flashMeta">
          <span>Say it out loud</span>
          <span>Tip: Tap 🔊 first</span>
        </div>
      </div>

      <div className="row" style={{ marginTop: 10 }}>
        <button className="button" onClick={() => onSpeak(target.fr)}>🔊 Hear it</button>

        {!listening ? (
          <button className="button" onClick={start}>🎙️ Start</button>
        ) : (
          <button className="button" onClick={stop}>⏹ Stop</button>
        )}

        <button className="button" onClick={() => { onLearn(target.fr); }}>
          ✅ Mark learned
        </button>

        <button className="button" onClick={() => { setIndex((n) => (n - 1 + vocab.length) % vocab.length); setHeard(""); setScore(null); setStatus(""); }}>
          ← Prev
        </button>
        <button className="button" onClick={() => { setIndex((n) => (n + 1) % vocab.length); setHeard(""); setScore(null); setStatus(""); }}>
          Next →
        </button>
      </div>

      <div className="hr" />

      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <div className="label" style={{ color: "var(--muted)", fontSize: 12 }}>Chrome heard</div>
          <div style={{ fontSize: 18, fontWeight: 800, marginTop: 6 }}>
            {heard || (interim ? <span style={{ opacity: 0.8 }}>{interim}</span> : "—")}
          </div>
          <div className="smallNote" style={{ marginTop: 6 }}>{status}</div>
        </div>

        <div style={{ textAlign: "right" }}>
          <div className="label" style={{ color: "var(--muted)", fontSize: 12 }}>Score</div>
          <div style={{ fontSize: 34, fontWeight: 900, marginTop: 2 }}>
            {score === null ? "—" : `${score}%`}
          </div>
          <div className="smallNote">edit-distance similarity</div>
        </div>
      </div>

      <div className="hr" />

      <p className="smallNote">
        If the score seems harsh: accents are stripped for comparison, but SpeechRecognition can still mishear.
        Best results: quiet room, speak a touch slower, and keep attempts short.
      </p>
    </div>
  );
}
