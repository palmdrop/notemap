import { basename, dirname, isAbsolute, relative, resolve } from "node:path";

const inside = (folder, path) => {
  const from = relative(folder, path);
  return from !== "" && !from.startsWith("..") && !isAbsolute(from);
};

const bare = (file) => file.replace(/\.[cm]?[jt]sx?$/, "");

export default {
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: {
          folders: { type: "array", items: { type: "string" } },
          files: { type: "array", items: { type: "string" } },
        },
        required: ["folders"],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const { folders, files = [] } = context.options[0];
    const here = dirname(context.filename);

    const check = (node, source) => {
      if (typeof source !== "string" || !source.startsWith(".")) return;
      const target = resolve(here, source);
      const folder = folders.find((folder) => inside(folder, target));
      const file = files.find(
        (file) => target === file || target === bare(file),
      );
      if (folder !== undefined && !inside(folder, context.filename)) {
        context.report({
          node,
          message: `"${source}" reaches into the ${basename(folder)}/ folder, which an alias covers; import it through the alias.`,
        });
      } else if (file !== undefined && context.filename !== file) {
        context.report({
          node,
          message: `"${source}" reaches ${basename(file)}, which an alias covers; import it through the alias.`,
        });
      }
    };

    const fromSource = (node) => check(node.source ?? node, node.source?.value);

    return {
      ImportDeclaration: fromSource,
      ExportNamedDeclaration: fromSource,
      ExportAllDeclaration: fromSource,
      ImportExpression: (node) => check(node.source, node.source.value),
      TSImportType: (node) => {
        const literal = node.argument?.literal ?? node.argument;
        check(node, literal?.value);
      },
    };
  },
};
