import {
  accountKindsRoute,
  accountsRoute,
  putAccountRoute,
  removeAccountRoute,
} from "../definitions/accounts";
import { actionsRoute } from "../definitions/actions";
import { archiveRoute, unarchiveRoute } from "../definitions/archive";
import {
  assetContentRoute,
  assetLimitsRoute,
  assetRoute,
  assetUploadRoute,
} from "../definitions/assets";
import { batchRoute, cancelManyRoute } from "../definitions/batch";
import { captureRoute } from "../definitions/captures";
import { countsRoute } from "../definitions/counts";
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
} from "../definitions/destinations";
import { editRoute } from "../definitions/edit";
import { feedRoute } from "../definitions/feed";
import { healthRoute } from "../definitions/health";
import { itemRoute, itemsRoute } from "../definitions/items";
import { archivedRoute, queueRoute } from "../definitions/queue";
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
} from "../definitions/routing";
import {
  endAllSessionsRoute,
  loginRoute,
  logoutRoute,
  sessionRoute,
} from "../definitions/session";
import {
  poolSettingsRoute,
  updatePoolSettingsRoute,
} from "../definitions/settings";
import { sourcesInUseRoute } from "../definitions/sources";
import {
  measureStorageRoute,
  reclaimRoute,
  storageRoute,
} from "../definitions/storage";
import { tagRoute, tagsInUseRoute, untagRoute } from "../definitions/tags";
import {
  createTemplateRoute,
  deleteTemplateRoute,
  resolveTemplateRoute,
  templateReportRoute,
  templatesRoute,
  updateTemplateRoute,
} from "../definitions/templates";
import {
  mintTokenRoute,
  revokeTokenRoute,
  tokensRoute,
} from "../definitions/tokens";
import { unfurlRoute } from "../definitions/unfurl";

export * from "../definitions/accounts";
export * from "../definitions/actions";
export * from "../definitions/archive";
export * from "../definitions/assets";
export * from "../definitions/batch";
export * from "../definitions/captures";
export * from "../definitions/counts";
export * from "../definitions/destinations";
export * from "../definitions/edit";
export * from "../definitions/feed";
export * from "../definitions/health";
export * from "../definitions/items";
export * from "../definitions/queue";
export * from "../definitions/routing";
export * from "../definitions/session";
export * from "../definitions/settings";
export * from "../definitions/sources";
export * from "../definitions/storage";
export * from "../definitions/tags";
export * from "../definitions/templates";
export * from "../definitions/tokens";
export * from "../definitions/unfurl";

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
