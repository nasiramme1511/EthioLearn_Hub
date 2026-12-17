import type { AttemptStatus } from "@/generated/prisma/client";
import { seededShuffle } from "@/modules/questions/domain/random";

export interface PresentationInputQuestion {
  id: string;
  options: Array<{ id: string }>;
}

export interface AttemptPresentation {
  version: 1;
  seed: number;
  questionOrder: string[];
  optionOrder: Record<string, string[]>;
}

export function buildPresentation(questions: readonly PresentationInputQuestion[], seed: number): AttemptPresentation {
  return {
    version: 1,
    seed,
    questionOrder: seededShuffle(
      questions.map((question) => question.id),
      seed,
    ),
    optionOrder: Object.fromEntries(
      questions.map((question) => [
        question.id,
        seededShuffle(
          question.options.map((option) => option.id),
          seed ^ question.id.length,
        ),
      ]),
    ),
  };
}

export function computeDeadline(startedAt: Date, durationMinutes: number) {
  return new Date(startedAt.getTime() + durationMinutes * 60_000);
}

export function isExpired(deadline: Date | null, now = new Date()) {
  return Boolean(deadline && deadline.getTime() <= now.getTime());
}

export function remainingSeconds(deadline: Date | null, now = new Date()) {
  if (!deadline) return null;
  return Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
}

export function timeSpentSeconds(startedAt: Date, endedAt = new Date()) {
  return Math.max(0, Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000));
}

/**
 * Time spent is capped at the authoritative deadline so a candidate who leaves
 * a tab open for days cannot inflate the recorded duration.
 */
export function recordedTimeSpent(startedAt: Date, deadline: Date | null, endedAt = new Date()) {
  const effectiveEnd = deadline && endedAt.getTime() > deadline.getTime() ? deadline : endedAt;
  return timeSpentSeconds(startedAt, effectiveEnd);
}

export function formatRemaining(deadline: Date, now = new Date()) {
  const totalSeconds = Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

/**
 * Offset between the server clock and the browser clock. The countdown must be
 * rendered using `new Date(Date.now() + offset)` so changing the device clock
 * cannot extend an examination.
 */
export function serverClockOffset(serverNow: Date, clientNow = new Date()) {
  return serverNow.getTime() - clientNow.getTime();
}

export function correctedNow(offsetMs: number, clientNow = new Date()) {
  return new Date(clientNow.getTime() + offsetMs);
}

const ATTEMPT_TRANSITIONS: Record<AttemptStatus, readonly AttemptStatus[]> = {
  IN_PROGRESS: ["SUBMITTED", "AUTO_SUBMITTED", "CANCELLED"],
  SUBMITTED: [],
  AUTO_SUBMITTED: [],
  CANCELLED: [],
  // Reserved for operational cleanup of abandoned records. Normal timed
  // expiration is graded and recorded as AUTO_SUBMITTED instead.
  EXPIRED: [],
};

export function canTransitionAttempt(from: AttemptStatus, to: AttemptStatus) {
  return ATTEMPT_TRANSITIONS[from].includes(to);
}

export function assertAttemptTransition(from: AttemptStatus, to: AttemptStatus) {
  if (!canTransitionAttempt(from, to)) {
    throw new Error(`Attempt cannot move from ${from} to ${to}`);
  }
}

export type AttemptEditabilityReason = "EDITABLE" | "SUBMITTED" | "EXPIRED";

export interface AttemptEditability {
  editable: boolean;
  reason: AttemptEditabilityReason;
}

/**
 * Single source of truth for whether an attempt still accepts answer writes.
 * The server evaluates this on every save; the browser never decides it.
 */
export function evaluateAttemptEditability(
  attempt: { status: AttemptStatus; deadlineAt: Date | null },
  now = new Date(),
): AttemptEditability {
  if (attempt.status !== "IN_PROGRESS") return { editable: false, reason: "SUBMITTED" };
  if (isExpired(attempt.deadlineAt, now)) return { editable: false, reason: "EXPIRED" };
  return { editable: true, reason: "EDITABLE" };
}
