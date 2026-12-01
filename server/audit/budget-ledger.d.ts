/** M4.3B boundary only. Money fields are decimal strings of integer micro-USD. */
type Environment = "production" | "preview" | "development";

export interface AuditReservation {
  readonly priceCardVersion: string;
  readonly countedInputTokens: number;
  readonly inputLimit: number;
  readonly outputLimit: number;
  readonly reservedMicroUsd: string;
}

export type AuditReconciliation =
  | {
      status: "settle";
      priceCardVersion: string;
      inputTokens: number;
      outputTokens: number;
      estimatedMicroUsd: string;
      conservativeInput: boolean;
      overReservation: boolean;
      pauseAdmissions: boolean;
    }
  | {
      status: "hold";
      priceCardVersion: string;
      inputTokens: number | null;
      outputTokens: number | null;
      estimatedMicroUsd: string;
      reason: "unqualified_response" | "invalid_usage";
      pauseAdmissions: true;
    };

export interface AuditAdmission {
  operationHmac: string;
  fingerprint: string;
  environment: Environment;
  expectedPolicy: string;
  expectedGeneration: string;
  reservation: AuditReservation;
}

interface Receipt {
  id: string;
  generation: string;
  environment: Environment;
  policyVersion: string;
  reservation: AuditReservation;
  utcDay: string;
  utcMonth: string;
  pilotId: string;
}

export type AdmissionResult =
  | { status: "granted"; receipt: Receipt }
  | { status: "duplicate"; receipt: Receipt }
  | { status: "conflict" | "denied" | "uncertain" };

/** Only a fresh acknowledged grant permits dispatch. Transport ambiguity fences the operation. */
export interface AuditBudgetLedger {
  admit(request: AuditAdmission): Promise<AdmissionResult>;
  settle(
    receipt: Receipt,
    usage: AuditReconciliation,
  ): Promise<"applied" | "duplicate" | "conflict">;
  markUncertain(
    receipt: Receipt,
    reason: "timeout" | "transport" | "missing_usage",
  ): Promise<void>;
}

interface BudgetAmounts {
  calls: number;
  tokens: number;
  estimatedMicroUsd: string;
}

type OpeningWindow = {
  id: string;
  startsAtUtc: string;
  endsAtUtc: string;
} & (
  | {
      period: "utc-day" | "utc-month";
      scope: "all" | Environment;
      limits: BudgetAmounts;
      held: BudgetAmounts;
      settled: BudgetAmounts;
    }
  | {
      period: "pilot";
      scope: "all";
      limitMicroUsd: string;
      heldMicroUsd: string;
      settledMicroUsd: string;
    }
);

/** Operator-only. Initialization must never overwrite a live balance or recreate a lost generation. */
export interface AuditBudgetAdministration {
  initialize(
    pool: string,
    generation: string,
    policy: string,
    openings: readonly OpeningWindow[],
  ): Promise<void>;
  prune(cutoffUtc: string, batchLimit: number): Promise<number>;
}
