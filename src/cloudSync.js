import { db } from "./firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

export async function loadProgressFromCloud(uid) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  const data = snap.data();
  return data?.progress || null;
}

export async function saveProgressToCloud(uid, progress) {
  const ref = doc(db, "users", uid);
  await setDoc(
    ref,
    { progress, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

// Merge: union learnedWords + merge daily by date using max per field (prevents double-counting)
export function mergeProgress(localP, cloudP) {
  if (!localP && !cloudP) return null;
  if (!localP) return cloudP;
  if (!cloudP) return localP;

  const merged = { ...localP, ...cloudP };

  // learnedWords union
  const union = new Set([...(localP.learnedWords || []), ...(cloudP.learnedWords || [])]);
  merged.learnedWords = Array.from(union);

    // NEW: merge dailyDeviceMinutes by taking max per (day, deviceId)
  const localDDM = localP.dailyDeviceMinutes || {};
  const cloudDDM = cloudP.dailyDeviceMinutes || {};
  const allDaysDDM = new Set([...Object.keys(localDDM), ...Object.keys(cloudDDM)]);

  const mergedDDM = {};
  for (const day of allDaysDDM) {
    const a = localDDM[day] || {};
    const b = cloudDDM[day] || {};
    const devices = new Set([...Object.keys(a), ...Object.keys(b)]);

    const perDevice = {};
    for (const dev of devices) {
      perDevice[dev] = Math.max(a[dev] || 0, b[dev] || 0);
    }
    mergedDDM[day] = perDevice;
  }

  merged.dailyDeviceMinutes = mergedDDM;

  // daily merge
  const localDaily = localP.daily || {};
  const cloudDaily = cloudP.daily || {};
  const dates = new Set([...Object.keys(localDaily), ...Object.keys(cloudDaily)]);

  const daily = {};
  for (const d of dates) {
    const a = localDaily[d] || {};
    const b = cloudDaily[d] || {};
    daily[d] = {
        minutes: Object.values(mergedDDM[d] || {}).reduce((s, v) => s + (v || 0), 0),
        wordsLearned: Math.max(a.wordsLearned || 0, b.wordsLearned || 0),
        quizCorrect: Math.max(a.quizCorrect || 0, b.quizCorrect || 0),
        quizTotal: Math.max(a.quizTotal || 0, b.quizTotal || 0),
    };
  }
  merged.daily = daily;

  // recompute totals
  merged.totalWordsLearned = merged.learnedWords.length;
    merged.totalMinutes = Object.values(mergedDDM).reduce((sum, dayObj) => {
    return sum + Object.values(dayObj || {}).reduce((s, v) => s + (v || 0), 0);
  }, 0);

  // keep the most recent lastActiveDay (yyyy-mm-dd sorts correctly)
  merged.lastActiveDay = [localP.lastActiveDay, cloudP.lastActiveDay].filter(Boolean).sort().pop() || null;
  merged.streak = Math.max(localP.streak || 0, cloudP.streak || 0);

  return merged;
}
