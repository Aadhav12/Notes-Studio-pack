// The test page: every control, on one sheet.
import { useState } from "react";
import { AssetTile, Button, Checkbox, Dialog, Divider, Icon, iconNames, Menu, Panel, Select, Slider, Table, Tabs, TextField, Toggle, Tooltip } from "@notes/ui";

const columns = ["Cut", "Size", "Used for"];
const rows = [["Caps 100", "2.9 x", "Titles"], ["Hand 400", "1 x", "Body"], ["Hand 700", "0.67 x", "Subscripts"]];

export function Gallery() {
  const [tab, setTab] = useState<"text" | "shapes" | "audio">("text");
  const [check, setCheck] = useState(true);
  const [other, setOther] = useState(false);
  const [on, setOn] = useState(true);
  const [value, setValue] = useState(40);
  const [name, setName] = useState("Mirror molecules");
  const [ease, setEase] = useState<"linear" | "smooth">("smooth");
  const [dialog, setDialog] = useState(false);
  const [last, setLast] = useState("Nothing chosen yet.");

  return (
    <main className="gallery">
      <h1 className="nk-caps">Every control</h1>
      <div className="gallery-grid">
        <Panel label="Buttons">
          <h2 className="nk-caps">Buttons</h2>
          <div className="row">
            <Button variant="primary" onClick={() => setLast("Main action")}>Export video</Button>
            <Button onClick={() => setLast("Secondary action")}>Cancel</Button>
            <Button variant="toggle" aria-pressed={other} onClick={() => setOther(!other)}>Toggle button</Button>
            <Button disabled>Not yet</Button>
          </div>
          <Divider />
          <div className="row">
            <Menu label="File" items={["Open", "Save", "Save as"].map((label) => ({ label, onSelect: () => setLast(`Menu: ${label}`) }))} />
            <Tooltip text="Draws the grid over the preview.">
              <Button aria-label="Grid"><Icon name="grid" /></Button>
            </Tooltip>
            <Button onClick={() => setDialog(true)}>Open a dialog</Button>
          </div>
          <p className="nk-small nk-quiet" role="status">{last}</p>
        </Panel>

        <Panel label="Choices">
          <h2 className="nk-caps">Choices</h2>
          <div className="stack">
            <Checkbox label="Show safe margins" checked={check} onChange={setCheck} />
            <Checkbox label="Show centre lines" checked={other} onChange={setOther} />
            <Checkbox label="Disabled" checked={false} onChange={() => {}} disabled />
            <Toggle label="Snap to grid" checked={on} onChange={setOn} />
          </div>
          <Divider />
          <Slider label="Preview quality" value={value} onChange={setValue} />
          <p className="nk-small">{value} per cent</p>
        </Panel>

        <Panel label="Fields and tabs">
          <h2 className="nk-caps">Fields</h2>
          <div className="stack">
            <TextField label="Scene name" value={name} onChange={setName} />
            <Select label="Easing" value={ease} onChange={setEase} options={[{ value: "linear", label: "Linear" }, { value: "smooth", label: "Smooth" }]} />
          </div>
          <Divider />
          <Tabs label="Kind" value={tab} onChange={setTab} tabs={[{ value: "text", label: "Text" }, { value: "shapes", label: "Shapes" }, { value: "audio", label: "Audio" }]} />
          <p role="tabpanel">The {tab} tab is showing.</p>
        </Panel>

        <Panel label="Table">
          <h2 className="nk-caps">Table</h2>
          <Table caption="Which cut to use at which size" columns={columns} rows={rows} />
        </Panel>

        <Panel label="Assets">
          <h2 className="nk-caps">Assets</h2>
          <div className="row">
            <AssetTile name="heart" onClick={() => setLast("Asset: heart")}>line art</AssetTile>
            <AssetTile name="pasteur" onClick={() => setLast("Asset: pasteur")}>photo</AssetTile>
          </div>
        </Panel>

        <Panel label="Icons and type">
          <h2 className="nk-caps">Icons</h2>
          <div className="row icons">
            {iconNames.map((n) => (
              <span key={n} className="icon-sample"><Icon name={n} /><span className="nk-small">{n}</span></span>
            ))}
          </div>
          <Divider />
          <p>Zoë, naïve café: ¿señor? Grüße 0123456789</p>
          <p className="nk-small nk-quiet">Small print never goes below 14 px.</p>
        </Panel>
      </div>

      <Dialog open={dialog} onClose={() => setDialog(false)} title="Save the scene?" actions={<><Button onClick={() => setDialog(false)}>Cancel</Button><Button variant="primary" onClick={() => setDialog(false)}>Save</Button></>}>
        <p>Your changes to “{name}” are not saved yet.</p>
      </Dialog>
    </main>
  );
}
