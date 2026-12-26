export const ROUTING_COLUMNS = `
  id, item_id, target_kind, destination, capability, note, arguments, content,
  state, at, pointer, url, output_blob, output_mime, output_note, template_id,
  fired_by_tag, pointers, withdrawn_at, batch, place_destination, place_words
`;

/** A record still standing: one a person withdrew counts for nothing an item's routing decides. */
export const STANDS = `withdrawn_at IS NULL`;

/**
 * Whether routing record `r` is a use of what it names: delivered, or still
 * being tried. A delivery given up on takes its record with it.
 */
export const COUNTS_AS_USE = `r.${STANDS}`;
