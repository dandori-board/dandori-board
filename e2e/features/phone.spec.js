import { run } from '../../src/cli.js';
import { expect, test } from '../fixtures.js';

const card = (data, key) => JSON.parse(run(['list', '--json', '--data', data])).find((item) => item.key === key);

test('a card can be edited from the phone, and the back button closes it', async ({ phone, data }) => {
  await phone.open('WEB-3');
  await phone.panel.getByLabel('Status', { exact: true }).last().selectOption({ label: 'In progress' });
  await expect.poll(() => card(data, 'WEB-3').status).toBe('doing');
  await phone.page.goBack();
  await expect(phone.panel).toBeHidden();
  await expect(phone.cardIn('In progress', 'WEB-3')).toBeVisible();
});

test('the card menu moves and reorders by touch', async ({ phone, data }) => {
  await phone.menu('WEB-3', 'In progress');
  await expect.poll(() => card(data, 'WEB-3').status).toBe('doing');
  await phone.menu('WEB-3', 'Move to the top');
  await expect.poll(() => phone.keysIn('In progress')).toEqual(['WEB-3', 'WEB-2']);
});

test('a card is created by touch', async ({ phone, data }) => {
  await phone.page.locator('header').getByRole('button', { name: 'New card' }).tap();
  await phone.page.getByRole('textbox', { name: 'New card' }).fill('web: From the phone');
  await phone.page.getByRole('button', { name: 'Create', exact: true }).tap();
  await expect.poll(() => card(data, 'WEB-4')?.title).toBe('From the phone');
});

test('the side menu opens and nothing is wider than the screen', async ({ phone }) => {
  for (const view of ['Epics', 'Finished', 'Settings', 'Board']) {
    await phone.page.getByRole('button', { name: 'Menu', exact: true }).tap();
    await phone.page.locator('#sidebar').getByRole('button', { name: view, exact: true }).tap();
    await expect(phone.page.locator('#sidebar')).toBeHidden();
    const extra = await phone.page.evaluate(() => {
      const box = document.getElementById('content');
      return Math.max(document.documentElement.scrollWidth - innerWidth, box.scrollWidth - box.clientWidth);
    });
    expect(extra, view).toBe(0);
  }
});

test('tapping outside a menu only closes it', async ({ phone }) => {
  await phone.card('WEB-3').getByRole('button', { name: 'Options for WEB-3' }).tap();
  await phone.page.touchscreen.tap(30, 30);
  await expect(phone.page.getByRole('menu')).toBeHidden();
  await expect(phone.page.locator('#sidebar')).toBeHidden();
});
