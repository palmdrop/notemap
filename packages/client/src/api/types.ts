import type { components, paths } from "./generated";

type Verb = "get" | "post" | "put" | "delete" | "patch";
type OperationOf<T> = T extends object
  ? NonNullable<T[Extract<keyof T, Verb>]>
  : never;
type ResponsesOf<T> = T extends { responses: infer R } ? R : never;
type BodyOf<T> = T extends object ? T[keyof T] : never;
type JsonOf<T> = T extends { content: { "application/json": infer B } }
  ? B
  : never;
type CodeOf<T> = T extends { error: { code: infer C } } ? C : never;

/**
 * Every refusal `/v1` can answer with, walked out of the document rather than
 * listed by hand, so a code the daemon adds cannot go unnoticed here.
 */
export type RefusalCode = CodeOf<
  JsonOf<BodyOf<ResponsesOf<OperationOf<paths[keyof paths]>>>>
>;

export type Item = components["schemas"]["Item"];
export type ItemSlice = components["schemas"]["ItemSlice"];
/** How much the pool holds, counted rather than paged. */
export type Counts = components["schemas"]["Counts"];
export type Payload = Item["payload"];
export type Tag = NonNullable<Item["tags"]>[number];

export type Action = components["schemas"]["Action"];
export type ActionKind = Action["kind"];
/** Who did it. `notemap` is work core drives on nobody's behalf. */
export type Agent = Action["by"];

export type Asset = components["schemas"]["Asset"];
type WireCaptureEnvelope = components["schemas"]["CaptureEnvelope"];

/**
 * The pool will mint an id for an envelope without one; a client never lets it,
 * because an outbox operation has to name the item it is about before the pool
 * has answered.
 */
export type CaptureEnvelope = WireCaptureEnvelope & {
  readonly id: NonNullable<WireCaptureEnvelope["id"]>;
};
export type CaptureOutcome = components["schemas"]["CaptureOutcome"];

export type EditEnvelope = components["schemas"]["EditEnvelope"];

export type PoolSetting = components["schemas"]["PoolSetting"];
export type PoolSettingValue = PoolSetting["value"];
export type ChosenKeys = components["schemas"]["ChosenKeys"];
export type PoolSettings = components["schemas"]["PoolSettings"];
export type UpdatePoolSettingsRequest =
  components["schemas"]["UpdatePoolSettingsRequest"];

export type Unfurl = components["schemas"]["Unfurl"];

export type Destination = components["schemas"]["Destination"];
export type DestinationKind = components["schemas"]["DestinationKind"];
export type DestinationDescription =
  components["schemas"]["DestinationDescription"];
export type CreateDestinationRequest =
  components["schemas"]["CreateDestinationRequest"];
export type UpdateDestinationRequest =
  components["schemas"]["UpdateDestinationRequest"];
export type Capability = components["schemas"]["Capability"];
export type DestinationCandidates =
  components["schemas"]["DestinationCandidates"];
export type DestinationProbe = components["schemas"]["DestinationProbe"];
export type CandidateEntry = components["schemas"]["CandidateEntry"];
export type CandidatesRequest =
  paths["/v1/destinations/{id}/candidates"]["get"]["parameters"]["query"];
export type DestinationNamed = components["schemas"]["DestinationNamed"];
export type NamingRequest =
  paths["/v1/destinations/{id}/named"]["get"]["parameters"]["query"];
export type DestinationRemembered =
  components["schemas"]["DestinationRemembered"];
export type RememberedPlace = components["schemas"]["RememberedPlace"];
export type RememberedRequest =
  paths["/v1/destinations/{id}/remembered"]["get"]["parameters"]["query"];
export type Token = components["schemas"]["Token"];
export type MintedToken = components["schemas"]["MintedToken"];
export type MintTokenRequest = components["schemas"]["MintTokenRequest"];
export type Account = components["schemas"]["Account"];
export type AccountKind = components["schemas"]["AccountKind"];
export type PutAccountRequest = components["schemas"]["PutAccountRequest"];
export type RemovedAccount = components["schemas"]["RemovedAccount"];

export type RouteRequest = components["schemas"]["RouteRequest"];
/** Where a Manual mark went, and its note. Empty is a mark by hand. */
export type ManualMark = components["schemas"]["ManualMark"];
export type ManualPlace = components["schemas"]["ManualPlace"];
export type MarkWords = components["schemas"]["MarkWords"];
/** What a destination says it would write. Indicative, never binding. */
export type RoutingPreview = components["schemas"]["RoutingPreview"];
export type DeliveryOutput = components["schemas"]["DeliveryOutput"];
export type RoutingRecord = components["schemas"]["RoutingRecord"];
/** A decision just made: pending, and when its undo window closes and the delivery comes due. */
export type RoutedRecord = components["schemas"]["RoutedRecord"];
/** Whether what a record points at is still there. Never what is in it. */
export type Presence = components["schemas"]["Presence"];
export type RoutingTemplate = components["schemas"]["RoutingTemplate"];
/** Values for a template's asked arguments, by field. */
export type SuppliedArguments = components["schemas"]["SuppliedArguments"];
export type RoutingTemplateReport =
  components["schemas"]["RoutingTemplateReport"];
export type ResolvedRoutingTemplate =
  components["schemas"]["ResolvedRoutingTemplate"];
export type CreateRoutingTemplateRequest =
  components["schemas"]["CreateRoutingTemplateRequest"];
export type UpdateRoutingTemplateRequest =
  components["schemas"]["UpdateRoutingTemplateRequest"];
export type RoutingSummary = components["schemas"]["RoutingSummary"];
export type TagUse = components["schemas"]["TagUse"];
/** What a batch does to every item in it: a tag, an untag, an archive or an unarchive. */
export type BatchAction = components["schemas"]["BatchRequest"]["action"];
/** How one item in a batch came out. */
export type BatchOutcome = components["schemas"]["BatchOutcome"];
export type CancelManyAnswer = components["schemas"]["CancelManyAnswer"];
export type SourceUse = components["schemas"]["SourceUse"];

/** What notemap has taken on the machine the pool is on. */
export type Storage = components["schemas"]["Storage"];
/** The last walk of the blob store and the mirror, and when it was taken. */
export type Measurement = NonNullable<Storage["measured"]>;
/** What a reclaim took. */
export type Reclaimed = components["schemas"]["Reclaimed"];

/** Which pool this is: opaque, and stable for as long as the pool exists. */
export type PoolIdentity = components["schemas"]["Health"]["pool"];

export type ActionId = Action["id"];
export type ItemId = Item["id"];
export type AssetId = Asset["id"];
export type DestinationId = Destination["id"];
export type RoutingTemplateId = RoutingTemplate["id"];
