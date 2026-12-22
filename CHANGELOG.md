# Changelog

## Unreleased

- The settings are on eight pages by topic, such as Dates, Colors and Columns, instead of one long page.
- The Date colors setting is now named Date property.
- Obsidian hotkeys, such as Ctrl+L to toggle a checkbox or Ctrl+B for bold, work in the card popup.
- The checklist count on a card title is 12 px, like the other small card texts, and is in line with the first line of the title.
- Tag filter chips have the same text and background colors as the tags on the cards.
- Property menu: set a property such as priority from the card menu, with your own choices, such as `priority: low | medium | high`, and the values already on the board.
- Hide filtered cards: the tag filter can hide the other cards instead of dimming them.
- Card limits are saved in the board's `.base` file and stay when the view is renamed; older limits move there with the next limit change.
- The default date backgrounds are a tint of the date color, so they fit light and dark themes.
- Checklist progress counts only `[x]` as done, and leaves out cancelled `[-]` tasks.
- Column dates, date colors and Hide when empty find a property whatever the case of its name.
- The idle time of a stale card no longer covers the end of its last line.
- Date colors and idle times are updated when the day changes.
- A deleted Base file no longer leaves its collapsed columns and card limits in the plugin's data.

## 0.1.0

- First release of Bases Board Plus, based on Bases Kanban Toolbox 1.0.2.
- Compact cards: long titles wrap, each card is as tall as the properties it shows, and listed properties hide when they are empty.
- Card padding and Line spacing sliders set the space inside cards, from 0 to 16 px.
- A setting hides the property labels on cards, and cards get shorter.
- Date colors: a date property on cards is red for today and past dates, orange for the next 4 days, and shows the delay such as in 3 days, with a text and an optional background color picker for late and near dates.
- Tag colors: give a tag, or every tag under a prefix such as who/, its own color on cards, with one row and a color picker per tag.
- Card colors: a property value, such as a high priority, colors the whole card, with one row and a color picker per value.
- Checklist progress: the card title shows how many tasks of the note are done, such as 2/5.
- Card click: open a card, with a click or Enter, in a popup over the board, a pane on the right, a new tab or the board's tab.
- Card popup with the note's properties and live editor; on mobile it opens without the keyboard, and with Vim key bindings Esc first returns to normal mode.
- Move to column in the card menu.
- Column dates: a card moved to a column gets today's date in a property, and loses it when it leaves.
- Faded columns: the cards of listed columns are faded, with the title struck through, the due date hidden and ✅ before the column date.
- Card limits: set a card limit on a column from its menu; the header shows the count against the limit, in a warning color when over it.
- Fitted and collapsible columns.
- Manual card order saved in a number property, with automatic sorting and an Undo last card reorder command.
- Scroll positions are restored when you go back to a board.
- Date menu: set the date property of a card to today, tomorrow, next Monday, in 1 week or a date from a calendar, or clear it, from the card menu.
- Tag filter: click the tag chips above a board to dim the cards without those tags.
- Stale cards: a card whose note has not changed for 14 days shows its idle time, such as 16 d idle.
- Board settings: a board can have its own date property, days ahead, column dates, faded columns, card color property and hide when empty, saved in its .base file.
- A settings tab for every feature, applied to open boards right away and found by settings search.
- Support for Obsidian 1.14.0 and newer, on desktop and mobile.
