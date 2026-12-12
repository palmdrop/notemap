import { basename, dirname, relative, resolve, sep } from "node:path";

const inside = (folder, path) => {
  const from = relative(folder, path);
  return from !== "" && !from.startsWith("..") && !from.startsWith(sep);
};

export default {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: { folders: { type: "array", items: { type: "string" } } },
        required: ["folders"],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const { folders } = context.options[0];
    const here = dirname(context.filename);

    const check = (node) => {
      const source = node.source?.value;
      if (typeof source !== "string" || !source.startsWith(".")) return;
      const target = resolve(here, source);
      const folder = folders.find((folder) => inside(folder, target));
      if (folder === undefined || inside(folder, context.filename)) return;
      context.report({
        node: node.source,
        message: `"${source}" reaches into the ${basename(folder)}/ folder, which an alias covers; import it through the alias.`,
      });
    };

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
    };
  },
};
