// Dev team: every live terminal labelled dev-role=<role>, with its space and status.
// Click a row to go to it (a terminal without a pane gets a tab first); right-click for more.
// props: {compact: true} for a sidebar block; {block: "<id>"} names that block (default "dev-team")
// so its height can follow the rows; {menu: {address}} for a row's right-click popup.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { terminals, panes, spaces, run, theme, props, shared, setShared, openOverlay, closeOverlay, checking } from "herdr";

const LABEL = "dev-role";
// Known roles first, in this order; any other role after them, alphabetically.
const ORDER = ["lead", "reviewer", "worker", "scout"];
const FOLDED = "dev-team.folded";
const ROW = 26;
const STATUS = { working: "working", blocked: "needs you", done: "done", idle: "idle" };

function rank(role) {
  const i = ORDER.indexOf(role);
  return i === -1 ? ORDER.length : i;
}

function devTerminals() {
  return terminals()
    .filter((t) => typeof t.labels?.[LABEL] === "string" && t.labels[LABEL] !== "" && t.state === "live")
    .sort((a, b) => {
      const ra = a.labels[LABEL], rb = b.labels[LABEL];
      return rank(ra) - rank(rb) || ra.localeCompare(rb) || a.address.localeCompare(b.address);
    });
}

// The space a terminal belongs to: its herdr.space id's name, else the first part of its
// `where` label ("<space> / <tab>"), which background terminals have too.
function spaceOf(term) {
  const id = term.labels?.["herdr.space"];
  const named = id ? spaces().find((s) => s.id === id)?.name : null;
  if (named) return named;
  const where = term.labels?.where;
  return typeof where === "string" ? where.split(" / ")[0] : "";
}

function hasPane(address) {
  return panes().some((p) => p.terminal === address);
}

function statusColor(t, status) {
  return { working: t.working, blocked: t.blocked, done: t.done, idle: t.idle }[status] ?? t.unknown;
}

// Show a terminal: go to its pane, or give it a tab first when it has none.
function showTerminal(address) {
  if (hasPane(address)) run("pane.focus", { terminal: address });
  else run("terminal.keep", { terminal: address, place: "tab" });
}

function openMenu(address) {
  openOverlay({ mod: "dev-team", kind: "popup", width: 220, height: 120, props: { menu: { address } } });
}

function summary(list) {
  const blocked = list.filter((x) => x.status === "blocked").length;
  const working = list.filter((x) => x.status === "working").length;
  if (blocked) return `${blocked} ${STATUS.blocked}`;
  if (working) return `${working} ${STATUS.working}`;
  return String(list.length);
}

function button(id, label, t, onClick) {
  return div().id(id).px(8).py(2).rounded(4).border(1).border_color(t.border)
    .text_size(12).hover((s) => s.bg(t.hover))
    .on_click((_e, cx) => { onClick(); cx.notify(); })
    .child(label);
}

export default class DevTeam extends View {
  init(_props, cx) {
    if (checking() || !props()?.compact) return;
    // Keep the sidebar block as tall as its rows while it folds and terminals come and go.
    cx.spawn(async (cx) => {
      for (;;) {
        this.fit();
        await cx.sleep(3000);
      }
    });
  }

  fit() {
    const folded = Boolean(shared(FOLDED));
    const rows = 1 + (folded ? 0 : devTerminals().length);
    const px = rows * ROW + 8;
    if (px === this.px) return;
    this.px = px;
    run("layout.resize", { id: props()?.block ?? "dev-team", px });
  }

  compactRow(term, t) {
    const status = term.status ?? "unknown";
    const addr = term.address;
    return h_flex().id(`mini-${addr}`).h(ROW).flex_none().px(8).gap(8).items_center().rounded(7)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { showTerminal(addr); cx.notify(); })
      .on_mouse_down("right", () => openMenu(addr))
      .child(div().w(7).h(7).flex_none().rounded(4).bg(statusColor(t, status)))
      .child(div().flex_none().child(term.labels[LABEL]))
      .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(spaceOf(term)))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(STATUS[status] ?? status));
  }

  renderCompact(t) {
    const list = devTerminals();
    const folded = Boolean(shared(FOLDED));
    const head = h_flex().id("head").h(ROW).flex_none().px(8).gap(6).items_center().rounded(7)
      .text_size(11.5).text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { setShared(FOLDED, !folded); this.fit(); cx.notify(); })
      .child(div().w(10).flex_none().child(folded ? "▸" : "▾"))
      .child(div().flex_1().child("Dev team"))
      .when(folded, (el) => el.child(div().flex_none().child(summary(list))));
    return v_flex().id("root").size_full().min_h(0).bg(t.chrome).text_size(13).text_color(t.foreground)
      .child(v_flex().flex_1().min_h(0).px(8).overflow_y_scrollbar()
        .child(head)
        .when(!folded && list.length === 0, (el) => el.child(div().px(8).text_size(12).text_color(t.dim).child("No dev-role terminals")))
        .when(!folded, (el) => el.children(list.map((term) => this.compactRow(term, t)))));
  }

  row(term, t) {
    const status = term.status ?? "unknown";
    const addr = term.address;
    const actions = hasPane(addr)
      ? [button(`go-${addr}`, "Go", t, () => run("pane.focus", { terminal: addr })),
         button(`park-${addr}`, "Park", t, () => run("terminal.park", { terminal: addr }))]
      : [button(`keep-${addr}`, "Open tab", t, () => run("terminal.keep", { terminal: addr, place: "tab" }))];
    return h_flex().id(`row-${addr}`).gap(10).px(10).py(6).items_center().rounded(4)
      .hover((s) => s.bg(t.raised))
      .on_mouse_down("right", () => openMenu(addr))
      .child(div().w(8).h(8).rounded(4).bg(statusColor(t, status)))
      .child(div().w(80).font_semibold().truncate().child(term.labels[LABEL]))
      .child(div().w(44).text_color(t.muted).child(addr))
      .child(div().w(120).truncate().text_color(t.muted).child(spaceOf(term)))
      .child(div().flex_1().truncate().text_color(t.dim).child(`${term.name ?? ""} · ${STATUS[status] ?? status}`))
      .child(h_flex().gap(6).children(actions));
  }

  // The right-click popup for one terminal.
  renderMenu(t, menu) {
    const overlay = props()?.overlay;
    const close = () => { if (overlay != null) closeOverlay(overlay); };
    const term = terminals().find((x) => x.address === menu.address && x.state === "live");
    const item = (id, label, act) => div().id(id).px(10).py(5).rounded(5).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { act(); close(); cx.notify(); })
      .child(label);
    if (!term) return v_flex().id("root").p(6).text_size(13).text_color(t.dim).child("Terminal has ended");
    const shown = hasPane(term.address);
    return v_flex().id("root").p(4).gap(2).text_size(13).text_color(t.foreground)
      .child(div().px(10).py(4).text_size(11.5).text_color(t.dim).truncate()
        .child(`${term.labels[LABEL]} · ${spaceOf(term)} · ${term.address}`))
      .child(item("m-go", shown ? "Go" : "Open tab", () => showTerminal(term.address)))
      .when(shown, (el) => el.child(item("m-park", "Park", () => run("terminal.park", { terminal: term.address }))));
  }

  render(cx) {
    const t = theme();
    const p = props() ?? {};
    if (p.menu) return this.renderMenu(t, p.menu);
    if (p.compact) return this.renderCompact(t);
    const overlay = p.overlay;
    const list = devTerminals();
    return v_flex().id("root").size_full().bg(t.surface).p(12).gap(4).text_size(13).text_color(t.foreground)
      .child(h_flex().justify_between().items_center()
        .child(div().font_semibold().child("Dev team"))
        .when(overlay != null, (el) => el.child(button("close", "Close", t, () => closeOverlay(overlay)))))
      .when(list.length === 0, (el) => el.child(div().px(10).text_color(t.dim).child("No dev-role terminals. Start an agent with herdr-dev <role> <program>.")))
      .children(list.map((term) => this.row(term, t)))
      .child(div().pt(6).text_size(12).text_color(t.dim).child("Right-click a row for more · Esc closes"));
  }
}
