// Adds one item with a submenu of choices. Menus without submenus get one entry per choice instead.
export function addChoices(menu, title, icon, choices, flatTitle = choice => title + ': ' + choice.title) {
  const fill = (item, choice, text) => {
    item.setTitle(text).onClick(choice.run);
    if (choice.checked) item.setChecked?.(true);
  };
  let submenu = null;
  menu.addItem(item => {
    item.setTitle(title).setIcon(icon).setSection('action');
    submenu = typeof item.setSubmenu === 'function' ? item.setSubmenu() : null;
    if (submenu) for (const choice of choices) submenu.addItem(sub => fill(sub, choice, choice.title));
    else fill(item, choices[0], flatTitle(choices[0]));
  });
  if (!submenu) for (const choice of choices.slice(1)) {
    menu.addItem(item => { item.setIcon(icon).setSection('action'); fill(item, choice, flatTitle(choice)); });
  }
}
