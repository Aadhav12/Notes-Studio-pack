import { Table } from "@notes/ui";
import { guide } from "./content.ts";

const anchor = (title: string) => `guide-${title.toLowerCase().replace(/\W+/g, "-")}`;

export function GuidePage() {
  return (
    <main className="guide-page">
      <nav aria-label="Contents">
        {guide.map((s) => <button key={s.title} type="button" onClick={() => document.getElementById(anchor(s.title))?.scrollIntoView()}>{s.title}</button>)}
      </nav>
      <div className="guide-body">
        {guide.map((s) => (
          <section key={s.title} id={anchor(s.title)}>
            <h2 className="nk-caps">{s.title}</h2>
            {s.text?.map((p) => <p key={p}>{p}</p>)}
            {s.list && <Table caption={s.title} columns={["Write", "What it does"]} rows={s.list} />}
            {s.code && <pre className="code-block">{s.code}</pre>}
            {s.files?.map(([name, code]) => (
              <figure key={name} className="guide-file">
                <figcaption className="nk-small">{name}</figcaption>
                <pre className="code-block">{code}</pre>
              </figure>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
