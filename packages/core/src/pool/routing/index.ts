import { deliveryFor } from "./delivery";
import { locate } from "./locate";
import { openOutput } from "./output";
import { preview } from "./preview";
import { amendMark, markProcessed, markWords, recordsFor } from "./records";
import { cancelDelivery, route } from "./route";
import { reinstate, withdraw } from "./withdraw";
import type { LocateRefusal } from "./locate";
import type { OutputRefusal } from "./output";
import type { PreviewRefusal } from "./preview";
import type { AmendMarkRefusal, RoutingRefusal } from "./records";
import type { CancelRefusal, DeliveryRefusal } from "./route";
import type { ReinstateRefusal, WithdrawRefusal } from "./withdraw";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { ItemId, RoutingRecordId } from "#types/domain/ids";
import type { Item } from "#types/domain/item";
import type {
  AttemptableDelivery,
  DeliveryRequest,
  ManualMark,
  OpenedOutput,
  Presence,
  PreviewReport,
  RememberedAnswer,
  RoutedRecord,
  RoutingRecord,
} from "#types/domain/routing";
import type { PickKey, Result } from "#types/result";

export type { LocateRefusal } from "./locate";
export type { OutputRefusal } from "./output";
export type { PreparationRefusal } from "./prepare";
export type { PreviewRefusal } from "./preview";
export { markInBatch } from "./records";
export type {
  AmendMarkRefusal,
  BatchMark,
  NamedDestinationRefusal,
  RoutingRefusal,
} from "./records";
export type { CancelRefusal, DeliveryRefusal, DescribeFailure } from "./route";
export type { ReinstateRefusal, WithdrawRefusal } from "./withdraw";

export interface RoutingApi {
  /** The record it answers is pending: its delivery comes due at `until`, and lands later. */
  route(
    item: ItemId,
    delivery: DeliveryRequest,
    /** Bounds asking the destination to describe itself. Core imposes no timeout of its own. */
    signal?: AbortSignal,
  ): Promise<Result<RoutedRecord, DeliveryRefusal>>;
  /**
   * Projected on demand rather than handed over as a snapshot, so what leaves
   * is the item as it now stands and the destination as it now is. Absent where
   * there is nothing left to carry out.
   */
  deliveryFor(
    record: RoutingRecordId,
    /** From 1, which the delivery carries to its adapter. */
    attempt: number,
  ): Promise<AttemptableDelivery | undefined>;
  /**
   * What this destination would write, committing nothing. Indicative rather
   * than binding: the delivery converts again when it runs.
   */
  preview(
    item: ItemId,
    delivery: DeliveryRequest,
    signal?: AbortSignal,
  ): Promise<Result<PreviewReport, PreviewRefusal>>;
  /** Returns the item to the queue, and answers it as it now stands. */
  cancelDelivery(record: RoutingRecordId): Promise<Result<Item, CancelRefusal>>;
  /**
   * The record stays and stops counting, so the item returns to the queue and
   * is no longer sealed by it. A trigger tag it was made by comes off with it.
   */
  withdraw(
    record: RoutingRecordId,
  ): Promise<Result<RoutingRecord, WithdrawRefusal>>;
  /**
   * Asks the destination whether what the record points at is still there.
   * Advisory: nothing in the pool reads the answer, and anything the
   * destination could not say is `unknown`.
   */
  locate(
    record: RoutingRecordId,
    signal?: AbortSignal,
  ): Promise<Result<Presence, LocateRefusal>>;
  /** Puts back the trigger tag, without firing it, where the item no longer holds it. */
  reinstate(
    record: RoutingRecordId,
  ): Promise<Result<RoutingRecord, ReinstateRefusal>>;
  /** Nothing in the mark is a mark by hand. */
  markProcessed(
    item: ItemId,
    mark?: ManualMark,
  ): Promise<Result<RoutingRecord, RoutingRefusal>>;
  /**
   * Says again where a Manual mark went, and its note: the mark is replaced
   * whole, and the log keeps what it said before.
   */
  amendMark(
    record: RoutingRecordId,
    mark: ManualMark,
  ): Promise<Result<RoutingRecord, AmendMarkRefusal>>;
  recordsFor(item: ItemId): Promise<readonly RoutingRecord[]>;
  /** The words earlier Manual marks said they went to, each once, as `remembered` answers places. */
  markWords(by?: PickKey): Promise<RememberedAnswer>;
  /** A record carrying no output is refused rather than answered empty. */
  openOutput(
    record: RoutingRecordId,
    signal?: AbortSignal,
  ): Promise<Result<OpenedOutput, OutputRefusal>>;
}

export function routingApi(config: PoolConfig, ports: PoolPorts): RoutingApi {
  return {
    route: (item, delivery, signal) =>
      route(config, ports, item, delivery, signal),
    deliveryFor: (record, attempt) => deliveryFor(ports, record, attempt),
    preview: (item, delivery, signal) =>
      preview(config, ports, item, delivery, signal),
    cancelDelivery: (record) => cancelDelivery(ports, record),
    withdraw: (record) => withdraw(ports, record),
    locate: (record, signal) => locate(ports, record, signal),
    reinstate: (record) => reinstate(ports, record),
    markProcessed: (item, mark) => markProcessed(ports, item, mark),
    amendMark: (record, mark) => amendMark(ports, record, mark),
    recordsFor: (item) => recordsFor(ports, item),
    markWords: (by) => markWords(ports, by),
    openOutput: (record, signal) => openOutput(ports, record, signal),
  };
}
