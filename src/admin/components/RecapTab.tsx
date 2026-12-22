import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { SortableList } from "@/admin/components/Sortable";
import { Button, ErrorText, Field, inputClass } from "@/admin/components/editor/fields";
import { NomineeRow, useReorder } from "@/admin/components/editor/NomineeEditor";
import { useRefreshEditor } from "@/admin/components/editor/NomineeForm";
import { type AdminCategory, addRecapLink, fetchAdminNom, saveCategory } from "@/lib/queries";
import { RECAP } from "@/lib/recap";

/**
 * The community recap (rinlux, 2026-12-21): paste a link and it's in, with
 * its title and, from YouTube, its picture. Shown one by one on the big
 * screen before Bonus memes, in this order.
 */
export function RecapTab() {
  const nominees = useQuery({
    queryKey: ["admin-nominees"],
    queryFn: fetchAdminNom,
    refetchInterval: (q) =>
      q.state.data?.some((c) => c.id === RECAP && c.options.some((o) => o.clipStatus === "pending" || o.clipStatus === "processing")) ? 2000 : false,
  });
  const reorder = useReorder();
  const [open, setOpen] = useState<string | null>(null);
  if (nominees.isPending) return <p className="text-sm">Loading…</p>;
  if (nominees.isError) return <ErrorText>Couldn't load the recap: {nominees.error.message}</ErrorText>;
  const recap = nominees.data.find((c) => c.id === RECAP);
  const entries = recap?.options ?? [];
  return (
    <div className="max-w-4xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-lg font-bold">Community recap</h1>
        <p className="text-sm text-neutral-600">
          Reddit posts, YouTube videos and tweets from this year. The big screen shows them one by one, in this order, after the awards and
          before Bonus memes. Nobody votes on them, and visitors see them once the results are out.
        </p>
      </header>
      <AddLink onAdded={setOpen} />
      {entries.length === 0 ? (
        <p className="text-sm text-neutral-600">Nothing here yet. Paste the first link above.</p>
      ) : (
        <SortableList ids={entries.map((n) => n.id)} onReorder={(ids) => reorder.mutate({ categoryId: RECAP, ids })}>
          <ul className="divide-y divide-neutral-200 rounded border border-neutral-200">
            {entries.map((n) => (
              <NomineeRow key={n.id} nominee={n} issues={[]} plain open={open === n.id} onToggle={() => setOpen(open === n.id ? null : n.id)} />
            ))}
          </ul>
        </SortableList>
      )}
      <ErrorText>{reorder.error?.message}</ErrorText>
      <p className="text-sm text-neutral-600">
        YouTube videos play from YouTube. A Reddit or X video needs a clip first: open the entry, set its start and end and build it. For a
        post, a screenshot as its picture works best.
      </p>
      {recap && <Heading key={`${recap.title}\n${recap.description}`} recap={recap} />}
    </div>
  );
}

function AddLink({ onAdded }: { onAdded: (id: string) => void }) {
  const refresh = useRefreshEditor();
  const [url, setUrl] = useState("");
  const add = useMutation({
    mutationFn: () => addRecapLink(url.trim()),
    onSuccess: async ({ id, known }) => {
      await refresh();
      setUrl("");
      // Its title is only a guess: open it to fix.
      if (!known) onAdded(id);
    },
  });
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate();
      }}
    >
      <Field label="Add a link">
        <input className={inputClass} type="url" required value={url} placeholder="https://www.reddit.com/r/Destiny/comments/…" onChange={(e) => setUrl(e.currentTarget.value)} />
      </Field>
      <Button type="submit" variant="primary" disabled={!url.trim() || add.isPending}>
        {add.isPending ? "Adding…" : "Add"}
      </Button>
      {add.data && !add.data.known && <p className="text-sm text-amber-800">That site didn't say what it is, so check the title.</p>}
      <ErrorText>{add.error?.message}</ErrorText>
    </form>
  );
}

/** What the big screen's title card says before the first entry. */
function Heading({ recap }: { recap: AdminCategory }) {
  const refresh = useRefreshEditor();
  const [title, setTitle] = useState(recap.title);
  const [description, setDescription] = useState(recap.description);
  const save = useMutation({
    mutationFn: () => saveCategory({ id: RECAP, title: title.trim(), description: description.trim() }),
    onSuccess: refresh,
  });
  return (
    <form
      className="space-y-3 border-t border-neutral-200 pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <h2 className="text-sm font-bold">Title card</h2>
      <Field label="Title">
        <input className={inputClass} required value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
      </Field>
      <Field label="Line under it">
        <input className={inputClass} value={description} onChange={(e) => setDescription(e.currentTarget.value)} />
      </Field>
      <Button type="submit" disabled={!title.trim() || save.isPending || (title === recap.title && description === recap.description)}>
        Save
      </Button>
      <ErrorText>{save.error?.message}</ErrorText>
    </form>
  );
}
