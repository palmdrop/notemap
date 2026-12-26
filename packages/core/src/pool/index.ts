export * from "./pool";

export type {
  ArchiveRefusal,
  BatchAction,
  BatchOutcome,
  CaptureRefusal,
  EditRefusal,
  ItemsApi,
  Tagged,
  Tagging,
  TaggingRefusal,
  TagRefusal,
  UntaggingRefusal,
} from "./items";

export type { AssetRefusal, AssetsApi, AssetStoreRefusal } from "./assets";

export type {
  ActionsApi,
  SourcesApi,
  TagFilterRefusal,
  TagsApi,
  ViewsApi,
  WordsFilterRefusal,
} from "./views";

// Core owns which code each failure is reported under, so a host driving
// delivery work reports through these rather than inventing its own.
export { asDeliveryWorkOutcome, DELIVERY_FAILURE } from "./routing/delivery";

export type {
  AmendMarkRefusal,
  CancelRefusal,
  DeliveryRefusal,
  DescribeFailure,
  LocateRefusal,
  NamedDestinationRefusal,
  OutputRefusal,
  PreparationRefusal,
  PreviewRefusal,
  ReinstateRefusal,
  RoutingApi,
  RoutingRefusal,
  WithdrawRefusal,
} from "./routing";

export { destinationRegistry } from "./destinations/registry";

export type {
  RoutingTemplateRefusal,
  SuppliedArgumentsRefusal,
  TemplateAsIsRefusal,
  TemplateCreationRefusal,
  TemplateDeletionRefusal,
  TemplateResolveRefusal,
  TemplateRouting,
  TemplateRoutingRefusal,
  TemplatesApi,
} from "./templates";

export type {
  DestinationCreationRefusal,
  DestinationDeletionRefusal,
  DestinationRefusal,
  DestinationsApi,
  RetireRefusal,
} from "./destinations";

// The words notemap itself puts in an adapter's schema and reads back out, so
// nothing has to know a kind's capabilities by name.
export {
  ANNOTATIONS,
  ASKABLE_FIELD,
  ASKABLE_GIVEN_FIELD,
  CARRIES,
  CARRIES_ASSETS,
  FOLDER_ARGUMENT,
  INHERITS_FIELD,
  OFFERED_ONLY_FIELD,
  OFFERED_WHEN_FIELD,
  PATH_FIELD,
  PLACEHOLDER_FIELD,
} from "./destinations/vocabulary";

// A kind adapter throws this from `describe()` to say a destination cannot
// be made sense of for a reason only it knows, rather than one merely
// unreachable — see `destinations/usability.ts`.
export { Unusable } from "./destinations/usability";

// And this from `candidates()`, for a field it does not answer for. The
// registry throws the same thing for an adapter that answers for none.
export { NotOffered } from "./destinations/candidates";

// And this from `probe()`. Every other throw from probing reads as unreachable.
export { Rejected } from "./destinations/probe";

// What a capture may be. A host puts this on the pool config it builds, since
// a second type is a code change everywhere one is read.
export { PAYLOAD_TYPES } from "./items/payload";

// The same arrangement for the pool settings this code knows.
export { POOL_SETTINGS } from "./settings";

export type { PoolSettingRefusal, PoolSettingsApi } from "./settings";
export type { CompletionRefusal, WorkApi } from "./work";
export type { MaintenanceApi } from "./maintenance";
export type { StorageApi } from "./storage";
export type { MirrorApi } from "./mirror";

// A host reads a filter off its own request and hands core what this made of it.
export { MAX_WORDS, tagFilter, wordsFilter } from "./views/filter";
