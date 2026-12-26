import { createRoute } from "@hono/zod-openapi";
import { JSON_MEDIA_TYPE } from "../../constants";
import { UNFURL_STATUS } from "../shared/statuses";
import { unfurlQuery, unfurlSchema } from "../../schemas/unfurl";
import { errorResponse } from "../shared/responses";
import { SIGNED_IN } from "../shared/security";

export const unfurlRoute = createRoute({
  method: "get",
  path: "/v1/unfurl",
  security: SIGNED_IN,
  summary: "Read what an external link points at",
  description:
    "The daemon reads the page's head and answers its title, description, image and site name — Open Graph first, then the common tags pages use instead (`twitter:`, `description`, `application-name`, `image_src`), then the document's `<title>`. Indicative: held in memory for an hour (a failure for minutes), never pool state. Only a public address is fetched — every hop of a redirect is checked, and the connection is made to the address that was checked. A target that could not be read is an ordinary answer with `reached: false`, not a refusal. Refused outright while the `unfurl` pool setting is off.",
  request: { query: unfurlQuery },
  responses: {
    200: {
      description:
        "What the page says about itself, or that nothing could be read.",
      content: { [JSON_MEDIA_TYPE]: { schema: unfurlSchema } },
    },
    409: errorResponse("The `unfurl` pool setting is off.", 409, UNFURL_STATUS),
    422: errorResponse(
      "The address is not `http` or `https`, carries credentials, or is not one the daemon will fetch.",
      422,
      UNFURL_STATUS,
    ),
  },
});
