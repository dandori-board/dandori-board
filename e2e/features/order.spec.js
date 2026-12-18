import { run } from '../../src/cli.js';
import { expect, test } from '../fixtures.js';

const add = (data, title, priority) => run(['add', 'web', title, '--status', 'todo', '--priority', priority, '--data', data, '--no-sync']);

test('dragging inside a column keeps the chosen order', async ({ board, data }) => {
  add(data, 'High', 'high');
  add(data, 'Low', 'low');
  await expect(board.card('WEB-5')).toBeVisible({ timeout: 10000 });
  expect(await board.keysIn('To do')).toEqual(['WEB-4', 'WEB-3', 'WEB-5']);
  await board.dragAbove('WEB-5', 'WEB-4');
  await expect.poll(() => board.keysIn('To do')).toEqual(['WEB-5', 'WEB-4', 'WEB-3']);
  await board.page.reload();
  await expect(board.card('WEB-5')).toBeVisible();
  expect(await board.keysIn('To do')).toEqual(['WEB-5', 'WEB-4', 'WEB-3']);
  expect(run(['list', '--status', 'todo', '--data', data]).split('\n').map((line) => line.split(' ')[0])).toEqual(['WEB-5', 'WEB-4', 'WEB-3']);
});

test('a card dropped in another column lands where it was released', async ({ board, data }) => {
  add(data, 'High', 'high');
  await expect(board.card('WEB-4')).toBeVisible({ timeout: 10000 });
  await board.dragAbove('WEB-2', 'WEB-3');
  await expect.poll(() => board.keysIn('To do')).toEqual(['WEB-4', 'WEB-2', 'WEB-3']);
});

test('the keyboard changes the order', async ({ board, data }) => {
  add(data, 'High', 'high');
  await board.card('WEB-4').focus({ timeout: 10000 });
  await board.page.keyboard.press('Shift+ArrowDown');
  await expect.poll(() => board.keysIn('To do')).toEqual(['WEB-3', 'WEB-4']);
});

test('deleting asks first, and undo restores the card and its dependents', async ({ board, data }) => {
  await board.open('WEB-2');
  await board.panel.getByRole('button', { name: 'Delete card' }).click();
  await board.page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(board.card('WEB-2')).toBeVisible();
  await board.panel.getByRole('button', { name: 'Delete card' }).click();
  await board.page.getByRole('dialog').getByRole('button', { name: 'Delete card' }).click();
  await expect(board.card('WEB-2')).toBeHidden();
  await expect(board.panel).toBeHidden();
  await expect(board.card('WEB-3')).not.toContainText('Depends on');
  await board.toast.getByRole('button', { name: 'Undo' }).click();
  await expect(board.card('WEB-3')).toContainText('Depends on WEB-2');
  expect(run(['check', '--data', data])).toBe('No problems found');
});
