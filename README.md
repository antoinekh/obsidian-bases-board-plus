# Bases Board Plus

Improve native Bases Kanban boards: compact cards, manual card order, date, tag and card colors, a tag filter, column dates, card limits, checklist progress, stale cards, per-board settings and more.

It extends Obsidian's built-in Bases Kanban layout and does not add a separate view.

> [!IMPORTANT]
> This plugin is built with AI, and it works: it has all the features I need on my own boards. It is a fork of Bases Kanban Toolbox, and I do not plan to list it in Obsidian's Community plugins. Install it with BRAT or by hand (see Installation).

![A Bases Kanban board with tag filter chips, date colors, tag and card colors, checklist progress, a card limit, stale cards, a collapsed backlog column and a faded done column](img/board.png)

> [!NOTE]
> The screenshots show every option turned on, so you can see them all. You do not have to do the same: turn on only the options you need.

## Features

Every feature is set in the plugin settings, and changes apply to open boards right away. A board can change some of them for itself under **Board settings**.

### Compact cards

Each card is only as tall as the properties it actually shows, with the normal gap between cards. Long titles wrap onto as many lines as they need instead of being cut off, and the card grows to fit. Title heights are measured with the board's own font and column width. Scrolling, embedded Bases and drop markers follow the compact rows. Covers and other properties keep their space.

You can list properties under **Hide when empty**, for example `Reference, Due`. Case is ignored. On a card where one of them has no value, it is hidden and the card gets shorter.

### Card spacing

Move the **Card padding** slider for the space above and below the lines of a card, and the **Line spacing** slider for the space between them, from 0 to 16 px. Obsidian uses 8 px for both. Boards change while you move a slider, and card heights follow, with or without compact cards.

### Hide property labels

Turn on **Hide property labels** to show only the values on a card, without the property name above each one. Every property row gets shorter, with or without compact cards. Off by default.

### Date colors

Enter a date property under **Date property**, for example `due`. On every card that shows it, a date of today or earlier is red, and a date in the next 4 days is orange; change the number under **Days ahead**, and the two colors with the **Late date color** and **Near date color** pickers. Turn on **Date backgrounds** to show these dates on a colored pill, and choose its colors with **Late date background** and **Near date background**; the default is a light tint of the date color, in light and dark themes. The delay follows the date, such as `today`, `tomorrow`, `in 3 days` or `2 days ago`. The property can be a note property, a formula that gives a date, or a file date. Cards in faded columns are finished, so their date is hidden. This needs compact cards; without them, the date shows with no color and no delay.

### Date menu

With a property under **Date property**, right-click a card, or on mobile press and hold it, and choose **Set due** (the name of your property) to set it to **Today**, **Tomorrow**, **Next Monday** or **In 1 week**, without opening the note. **Pick a date…** opens a calendar on the current date, or on today when the note has none. **Clear** removes the date when the note has one. The date is written as `YYYY-MM-DD` in the note's properties. Formulas and file dates cannot be set, so they get no menu. Turn off **Date menu** to remove the item.

![The card menu with Set due open: Today, Tomorrow, Next Monday, In 1 week and Clear](img/date-menu.png)

### Property menu

List properties under **Property menu**, each with the choices to offer, for example `priority: low | medium | high, tags`, then right-click a card, or on mobile press and hold it, and choose **Set priority** to give it a value. Your choices come first, in your order, and then the other values that the board's cards already have. The choices are optional. The current value has a check mark, and **Clear** removes the property. For the **Card color property**, the values under **Card colors** are offered too. When a property holds lists, a click adds the value to the list or takes it out. The property that groups the board gets no item: use **Move to column**. Formulas and file properties cannot be set.

### Tag colors

**Tag colors** has one row per tag, with a color picker. Click **+** to add a tag, such as `urgent` or `who/`, and the delete button of a row to remove it. A tag on a card gets its color as text, with a light background. A tag that ends with `/` colors every tag under it, such as `#who/ana`. An exact tag wins over a prefix, and a longer prefix over a shorter one. Case is ignored.

### Tag filter

A row of chips between the Bases toolbar and the board shows every tag on the board's cards, the most used first, in their tag colors. Click a chip to dim the cards that do not have that tag; click more chips to keep the cards with any of them bright, and **Clear** to show every card again. Turn on **Hide filtered cards** to hide the other cards instead; this needs compact cards, and the count in a column header still counts every card. Nothing is written to the `.base` file or the notes. The choice lasts while the pane is open. The row shows only above Kanban views. Turn off **Tag filter** to remove it.

![The urgent chip is selected: only the card with the urgent tag stays bright](img/tag-filter.png)

### Card colors

Enter a property under **Card color property**, for example `priority`. **Card colors** has one row per value, such as `high`, with a color picker; click **+** to add a value. A card whose value has a color gets a light tint of it. The card does not have to show the property. For a list property, the first value with a color wins. Case is ignored.

### Checklist progress

Turn on **Checklist progress** to show how many tasks of a card's note are done, such as `2/5`, at the end of the title. Only `[x]` is done: a task with another mark, such as `[/]`, is open, and a cancelled `[-]` task is not counted. The count turns green when every task is done. A note without tasks shows no count. The count comes from Obsidian's metadata cache, so no file is read. A title with a count keeps a little space at its end for it, so the count never covers the title; other titles keep their full width. Off by default.

### Stale cards

Turn on **Stale cards** to mark a card whose note has not changed for 14 days or more, such as `16 d idle` at the bottom right of the card; change the number under **Idle days**. The age comes from the note's modification time, so any change to the note counts, including a move to another column or a new card order. Cards in faded columns are finished and get no mark. Off by default.

### Card click

**Card click** chooses where a click or tap on a card, or Enter on a focused card, opens its note:

- **Popup over the board**, the default, described below.
- **Pane on the right**: the note opens in the pane to the right of the board, and the board stays visible. A pane that is already there is used again, unless it is pinned. Otherwise the board's pane is split. On phones the note opens in a new tab.
- **New tab**: the note opens in a new tab.
- **Obsidian default**: the note replaces the board in its tab.

Links inside a card and Cmd/Ctrl/Shift/Alt-clicks keep Obsidian's behaviour with every choice.

### Card popup

With **Popup over the board**, clicking or tapping a card opens its note in a popup over the board instead of replacing the board in its tab. The popup shows the note's title, its editable properties and the live editor. Your edits save as usual, and any pending change is written when the popup closes. On mobile the note opens without the keyboard; tap its text to edit. **Open note** opens it in the board's tab like the native click, and Back returns you to the board. Following a link to a note also closes the popup; web links leave it open. With Vim key bindings on, Esc first returns the editor to normal mode; press it again to close the popup.

![A note open in a popup over the board, with its properties and text](img/card-popup.png)

### Move to column

Right-click a card, or on mobile press and hold it and release without moving, and choose **Move to column** to send it to any other column, collapsed ones included. The move goes through Obsidian's own Kanban move, so it updates the grouping property (or moves the file when the board groups by folder) exactly like dragging the card across. Read-only boards and cards that can't be moved get no item.

### Column dates

List columns and date properties under **Column dates**, for example `done: done`. A card that you drag or move to the `done` column gets today's date in its `done` property, unless it already has one. A card that leaves the column loses the date. The date is written with the move, in the same change. Obsidian's Undo of the move puts the card back but keeps the date. A status that you edit by hand in the note gets no date. Boards grouped by folder get no date.

### Faded columns

List columns under **Faded columns**, for example `done`. Their cards are faded, and the title is struck through, so finished work is easy to tell apart. When **Column dates** writes a date for the column, for example `done: done`, that date shows ✅ before it on the column's cards.

### Card limits

Turn on **Card limits**, then right-click a column header and choose **Set card limit** to limit the work in progress, for example 6 cards in `ongoing`. The header shows the count against the limit, such as `7/6`, in a warning color when the column has more cards than its limit. A limit never blocks a move. Leave the prompt empty to remove the limit. Limits are saved under the view in the board's `.base` file, as `cardLimits` next to the board settings. Limits set with version 0.1.0 are in the plugin's data; they still apply, and move to the `.base` file when you change a limit of that board.

![The column menu with Set card limit, and the card limit prompt for the waiting column](img/card-limit.png)

### Fitted columns

Each column ends just below its last card instead of filling the whole board height, and scrolls once it reaches the bottom. While you drag a card, every column fills the board again, so a short or empty column is still an easy drop target.

### Collapsible columns

Each column header gets a chevron. Click it to collapse the column into a narrow strip showing its name and card count, and click the strip to expand it again. Collapsed state is saved per Base file and view in the plugin's data, not in the `.base` file, and follows Base renames and deletions. You can still drop cards onto a collapsed column.

### Manual card order

Drag a card up or down within a column, and the column's order is saved in a number property on each note, `Position` by default. The column is numbered 1..N in the order you made. Notes without the property get one on the next drop, and the **Undo last card reorder** command restores the previous values if the cards haven't been edited since.

The first time you reorder a card on a board that isn't sorted by the order property, the plugin numbers the column and then sorts the board by that property, ascending. This changes the sort saved in the board's `.base` file. Other columns follow their existing values until you reorder them. Undo restores the values, not the sort. Turn off **Sort boards automatically** if you'd rather set the sort yourself: then ordering only works on boards whose first sort is the order property, ascending.

Ordering isn't available on a board with a search or a result limit, or in a column with more than 500 cards: drops there keep Obsidian's behaviour. When a card's order value isn't a number or its grouping value is a list, a drop leaves the order unchanged and a notice says why. Moves between columns keep Obsidian's behaviour.

### Scroll position

Open a card in the board's tab and go Back, and you return to the same horizontal position and to each column's vertical position. Switching away from the board's tab and back keeps them too. Nothing is written to disk.

### Board settings

Right-click a column header and choose **Board settings** to give one board its own **Date property**, **Days ahead**, **Column dates**, **Faded columns**, **Card color property**, **Hide when empty** and **Property menu**. An empty field uses the global setting, shown in grey. The values are saved under the view in the board's `.base` file, so they follow renames, copies and sync, and you can also edit them there:

```yaml
views:
  - type: kanban
    name: Board
    boardPlus:
      dateProperty: deadline
      fadedColumns:
        - done
```

The other settings, such as colors and card spacing, are the same on every board.

![The Board settings dialog: the card color property is priority, the other fields show the global values in grey](img/board-settings.png)

## Settings

| Page | Setting | Default |
|---|---|---|
| Card layout | Compact cards | On |
| Card layout | Hide when empty | Empty |
| Card layout | Hide property labels | Off |
| Card layout | Card padding | 8 px |
| Card layout | Line spacing | 8 px |
| Dates | Date property | Empty |
| Dates | Days ahead | 4 |
| Dates | Date menu | On |
| Dates | Late date color | Red, #e93147 |
| Dates | Near date color | Orange, #ec7500 |
| Dates | Date backgrounds | Off |
| Dates | Late date background | Tint of the late date color |
| Dates | Near date background | Tint of the near date color |
| Colors | Tag colors: one row per tag | None |
| Colors | Card color property | Empty |
| Colors | Card colors: one row per value | None |
| Card details | Checklist progress | Off |
| Card details | Stale cards | Off |
| Card details | Idle days | 14 |
| Card actions | Card click | Popup over the board |
| Card actions | Move to column | On |
| Card actions | Property menu | Empty |
| Columns | Fit columns to cards | On |
| Columns | Collapsible columns | On |
| Columns | Column dates | Empty |
| Columns | Faded columns | Empty |
| Columns | Card limits | Off |
| Card order | Manual card order | On |
| Card order | Order property | `Position` |
| Card order | Sort boards automatically | On |
| Board | Tag filter | On |
| Board | Hide filtered cards | Off |
| Board | Restore scroll position | On |

The settings tab has one page per topic. These are the global settings; a board can change some of them under **Board settings**. The settings show up in Obsidian's settings search. Changing compact cards, fit columns to cards, collapsible columns or restore scroll position resets the remembered scroll positions on open boards.

<img src="img/settings.png" alt="The Cards settings: hide when empty, hide property labels, card spacing sliders, date colors, date menu and the date color pickers" width="434">

## Requirements

Obsidian 1.14.0 or newer, on desktop and mobile. The plugin hooks into Kanban internals and checks them first. If a future Obsidian release changes those internals, the affected feature falls back to native behaviour.

## Installation

With [BRAT](https://github.com/TfTHacker/obsidian42-brat): add `antoinekh/obsidian-bases-board-plus` as a beta plugin.

Manually: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/antoinekh/obsidian-bases-board-plus/releases/latest) into `<vault>/.obsidian/plugins/bases-board-plus/`, then enable the plugin under Community plugins.

## Privacy

No network requests and no background note scans. Notes and files are written only by actions you take. Reordering writes the order property, and with automatic sorting also the board's sort in its `.base` file. Move to column uses Obsidian's own move, which changes the grouping property or moves the file. Column dates add or remove a date property in the same write as a move. The date menu and the property menu write the chosen property of the card's note. Board settings and card limits are written to the board's `.base` file. Edits in the card popup save to the note like any editor.

## Development

```bash
npm install
npm run dev        # watch build to main.js
npm run check      # lint, tests, build
OBSIDIAN_VAULT=/path/to/vault npm run install:vault
```

To release, run `npm version <x.y.z>`, then push the tag. The release workflow attaches `main.js`, `manifest.json` and `styles.css`.

## Credits

Bases Board Plus starts from [Bases Kanban Toolbox](https://github.com/prof18/bases-kanban-toolbox) 1.0.2 by Marco Gomiero, MIT: compact cards, fitted and collapsible columns, manual card order, the card popup, Move to column and scroll restore come from it.

The guarded drag adapter and rollback approach are adapted from [Bases Kanban Companion](https://github.com/jeonnewjin/bases-kanban-companion), copyright 2026 wjsyuwls, MIT.

## License

MIT, see [LICENSE](LICENSE).
