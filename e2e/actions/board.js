export function boardActions(page) {
  const column = (name) => page.getByRole('region', { name, exact: true });
  const card = (key) => page.locator(`.card[data-key="${key}"]`);
  const panel = page.locator('#panel');
  return {
    page,
    column,
    card,
    panel,
    toast: page.getByRole('status'),
    cardIn: (name, key) => column(name).locator(`[data-key="${key}"]`),
    keysIn: (name) => column(name).locator('.card').evaluateAll((cards) => cards.map((item) => item.dataset.key)),
    dragAbove: (key, other) => card(key).dragTo(card(other), { targetPosition: { x: 20, y: 5 } }),
    menu: async (key, item) => {
      await card(key).getByRole('button', { name: `Options for ${key}` }).tap();
      await page.getByRole('menuitem', { name: item, exact: true }).tap();
    },
    section: (name) => page.getByRole('region', { name, exact: true }),
    goTo: async (name) => page.locator('#sidebar').getByRole('button', { name, exact: true }).click(),
    drag: (key, name) => card(key).dragTo(column(name)),
    open: async (key) => {
      await card(key).click();
      await panel.waitFor();
    },
    quickAdd: async (text) => {
      await page.keyboard.press('c');
      await page.getByLabel('New card').fill(text);
      await page.keyboard.press('Enter');
    },
    edit: async (label, value) => {
      await panel.getByLabel(label, { exact: true }).fill(value);
      await page.keyboard.press('Enter');
    },
  };
}
