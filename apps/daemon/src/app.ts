import { Hono } from "hono";

import type { Pool } from "@notemap/core";

import { docsFileHandler } from "./docs/assets";
import { docsPage } from "./docs/page";
import { requireJsonBody } from "./middleware/content-type";
import { methodsFor, notFound } from "./middleware/not-found";
import { openApiDocument } from "./openapi";
import { ROUTES } from "./routes/routes";
import { ResponseMismatch } from "./routes/shared/checking";
import { openPaths, serving } from "./routes/shared/serve";
import {
  accountKindsRoute,
  accountsRoute,
  putAccountRoute,
  removeAccountRoute,
} from "./routes/accounts/routes";
import {
  accountKindsHandler,
  accountsHandler,
  putAccountHandler,
  removeAccountHandler,
} from "./routes/accounts/handlers";
import { actionsRoute } from "./routes/actions/routes";
import { actionsHandler } from "./routes/actions/handlers";
import { archiveRoute, unarchiveRoute } from "./routes/archive/routes";
import { archiveHandler, unarchiveHandler } from "./routes/archive/handlers";
import {
  assetContentRoute,
  assetLimitsRoute,
  assetRoute,
  assetUploadRoute,
} from "./routes/assets/routes";
import {
  assetContentHandler,
  assetHandler,
  assetLimitsHandler,
  assetUploadHandler,
  type UploadLimits,
} from "./routes/assets/handlers";
import { cancelManyRoute, batchRoute } from "./routes/batch/routes";
import { batchHandler, cancelManyHandler } from "./routes/batch/handlers";
import { captureRoute } from "./routes/captures/routes";
import { captureHandler } from "./routes/captures/handlers";
import { countsRoute } from "./routes/counts/routes";
import { countsHandler } from "./routes/counts/handlers";
import {
  createDestinationRoute,
  deleteDestinationRoute,
  destinationCandidatesRoute,
  destinationNamedRoute,
  destinationRememberedRoute,
  destinationDescriptionRoute,
  destinationKindsRoute,
  destinationProbeRoute,
  destinationsRoute,
  retireDestinationRoute,
  unretireDestinationRoute,
  updateDestinationRoute,
} from "./routes/destinations/routes";
import {
  createDestinationHandler,
  deleteDestinationHandler,
  destinationCandidatesHandler,
  destinationNamedHandler,
  destinationRememberedHandler,
  destinationDescriptionHandler,
  destinationKindsHandler,
  destinationProbeHandler,
  destinationsHandler,
  retireDestinationHandler,
  updateDestinationHandler,
} from "./routes/destinations/handlers";
import { editRoute } from "./routes/edit/routes";
import { editHandler } from "./routes/edit/handlers";
import { feedRoute } from "./routes/feed/routes";
import { feedHandler } from "./routes/feed/handlers";
import { healthRoute } from "./routes/health/routes";
import { healthHandler } from "./routes/health/handlers";
import { itemRoute, itemsRoute } from "./routes/items/routes";
import { itemHandler, itemsHandler } from "./routes/items/handlers";
import { archivedRoute, queueRoute } from "./routes/queue/routes";
import { itemViewHandler } from "./routes/queue/handlers";
import {
  cancelDeliveryRoute,
  deliveryPresenceRoute,
  reinstateDeliveryRoute,
  withdrawDeliveryRoute,
  amendMarkRoute,
  markWordsRoute,
  routingOutputRoute,
  markProcessedRoute,
  previewRouteRoute,
  routeItemRoute,
  routingRecordsRoute,
} from "./routes/routing/routes";
import {
  cancelDeliveryHandler,
  presenceHandler,
  reinstateHandler,
  withdrawHandler,
  markProcessedHandler,
  amendMarkHandler,
  markWordsHandler,
  previewHandler,
  routeHandler,
  routingOutputHandler,
  routingRecordsHandler,
} from "./routes/routing/handlers";
import {
  endAllSessionsRoute,
  loginRoute,
  logoutRoute,
  sessionRoute,
} from "./routes/session/routes";
import {
  endAllSessionsHandler,
  loginHandler,
  logoutHandler,
  sessionHandler,
} from "./routes/session/handlers";
import {
  poolSettingsRoute,
  updatePoolSettingsRoute,
} from "./routes/settings/routes";
import {
  poolSettingsHandler,
  updatePoolSettingsHandler,
} from "./routes/settings/handlers";
import { sourcesInUseRoute } from "./routes/sources/routes";
import { sourcesInUseHandler } from "./routes/sources/handlers";
import {
  storageRoute,
  measureStorageRoute,
  reclaimRoute,
} from "./routes/storage/routes";
import {
  measureStorageHandler,
  reclaimHandler,
  storageHandler,
} from "./routes/storage/handlers";
import { tagRoute, tagsInUseRoute, untagRoute } from "./routes/tags/routes";
import {
  tagHandler,
  tagsInUseHandler,
  untagHandler,
} from "./routes/tags/handlers";
import {
  createTemplateRoute,
  deleteTemplateRoute,
  resolveTemplateRoute,
  templateReportRoute,
  templatesRoute,
  updateTemplateRoute,
} from "./routes/templates/routes";
import {
  createTemplateHandler,
  deleteTemplateHandler,
  resolveTemplateHandler,
  templateReportHandler,
  templatesHandler,
  updateTemplateHandler,
} from "./routes/templates/handlers";
import {
  mintTokenRoute,
  revokeTokenRoute,
  tokensRoute,
} from "./routes/tokens/routes";
import {
  mintTokenHandler,
  revokeTokenHandler,
  tokensHandler,
} from "./routes/tokens/handlers";
import { unfurlRoute } from "./routes/unfurl/routes";
import { unfurlHandler } from "./routes/unfurl/handlers";
import type { Unfurler } from "./unfurl";
import { serveUi } from "./ui/serve";
import { json, refuse } from "./utils/responses";
import type { CookieOptions } from "./auth/sessions/config";
import type { Auth } from "./auth/types";
import type { AppEnv } from "./types";
import { authenticate } from "./middleware/authenticate";
import { except } from "hono/combine";
import { noticeOrigin } from "./middleware/origin";
import { logRequests } from "./middleware/request-log";
import type { Throttle } from "./auth/throttle";
import type { Accounts } from "./accounts";
import type { Logger } from "@notemap/log";
import type { Storage } from "./storage";

export type AppOptions = {
  readonly limits: UploadLimits;
  readonly auth: Auth;
  readonly accounts: Accounts;
  readonly cookies: CookieOptions;
  /** What `daemon.origin` said, for the notice when a request disagrees with it. */
  readonly origin?: string;
  readonly throttle: Throttle;
  readonly log: Logger;
  readonly unfurler: Unfurler;
  /** What the pool and its neighbours take on disk, and the reclaim a person can fire. */
  readonly storage: Storage;
  /** Throws on a response its route does not declare, which fails the test that drew it. */
  readonly checkResponses: boolean;
};

export function createApp(pool: Pool, options: AppOptions): Hono<AppEnv> {
  const { auth, accounts, limits, log } = options;
  const app = new Hono<AppEnv>();

  app.use("*", logRequests(log));

  /**
   * `/v1/openapi.json` describes the routes and never the pool, and it is what
   * the playground reads; closing it would break a signed-out operator's only
   * way to look at the API without protecting anything the source does not
   * already say.
   */
  const open = [...openPaths(ROUTES), "/v1/openapi.json"];

  app.use("/v1/*", requireJsonBody);
  app.use("/v1/*", except(open, authenticate(auth, options.cookies)));

  const { serve, check } = serving(
    app,
    ROUTES,
    auth,
    options.cookies,
    options.checkResponses,
  );

  serve(healthRoute, healthHandler(pool, auth));

  serve(
    loginRoute,
    noticeOrigin(options.origin, log),
    loginHandler(auth, options.cookies, options.throttle),
  );
  serve(sessionRoute, sessionHandler(auth));
  serve(logoutRoute, logoutHandler(auth, options.cookies));
  serve(endAllSessionsRoute, endAllSessionsHandler(auth, options.cookies));

  serve(tokensRoute, tokensHandler(auth));
  serve(mintTokenRoute, mintTokenHandler(auth));
  serve(revokeTokenRoute, revokeTokenHandler(auth));

  serve(accountKindsRoute, accountKindsHandler(accounts));
  serve(accountsRoute, accountsHandler(accounts));
  serve(putAccountRoute, putAccountHandler(accounts));
  serve(removeAccountRoute, removeAccountHandler(accounts, pool));

  serve(captureRoute, captureHandler(pool));
  serve(feedRoute, feedHandler(pool));
  serve(queueRoute, itemViewHandler(pool, "queue"));
  serve(archivedRoute, itemViewHandler(pool, "archived"));
  serve(countsRoute, countsHandler(pool));
  serve(storageRoute, storageHandler(options.storage));
  serve(measureStorageRoute, measureStorageHandler(options.storage));
  serve(reclaimRoute, reclaimHandler(options.storage));
  serve(itemsRoute, itemsHandler(pool));
  serve(itemRoute, itemHandler(pool));
  serve(archiveRoute, archiveHandler(pool));
  serve(unarchiveRoute, unarchiveHandler(pool));
  serve(tagRoute, tagHandler(pool));
  serve(untagRoute, untagHandler(pool));
  serve(tagsInUseRoute, tagsInUseHandler(pool));
  serve(sourcesInUseRoute, sourcesInUseHandler(pool));
  serve(editRoute, editHandler(pool));
  serve(markProcessedRoute, markProcessedHandler(pool));
  serve(amendMarkRoute, amendMarkHandler(pool));
  serve(markWordsRoute, markWordsHandler(pool));
  serve(routingRecordsRoute, routingRecordsHandler(pool));
  serve(templatesRoute, templatesHandler(pool));
  serve(createTemplateRoute, createTemplateHandler(pool));
  serve(templateReportRoute, templateReportHandler(pool));
  serve(resolveTemplateRoute, resolveTemplateHandler(pool));
  serve(updateTemplateRoute, updateTemplateHandler(pool));
  serve(deleteTemplateRoute, deleteTemplateHandler(pool));
  serve(destinationsRoute, destinationsHandler(pool));
  serve(createDestinationRoute, createDestinationHandler(pool));
  serve(destinationKindsRoute, destinationKindsHandler(pool));
  serve(destinationDescriptionRoute, destinationDescriptionHandler(pool));
  serve(destinationCandidatesRoute, destinationCandidatesHandler(pool));
  serve(destinationNamedRoute, destinationNamedHandler(pool));
  serve(destinationProbeRoute, destinationProbeHandler(pool));

  serve(destinationRememberedRoute, destinationRememberedHandler(pool));
  serve(updateDestinationRoute, updateDestinationHandler(pool));
  serve(retireDestinationRoute, retireDestinationHandler(pool, false));
  serve(unretireDestinationRoute, retireDestinationHandler(pool, true));
  serve(deleteDestinationRoute, deleteDestinationHandler(pool));
  serve(routeItemRoute, routeHandler(pool));
  serve(previewRouteRoute, previewHandler(pool));
  serve(cancelManyRoute, cancelManyHandler(pool));
  serve(cancelDeliveryRoute, cancelDeliveryHandler(pool));
  serve(batchRoute, batchHandler(pool));
  serve(withdrawDeliveryRoute, withdrawHandler(pool));
  serve(reinstateDeliveryRoute, reinstateHandler(pool));
  serve(deliveryPresenceRoute, presenceHandler(pool));
  serve(routingOutputRoute, routingOutputHandler(pool));
  serve(actionsRoute, actionsHandler(pool));
  serve(poolSettingsRoute, poolSettingsHandler(pool));
  serve(updatePoolSettingsRoute, updatePoolSettingsHandler(pool));
  serve(unfurlRoute, unfurlHandler(pool, options.unfurler));

  serve(assetUploadRoute, assetUploadHandler(pool, limits));
  // Before `/v1/assets/{id}`, which would otherwise read `limits` as an id.
  serve(assetLimitsRoute, assetLimitsHandler(limits));
  serve(assetRoute, assetHandler(pool));
  serve(assetContentRoute, assetContentHandler(pool));

  check();

  app.get("/v1/openapi.json", () => json(openApiDocument(), 200));

  app.get("/docs", (context) =>
    context.html(docsPage(), 200, { "cache-control": "no-cache" }),
  );
  app.get("/docs/:file", docsFileHandler);

  app.on("OPTIONS", "*", (context) => {
    const path = new URL(context.req.url).pathname;
    const allow = methodsFor(app, path);

    return allow.length === 0
      ? refuse({ kind: "unknown-route", path })
      : new Response(null, {
          status: 204,
          headers: { allow: allow.join(", ") },
        });
  });

  app.notFound(serveUi(notFound(app)));

  // An unexpected throw is a bug. Answering it in the refusal grammar would
  // teach clients to trust a fiction.
  app.onError((error, context) => {
    if (error instanceof ResponseMismatch) throw error;
    log.error(
      { err: error, method: context.req.method, path: context.req.path },
      "a request threw",
    );
    return new Response(null, { status: 500 });
  });

  return app;
}
