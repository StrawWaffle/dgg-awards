import { splitLinks } from "@/lib/text-links";

/**
 * Text with its web addresses as links. They sit above a card's own button
 * (`z-10`), and clicking one does nothing else.
 */
export function Linked({ text }: { text: string }) {
  return splitLinks(text).map((p, i) =>
    p.href ? (
      <a key={i} className="relative z-10 underline" href={p.href} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={(e) => e.stopPropagation()}>
        {p.text}
      </a>
    ) : (
      p.text
    ),
  );
}
