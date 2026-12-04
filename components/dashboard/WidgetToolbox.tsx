"use client";
import { useRouter } from "next/navigation";
import { wallpaperChoices } from "../os/daypart";
import { useWallpaperChoice } from "../os/Wallpaper";
import { usePrivacy } from "../os/usePrivacy";
import { Icon } from "./Icon";
import { columnLabels, sizeLabels, sizes, widgetCatalog, widgetIds, type Placement, type WidgetId, type WorkspaceView } from "./widgets";

const viewLabels: Record<WorkspaceView, string> = { overview: "Overview", academic: "Academic", personal: "Personal" };

type ToolboxProps = {
  view: WorkspaceView;
  layout: Placement[];
  selected: WidgetId;
  onSelect: (id: WidgetId) => void;
  onUpdate: (id: WidgetId, patch: Partial<Placement>) => void;
  onMove: (id: WidgetId, column: number, beforeId: WidgetId | null) => void;
  onReset: () => void;
  onDone: () => void;
  savedTick: number;
};

/** “Customize”: a list of widgets to switch on and off, and the settings of the one picked. Every change saves on this device. */
export function WidgetToolbox({ view, layout, selected, onSelect, onUpdate, onMove, onReset, onDone, savedTick }: ToolboxProps) {
  const router = useRouter();
  const [wallpaper, setWallpaper] = useWallpaperChoice();
  const { privateIds, setPrivate } = usePrivacy();
  const current = layout.find((item) => item.id === selected)!;
  const meta = widgetCatalog[selected];
  const stack = layout.filter((item) => item.visible && item.column === current.column).map((item) => item.id);
  const row = stack.indexOf(selected);
  const shown = layout.filter((item) => item.visible).length;

  function toggle(id: WidgetId, on: boolean) {
    onUpdate(id, { visible: on });
    onSelect(id);
  }

  return <section className="widget-toolbox" aria-labelledby="toolbox-title">
    <header className="toolbox-heading">
      <h2 id="toolbox-title">Customize</h2>
      <select aria-label="Workspace" value={view} onChange={(event) => router.push(event.target.value === "overview" ? "/?mode=customize" : `/?view=${event.target.value}&mode=customize`)}>
        {Object.entries(viewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <span className="toolbox-saved" key={savedTick} role="status"><Icon name="check" />{savedTick ? "Saved" : "Saves automatically"}</span>
      <button type="button" className="button dark" onClick={onDone}>Done</button>
    </header>
    <div className="toolbox-body">
      <div className="toolbox-list">
        <p className="toolbox-label">Widgets <span>{shown} of {widgetIds.length} on {viewLabels[view]}</span></p>
        {/* Catalog order, so a row stays put when it's switched on or off. */}
        <ul>{widgetIds.map((id) => { const visible = layout.find((item) => item.id === id)!.visible; return <li key={id} className={selected === id ? "is-selected" : ""}>
          <button type="button" className="widget-row" aria-pressed={selected === id} onClick={() => onSelect(id)}>
            <strong>{widgetCatalog[id].label}{privateIds.includes(id) && <Icon name="lock" />}</strong>
            <small>{widgetCatalog[id].description}</small>
          </button>
          <input type="checkbox" role="switch" className="toggle" aria-label={`Show ${widgetCatalog[id].label}`} checked={visible} onChange={(event) => toggle(id, event.target.checked)} />
        </li>; })}</ul>
        <div className="toolbox-footer">
          <div className="wallpaper-picker" role="group" aria-label="Wallpaper">
            <span className="toolbox-label">Wallpaper</span>
            {wallpaperChoices.map((choice) => <button type="button" key={choice.id} aria-pressed={wallpaper === choice.id} aria-label={choice.label} title={choice.label} onClick={() => setWallpaper(choice.id)}><i className={`swatch swatch-${choice.id}`} /></button>)}
          </div>
          <button type="button" className="text-button" onClick={onReset}>Reset layout</button>
        </div>
      </div>
      <aside className="toolbox-inspector" aria-label={`${meta.label} settings`}>
        <h3>{meta.label}</h3>
        {current.visible ? <>
          <p className="toolbox-label">Size</p>
          <div className="segmented" role="group" aria-label="Size">{sizes.map((size) => <button type="button" key={size} aria-pressed={current.size === size} onClick={() => onUpdate(selected, { size })}>{sizeLabels[size]}</button>)}</div>
          <p className="toolbox-label">Column</p>
          <div className="segmented" role="group" aria-label="Column">{columnLabels.map((label, column) => <button type="button" key={label} aria-pressed={current.column === column} onClick={() => onMove(selected, column, null)}>{label}</button>)}</div>
          <div className="inspector-order">
            <button type="button" className="button" disabled={row <= 0} onClick={() => onMove(selected, current.column, stack[row - 1])}>↑ Move up</button>
            <button type="button" className="button" disabled={row === stack.length - 1} onClick={() => onMove(selected, current.column, stack[row + 2] ?? null)}>↓ Move down</button>
          </div>
          <label className="private-switch"><span><strong>Private</strong><small>Blurred until you click it</small></span><input type="checkbox" role="switch" className="toggle" checked={privateIds.includes(selected)} onChange={(event) => setPrivate(selected, event.target.checked)} /></label>
          <p className="toolbox-label">Where it sits</p>
          <div className="minimap" aria-hidden="true">{[0, 1, 2].map((column) => <div key={column}>{layout.filter((item) => item.visible && item.column === column).map((item) => <button type="button" tabIndex={-1} key={item.id} className={`mini-block mini-${widgetCatalog[item.id].tone} mini-${item.size} ${item.id === selected ? "is-selected" : ""}`} onClick={() => onSelect(item.id)} />)}</div>)}</div>
          <p className="inspector-hint">You can also drag widgets on the desktop.</p>
        </> : <>
          <p className="inspector-hint">{meta.description}. It isn’t on {viewLabels[view]} yet.</p>
          <button type="button" className="button dark" onClick={() => toggle(selected, true)}>Add to {viewLabels[view]}</button>
        </>}
      </aside>
    </div>
  </section>;
}
