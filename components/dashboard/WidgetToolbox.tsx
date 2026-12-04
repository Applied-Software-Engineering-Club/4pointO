"use client";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { AppTile } from "../os/apps";
import { wallpaperChoices } from "../os/daypart";
import { useWallpaperChoice } from "../os/Wallpaper";
import { usePrivacy } from "../os/usePrivacy";
import { Icon } from "./Icon";
import { columnLabels, sizeLabels, sizes, widgetCatalog, widgetIds, type Placement, type WidgetId, type WorkspaceView } from "./widgets";

const filters = [
  { id: "all", label: "All widgets" },
  { id: "academic", label: "Academic" },
  { id: "planning", label: "Planning" },
  { id: "personal", label: "Personal" },
  { id: "added", label: "Added to desktop" },
] as const;
type Filter = (typeof filters)[number]["id"];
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

/** “Widgets”: browse, add, size and place widgets. Every change saves on this device. */
export function WidgetToolbox({ view, layout, selected, onSelect, onUpdate, onMove, onReset, onDone, savedTick }: ToolboxProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [wallpaper, setWallpaper] = useWallpaperChoice();
  const { privateIds, setPrivate } = usePrivacy();
  const placement = (id: WidgetId) => layout.find((item) => item.id === id)!;
  const inFilter = (id: WidgetId, which: Filter) => which === "all" || (which === "added" ? placement(id).visible : widgetCatalog[id].category === which);
  const term = query.trim().toLowerCase();
  const shown = widgetIds.filter((id) => inFilter(id, filter) && widgetCatalog[id].label.toLowerCase().includes(term));
  const current = placement(selected);
  const meta = widgetCatalog[selected];
  const stack = layout.filter((item) => item.visible && item.column === current.column).map((item) => item.id);
  const row = stack.indexOf(selected);

  return <section className="widget-toolbox" aria-labelledby="toolbox-title">
    <div className="toolbox-top">
      <span className="toolbox-badge"><AppTile id="widgets" />Widgets</span>
      <span className="toolbox-saved" key={savedTick} role="status"><Icon name="check" />{savedTick ? "Layout saved" : "Saves automatically"}</span>
      <button type="button" className="icon-button" aria-label="Done editing" onClick={onDone}><Icon name="close" /></button>
    </div>
    <div className="toolbox-heading">
      <div><h2 id="toolbox-title">Customize</h2></div>
      <div className="toolbox-heading-actions">
        <label className="workspace-select"><span>Editing workspace</span>
          <select value={view} onChange={(event) => router.push(event.target.value === "overview" ? "/?mode=customize" : `/?view=${event.target.value}&mode=customize`)}>
            {Object.entries(viewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button type="button" className="button dark" onClick={onDone}>Done editing</button>
      </div>
    </div>
    <div className="toolbox-body">
      <aside className="toolbox-filters" aria-label="Widget categories">
        <label className="toolbox-search"><Icon name="search" /><span className="sr-only">Find a widget</span><input type="search" placeholder="Find a widget" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <p className="toolbox-eyebrow">Your toolbox</p>
        <ul>{filters.map((item) => <li key={item.id}><button type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}<span>{widgetIds.filter((id) => inFilter(id, item.id)).length}</span></button></li>)}</ul>
        <p className="toolbox-eyebrow">Wallpaper</p>
        <div className="wallpaper-picker" role="group" aria-label="Wallpaper">{wallpaperChoices.map((choice) => <button type="button" key={choice.id} aria-pressed={wallpaper === choice.id} onClick={() => setWallpaper(choice.id)}><i className={`swatch swatch-${choice.id}`} />{choice.label}</button>)}</div>
        <div className="toolbox-tip"><Icon name="widgets" /><strong>Your rules.</strong><p>Press and hold any widget to pick it up. Drag a corner to resize it.</p><button type="button" className="text-button" onClick={onReset}>Reset to starter layout</button></div>
      </aside>
      <div className="toolbox-catalog">
        <div className="toolbox-catalog-head"><h3>Built for your everyday</h3><span>Showing {shown.length} of {widgetIds.length}</span></div>
        <div className="toolbox-cards">
          {shown.map((id, index) => {
            const item = placement(id);
            const info = widgetCatalog[id];
            return <article key={id} className={`toolbox-card ${selected === id ? "is-selected" : ""}`} style={{ "--i": index } as CSSProperties}>
              <button type="button" className={`widget-preview preview-${info.tone}`} aria-label={`Select ${info.label}`} aria-pressed={selected === id} onClick={() => onSelect(id)}>
                <span className="preview-eyebrow">{info.preview.eyebrow}</span><strong>{info.preview.headline}</strong><span>{info.preview.detail}</span>
              </button>
              <div className="toolbox-card-meta"><h4>{info.label}</h4>{privateIds.includes(id) && <span className="chip chip-private"><Icon name="lock" />Private</span>}{selected === id && <span className="chip">Selected</span>}</div>
              <div className="toolbox-card-foot">
                <span className="size-scale" aria-label={`Size: ${sizeLabels[item.size]}`}>{sizes.map((size) => <b key={size} className={item.size === size ? "on" : ""}>{size[0].toUpperCase()}</b>)}</span>
                {item.visible
                  ? <span className="added"><Icon name="check" />Added<button type="button" className="text-button" onClick={() => onUpdate(id, { visible: false })}>Remove</button></span>
                  : <button type="button" className="text-button add-widget" onClick={() => { onUpdate(id, { visible: true }); onSelect(id); }}>+ Add widget</button>}
              </div>
            </article>;
          })}
          {!shown.length && <p className="toolbox-empty">Nothing matches “{query}”. Try “grades” or “notes”.</p>}
        </div>
      </div>
      <aside className="toolbox-inspector" aria-label={`${meta.label} settings`}>
        <div className="inspector-head"><h3>{meta.label}</h3><Icon name="sliders" /></div>
        <p className="metadata">{current.visible ? `Added to ${viewLabels[view]}` : `Not on ${viewLabels[view]} yet`} · Changes save instantly</p>
        <p className="inspector-label">Widget size</p>
        <div className="segmented" role="group" aria-label="Widget size">{sizes.map((size) => <button type="button" key={size} aria-pressed={current.size === size} onClick={() => onUpdate(selected, { size })}>{sizeLabels[size]}</button>)}</div>
        <p className="inspector-label">Column</p>
        <div className="segmented" role="group" aria-label="Column">{columnLabels.map((label, column) => <button type="button" key={label} aria-pressed={current.visible && current.column === column} onClick={() => onMove(selected, column, null)}>{label}</button>)}</div>
        <div className="inspector-order">
          <button type="button" className="button" disabled={!current.visible || row <= 0} onClick={() => onMove(selected, current.column, stack[row - 1])}>↑ Move up</button>
          <button type="button" className="button" disabled={!current.visible || row === stack.length - 1} onClick={() => onMove(selected, current.column, stack[row + 2] ?? null)}>↓ Move down</button>
        </div>
        <label className="private-switch"><span><strong>Private</strong><small>Blurred on the desktop until you click it. Hide or show all private widgets from the eye in the header.</small></span><input type="checkbox" role="switch" checked={privateIds.includes(selected)} onChange={(event) => setPrivate(selected, event.target.checked)} /></label>
        <div className="minimap-head"><p className="inspector-label">On your desktop</p><span>Drag on the desktop to rearrange</span></div>
        <div className="minimap" aria-hidden="true">{[0, 1, 2].map((column) => <div key={column}>{layout.filter((item) => item.visible && item.column === column).map((item) => <button type="button" tabIndex={-1} key={item.id} className={`mini-block mini-${widgetCatalog[item.id].tone} mini-${item.size} ${item.id === selected ? "is-selected" : ""}`} onClick={() => onSelect(item.id)}>{item.id === selected && <span>{widgetCatalog[item.id].label}</span>}</button>)}</div>)}</div>
        {current.visible
          ? <button type="button" className="text-button remove-widget" onClick={() => onUpdate(selected, { visible: false })}>Remove from {viewLabels[view]}</button>
          : <button type="button" className="button dark" onClick={() => onUpdate(selected, { visible: true })}>Add to {viewLabels[view]}</button>}
      </aside>
    </div>
  </section>;
}
