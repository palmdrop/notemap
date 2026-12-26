import { STANDS } from "../routing/sql";

export const TEMPLATE_COLUMNS = `
  id, name, destination_id, capability, arguments, folder, trigger_tag,
  established_at, created_at, modified_at, asked
`;

/**
 * What a template is, and what this template's **tag** filed beside it.
 * `fired_by_tag` is the filter rather than an afterthought: a template taken by
 * hand in the composer was applied, not fired, and a row saying "last fired"
 * about somebody's own decision says the wrong thing in the project's own words.
 *
 * The two counts are a correlated subquery rather than a join and a group: a
 * template with no records still has to answer, and a `LEFT JOIN … GROUP BY`
 * over ten templates reads every routing record to say so.
 */
export const TEMPLATE_READ = `
  ${TEMPLATE_COLUMNS},
  (SELECT COUNT(*) FROM routing_records r
     WHERE r.template_id = routing_templates.id AND r.fired_by_tag = 1
       AND r.${STANDS})
    AS fired_records,
  (SELECT MAX(at) FROM routing_records r
     WHERE r.template_id = routing_templates.id AND r.fired_by_tag = 1
       AND r.${STANDS})
    AS fired_last_at
`;
