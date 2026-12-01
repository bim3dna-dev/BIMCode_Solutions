/** Server ledger boundary. Money fields are decimal strings of integer micro-USD. */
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

export interface BudgetBinding {
  generation: string;
  pilotId: string;
  policyVersion: string;
  priceCardVersion: string;
}

type State =
  | "HELD"
  | "RESERVED"
  | "DISPATCHED"
  | "SETTLED"
  | "RELEASED"
  | "UNCERTAIN";
type NoGrant =
  | { status: "denied"; next?: "finalize_with_unknowns" }
  | { status: "duplicate" | "conflict" | "stale"; state?: State }
  | { status: "unavailable" | "indeterminate" };
type Result<S extends string> = NoGrant | { status: S };
type Receipt = Omit<BudgetBinding, "priceCardVersion"> & {
  id: string;
  environment: Environment;
  reservation: AuditReservation;
  utcDay: string;
  utcMonth: string;
};
type Admission = {
  id: string;
  fingerprint: string;
  reservation: AuditReservation;
} & (
  | { kind: "direct"; session?: never; series?: string }
  | { kind: "first" | "decision"; session: string }
);
type CountResult<S extends string> = NoGrant | { status: S; count: number };
type Lookup =
  | NoGrant
  | { status: "found"; state: "HELD" | "RESERVED" | "RELEASED" }
  | {
      status: "found";
      state: "DISPATCHED" | "UNCERTAIN" | "SETTLED";
      receipt: Receipt;
    };

export interface AuditBudgetLedger {
  preflight(): Promise<Result<"ready">>;
  admit(request: Admission): Promise<Result<"reserved">>;
  prepareFinal(
    session: string,
    fingerprint: string,
    reservation: AuditReservation,
  ): Promise<Result<"reserved">>;
  /** Only a freshly acknowledged granted result authorizes one provider send. */
  claim(
    id: string,
    fingerprint: string,
  ): Promise<
    NoGrant | { status: "granted"; state: "DISPATCHED"; receipt: Receipt }
  >;
  lookup(id: string): Promise<Lookup>;
  cancel(id: string): Promise<CountResult<"released">>;
  settle(
    receipt: Receipt,
    response: ProviderEnvelope,
  ): Promise<Result<"applied">>;
  settle(
    receipt: Receipt,
    response: ProviderEnvelope,
    includeAccounting: true,
  ): Promise<NoGrant | { status: "applied"; accounting: AuditReconciliation }>;
  markUncertain(receipt: Receipt): Promise<Result<"uncertain">>;
}
type ProviderEnvelope =
  | Partial<import("openai/resources/responses/responses").Response>
  | null
  | undefined;

interface Amount {
  calls: number;
  tokens: number;
  estimatedMicroUsd: string;
}
interface ScopeLimits {
  day: Amount;
  month: Amount;
  pilotMicroUsd: string;
  maxActiveFinals: number;
}
export interface BudgetPolicy {
  limits: Record<"all" | "production" | "preview", ScopeLimits> & {
    development?: ScopeLimits;
  };
  maxReceipts: number;
  retentionDays?: number;
}
export interface Opening {
  period: string;
  environment: Environment;
  amount: Amount;
}
type Scope = "all" | Environment;
type Totals = Record<Scope, [string, string, string]>;
interface Inspection {
  checkpoint: string;
  now: number;
  started?: number;
  ends?: number;
  paused: boolean;
  incident: boolean;
  fixed: Record<string, Totals>;
  floating: Totals;
  activeFinals: Record<Scope, number>;
  states: Partial<Record<State, number>>;
  count: number;
  day: string;
  month: string;
}
export interface AuditBudgetAdministration {
  initialize(
    policy: BudgetPolicy,
    verifiedOpenings: Opening[],
  ): Promise<Result<"initialized">>;
  activate(): Promise<Result<"activated">>;
  pause(): Promise<Result<"paused">>;
  resume(): Promise<Result<"resumed">>;
  inspect(): Promise<NoGrant | { status: "inspected"; data: Inspection }>;
  recover(
    checkpoint: string,
    evidenceDigest: string,
  ): Promise<Result<"recovered">>;
  reapExpired(limit: number): Promise<CountResult<"released">>;
  prune(limit: number): Promise<CountResult<"pruned">>;
}

export type RedisCommand = (args: string[]) => Promise<string>;
export const BUDGET_KEY: string;
export function budgetHmac(key: Buffer, ...parts: string[]): string;
export function createBudgetLedger(
  command: RedisCommand,
  binding: BudgetBinding,
  environment: Environment,
): AuditBudgetLedger;
export function createBudgetAdministration(
  command: RedisCommand,
  binding: BudgetBinding,
  authorize: (
    action: keyof AuditBudgetAdministration,
    binding: BudgetBinding,
  ) => boolean | Promise<boolean>,
  bootstrapDirectory?: string,
): AuditBudgetAdministration;
export function createBudgetRedisCommand(
  env: {
    AUDIT_STATE_REDIS_REST_URL: string;
    AUDIT_STATE_REDIS_REST_TOKEN: string;
  },
  fetcher?: typeof fetch,
): RedisCommand;
