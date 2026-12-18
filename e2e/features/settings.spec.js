import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '../fixtures.js';

const settings = (data) => JSON.parse(readFileSync(join(data, 'board.json'), 'utf8'));

test('a new column goes before the finished one and can be removed while empty', async ({ board, data }) => {
  await board.goTo('Settings');
  await board.section('Columns').getByRole('button', { name: 'New column' }).click();
  await board.page.getByRole('dialog').getByLabel('Name').fill('Testing');
  await board.page.keyboard.press('Enter');
  await expect.poll(() => settings(data).columns.map((column) => column.id).slice(-2)).toEqual(['testing', 'done']);
  await board.section('Columns').getByRole('button', { name: 'Remove Testing' }).click();
  await expect.poll(() => settings(data).columns.map((column) => column.id)).not.toContain('testing');
});

test('a column in use cannot be removed', async ({ board, data }) => {
  await board.goTo('Settings');
  await board.section('Columns').getByRole('button', { name: 'Remove To do' }).click();
  await expect(board.toast).toContainText('still used by WEB-3');
  expect(settings(data).columns.map((column) => column.id)).toContain('todo');
});

test('renaming an owner keeps the cards assigned', async ({ board }) => {
  await board.quickAdd('web: Mine @claude');
  await board.page.keyboard.press('Escape');
  await board.goTo('Settings');
  const name = board.section('Owners').getByLabel('Name').last();
  await name.fill('Robot');
  await name.press('Enter');
  await board.goTo('Board');
  await board.open('WEB-4');
  await expect(board.panel.getByLabel('Owner', { exact: true }).last()).toHaveValue('Robot');
});

test('a project gets a new picture', async ({ board, data }) => {
  await board.goTo('Settings');
  const [project] = settings(data).projects;
  await board.section('Projects').getByLabel(`Change the image of ${project.name}`).setInputFiles('assets/board.png');
  await expect(board.section('Projects').locator('img.logo')).toHaveJSProperty('naturalWidth', 128);
  expect(existsSync(join(data, 'assets', settings(data).projects[0].logo))).toBe(true);
});

test('an archived project leaves the board and comes back', async ({ board, data }) => {
  const { name } = settings(data).projects[0];
  await board.goTo('Settings');
  await board.section('Projects').getByRole('button', { name: `Archive ${name}` }).click();
  await board.goTo('Board');
  await expect(board.card('WEB-3')).toBeHidden();
  await board.goTo('Settings');
  await board.section('Projects').getByRole('button', { name: `Restore ${name}` }).click();
  await board.goTo('Board');
  await expect(board.card('WEB-3')).toBeVisible();
});
