import {
  accountKindsRoute,
  accountsRoute,
  putAccountRoute,
  removeAccountRoute,
} from "./accounts";
import { actionsRoute } from "./actions";
import { archiveRoute, unarchiveRoute } from "./archive";
import {
  assetContentRoute,
  assetLimitsRoute,
  assetRoute,
  assetUploadRoute,
} from "./assets";
import { batchRoute, cancelManyRoute } from "./batch";
import { captureRoute } from "./captures";
import { countsRoute } from "./counts";
import {
  createDestinationRoute,
  deleteDestinationRoute,
  destinationCandidatesRoute,
  destinationDescriptionRoute,
  destinationKindsRoute,
  destinationNamedRoute,
  destinationProbeRoute,
  destinationRememberedRoute,
  destinationsRoute,
  retireDestinationRoute,
  unretireDestinationRoute,
  updateDestinationRoute,
} from "./destinations";
import { editRoute } from "./edit";
import { feedRoute } from "./feed";
import { healthRoute } from "./health";
import { itemRoute, itemsRoute } from "./items";
import { archivedRoute, queueRoute } from "./queue";
import {
  cancelDeliveryRoute,
  deliveryPresenceRoute,
  markProcessedRoute,
  amendMarkRoute,
  markWordsRoute,
  previewRouteRoute,
  reinstateDeliveryRoute,
  routeItemRoute,
  routingOutputRoute,
  routingRecordsRoute,
  withdrawDeliveryRoute,
} from "./routing";
import {
  endAllSessionsRoute,
  loginRoute,
  logoutRoute,
  sessionRoute,
} from "./session";
import { poolSettingsRoute, updatePoolSettingsRoute } from "./settings";
import { sourcesInUseRoute } from "./sources";
import { measureStorageRoute, reclaimRoute, storageRoute } from "./storage";
import { tagRoute, tagsInUseRoute, untagRoute } from "./tags";
import {
  createTemplateRoute,
  deleteTemplateRoute,
  resolveTemplateRoute,
  templateReportRoute,
  templatesRoute,
  updateTemplateRoute,
} from "./templates";
import { mintTokenRoute, revokeTokenRoute, tokensRoute } from "./tokens";
import { unfurlRoute } from "./unfurl";

export * from "./accounts";
export * from "./actions";
export * from "./archive";
export * from "./assets";
export * from "./batch";
export * from "./captures";
export * from "./counts";
export * from "./destinations";
export * from "./edit";
export * from "./feed";
export * from "./health";
export * from "./items";
export * from "./queue";
export * from "./routing";
export * from "./session";
export * from "./settings";
export * from "./sources";
export * from "./storage";
export * from "./tags";
export * from "./templates";
export * from "./tokens";
export * from "./unfurl";

export const ROUTES = [
  healthRoute,
  loginRoute,
  sessionRoute,
  logoutRoute,
  endAllSessionsRoute,
  tokensRoute,
  mintTokenRoute,
  revokeTokenRoute,
  accountKindsRoute,
  accountsRoute,
  putAccountRoute,
  removeAccountRoute,
  captureRoute,
  feedRoute,
  queueRoute,
  archivedRoute,
  countsRoute,
  storageRoute,
  measureStorageRoute,
  reclaimRoute,
  itemsRoute,
  itemRoute,
  archiveRoute,
  unarchiveRoute,
  tagRoute,
  untagRoute,
  tagsInUseRoute,
  sourcesInUseRoute,
  editRoute,
  markProcessedRoute,
  amendMarkRoute,
  markWordsRoute,
  routingRecordsRoute,
  destinationsRoute,
  createDestinationRoute,
  destinationKindsRoute,
  destinationDescriptionRoute,
  destinationCandidatesRoute,
  destinationNamedRoute,
  destinationProbeRoute,
  destinationRememberedRoute,
  updateDestinationRoute,
  retireDestinationRoute,
  unretireDestinationRoute,
  deleteDestinationRoute,
  templatesRoute,
  createTemplateRoute,
  templateReportRoute,
  updateTemplateRoute,
  deleteTemplateRoute,
  resolveTemplateRoute,
  routeItemRoute,
  previewRouteRoute,
  cancelDeliveryRoute,
  cancelManyRoute,
  batchRoute,
  withdrawDeliveryRoute,
  reinstateDeliveryRoute,
  deliveryPresenceRoute,
  routingOutputRoute,
  actionsRoute,
  assetUploadRoute,
  assetLimitsRoute,
  assetRoute,
  assetContentRoute,
  poolSettingsRoute,
  updatePoolSettingsRoute,
  unfurlRoute,
] as const;

/** OpenAPI writes a path parameter `{id}`; Hono matches it as `:id`. */
export function honoPath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, ":$1");
}
