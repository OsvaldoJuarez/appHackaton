import { supabase } from "./supabase";

const RED_SENTIMENT_THRESHOLD = -0.3;
const ALERT_COOLDOWN_HOURS = 12;
const DEEP_RED_CAPSULES = 5;

type RecentCapsule = {
  sentiment_score: number | null;
  created_at: string;
};

export type AlertResult = {
  shouldAlert: boolean;
  kind?: "rescue" | "underlying";
  rescueCapsule?: {
    id: string;
    audio_url: string;
    transcript: string | null;
    created_at: string;
    sentiment_score: number | null;
  };
};

export async function checkForAlert(userId: string): Promise<AlertResult> {
  const { data: state } = await supabase
    .from("user_state")
    .select("last_alert_at")
    .eq("user_id", userId)
    .maybeSingle();

  const { data: recent } = await supabase
    .from("capsules")
    .select("sentiment_score, created_at")
    .eq("user_id", userId)
    .not("sentiment_score", "is", null)
    .order("created_at", { ascending: false });

  const allRedCapsules = getRedCapsules(recent || []);
  const redCapsulesSinceLastDeepAlert = getCapsulesAfter(
    allRedCapsules,
    state?.last_alert_at,
  );

  if (redCapsulesSinceLastDeepAlert.length >= DEEP_RED_CAPSULES) {
    return {
      shouldAlert: true,
      kind: "underlying",
    };
  }

  if (state?.last_alert_at && isInsideCooldown(state.last_alert_at)) {
    return { shouldAlert: false };
  }

  if (allRedCapsules.length === 0) {
    return { shouldAlert: false };
  }

  const rescue = await findRescueCapsule(userId);
  if (!rescue) {
    return { shouldAlert: false };
  }

  return {
    shouldAlert: true,
    kind: "rescue",
    rescueCapsule: rescue,
  };
}

export async function markAlertShown(userId: string) {
  await supabase.from("user_state").upsert({
    user_id: userId,
    last_alert_at: new Date().toISOString(),
  });
}

function isInsideCooldown(lastAlertAt: string) {
  const lastAlert = new Date(lastAlertAt);
  const hoursSince = (Date.now() - lastAlert.getTime()) / (1000 * 60 * 60);
  return hoursSince < ALERT_COOLDOWN_HOURS;
}

export function isRedSentiment(score?: number | null) {
  return typeof score === "number" && score <= RED_SENTIMENT_THRESHOLD;
}

function getRedCapsules(recent: RecentCapsule[]) {
  return recent.filter(
    (capsule) =>
      isRedSentiment(capsule.sentiment_score),
  );
}

function getCapsulesAfter(capsules: RecentCapsule[], date?: string | null) {
  if (!date) return capsules;

  const timestamp = new Date(date).getTime();
  return capsules.filter(
    (capsule) => new Date(capsule.created_at).getTime() > timestamp,
  );
}

export async function findRescueCapsule(userId: string) {
  const { data } = await supabase
    .from("capsules")
    .select("id, audio_url, transcript, created_at, sentiment_score")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);

  const rescueCapsules = (data || []).filter((capsule) =>
    isRescueAudioUrl(capsule.audio_url),
  );

  if (rescueCapsules.length === 0) {
    return null;
  }

  const randomIndex = getRandomIndex(rescueCapsules.length);
  return rescueCapsules[randomIndex];
}

function isRescueAudioUrl(audioUrl: string) {
  return audioUrl.includes("/rescue/") || audioUrl.includes("/rescue-");
}

function getRandomIndex(length: number) {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % length;
  }

  return Math.floor(Math.random() * length);
}
