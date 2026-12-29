import Image from "@tiptap/extension-image";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";

export const BlogImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      imageName: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-image-name"),
        renderHTML: (attributes) => attributes.imageName ? { "data-image-name": attributes.imageName } : {},
      },
      imageAlign: {
        default: "center",
        parseHTML: (element) => element.getAttribute("data-image-align") || "center",
        renderHTML: (attributes) => attributes.imageAlign && attributes.imageAlign !== "center"
          ? { "data-image-align": attributes.imageAlign }
          : {},
      },
    };
  },
}).configure({ inline: true, allowBase64: true, resize: { enabled: true, minWidth: 120 } });

export const BlogTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tableAlign: {
        default: "left",
        parseHTML: (element) => element.getAttribute("data-table-align") || "left",
        renderHTML: (attributes) => attributes.tableAlign && attributes.tableAlign !== "left"
          ? { "data-table-align": attributes.tableAlign }
          : {},
      },
    };
  },
}).configure({ resizable: false, renderWrapper: false });

export const blogTableExtensions = [BlogTable, TableRow, TableHeader, TableCell];
