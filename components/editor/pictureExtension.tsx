"use client";

import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { figurePictureUrl } from "@/lib/api";

/**
 * A picture inside the question text, between words or on its own line.
 * Stored as <img data-picture="{sha1}.jpg" width="…">: the file is one of
 * ours (FigurePictures, the same store as figure pictures), named by its
 * hash. The src is rebuilt from that name wherever it is shown, so the
 * stored HTML never carries an address of its own — and nothing but our
 * pictures can be shown from question text.
 */

export const PICTURE_NAME = /^[a-f0-9]{40}\.(jpg|png)$/;

/** Display widths a teacher picks from; the picture keeps its proportions. */
export const PICTURE_WIDTHS = { s: 160, m: 280, l: 440 } as const;

function PictureView({ node, selected }: NodeViewProps) {
  const file = node.attrs.file as string;
  const width = (node.attrs.width as number | null) ?? PICTURE_WIDTHS.m;
  if (!PICTURE_NAME.test(file)) return <NodeViewWrapper as="span" />;

  return (
    <NodeViewWrapper as="span" className="picture-node-wrap" data-drag-handle>
      {/* eslint-disable-next-line @next/next/no-img-element -- our own API serves it */}
      <img
        src={figurePictureUrl(file)}
        alt={(node.attrs.alt as string) || ""}
        width={width}
        contentEditable={false}
        draggable={false}
        className={`picture-node${selected ? " picture-node--selected" : ""}`}
      />
    </NodeViewWrapper>
  );
}

export const PictureInline = Node.create({
  name: "pictureInline",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      file: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-picture") || "",
        renderHTML: (attrs) => ({ "data-picture": attrs.file }),
      },
      width: {
        default: PICTURE_WIDTHS.m,
        parseHTML: (el) => Number(el.getAttribute("width")) || PICTURE_WIDTHS.m,
        renderHTML: (attrs) => ({ width: attrs.width }),
      },
      alt: {
        default: "",
        parseHTML: (el) => el.getAttribute("alt") || "",
        renderHTML: (attrs) => (attrs.alt ? { alt: attrs.alt } : {}),
      },
    };
  },

  // Only our pictures: an <img> pasted from elsewhere (an outside address) is not taken in.
  parseHTML() {
    return [{ tag: "img[data-picture]", getAttrs: (el) => (PICTURE_NAME.test((el as HTMLElement).getAttribute("data-picture") || "") ? null : false) }];
  },

  renderHTML({ HTMLAttributes }) {
    const file = HTMLAttributes["data-picture"] as string;
    return ["img", mergeAttributes(HTMLAttributes, PICTURE_NAME.test(file) ? { src: figurePictureUrl(file) } : {})];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PictureView);
  },
});
