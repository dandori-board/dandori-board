import { run } from '../../src/cli.js';
import { expect, test } from '../fixtures.js';

const read = (data, key) => JSON.parse(run(['show', key, '--json', '--data', data]));

test('dragging a card saves it, and undo brings it back', async ({ board, data }) => {
  await board.drag('WEB-3', 'In review');
  await expect(board.cardIn('In review', 'WEB-3')).toBeVisible();
  expect(read(data, 'WEB-3').status).toBe('review');
  await board.toast.getByRole('button', { name: 'Undo' }).click();
  await expect(board.cardIn('To do', 'WEB-3')).toBeVisible();
});

test('finishing a card asks for the version and frees its dependents', async ({ board, data }) => {
  await expect(board.card('WEB-3')).toContainText('Depends on WEB-2');
  await board.card('WEB-2').focus();
  await board.page.keyboard.press('5');
  await board.toast.getByLabel('Version').fill('1.2.0');
  await board.page.keyboard.press('Enter');
  await expect(board.cardIn('Done', 'WEB-2')).toContainText('1.2.0');
  await expect(board.card('WEB-3')).not.toContainText('Depends on');
  expect(read(data, 'WEB-2').version).toBe('1.2.0');
});

test('quick add creates a card from one line', async ({ board, data }) => {
  await board.quickAdd('web: Add dark mode !high #feature @claude ~launch');
  await expect(board.cardIn('Backlog', 'WEB-4')).toContainText('Add dark mode');
  expect(read(data, 'WEB-4')).toMatchObject({ priority: 'high', type: 'feature', owner: 'Claude', epic: 'launch' });
});

test('the panel edits fields and adds notes', async ({ board, data }) => {
  await board.open('WEB-3');
  await board.edit('Title', 'Publish the new site');
  await expect(board.card('WEB-3')).toContainText('Publish the new site');
  await board.panel.getByLabel('Owner', { exact: true }).last().selectOption('Claude');
  await board.edit('Add a note…', 'Domain is ready');
  await expect(board.panel.getByRole('listitem').first()).toContainText('Domain is ready');
  expect(read(data, 'WEB-3')).toMatchObject({ title: 'Publish the new site', owner: 'Claude' });
});

test('impediments show the reason and the filter finds them', async ({ board }) => {
  await board.card('WEB-2').focus();
  await board.page.keyboard.press('i');
  await board.page.getByRole('dialog').getByRole('textbox').fill('waiting for the photos');
  await board.page.keyboard.press('Enter');
  await expect(board.card('WEB-2')).toContainText('Impeded: waiting for the photos');
  await board.quickAdd('web: Free card');
  await board.page.keyboard.press('Escape');
  await board.page.getByRole('button', { name: 'Stopped' }).click();
  await expect(board.card('WEB-2')).toBeVisible();
  await expect(board.card('WEB-4')).toBeHidden();
});

test('changes made in the terminal show up by themselves', async ({ board, data }) => {
  await expect(board.card('WEB-2')).toBeVisible();
  run(['add', 'web', 'From the terminal', '--data', data, '--no-sync']);
  await expect(board.card('WEB-4')).toContainText('From the terminal', { timeout: 10000 });
});

test('the palette opens a finished card', async ({ board }) => {
  await board.page.keyboard.press('Control+k');
  await board.page.keyboard.type('domain');
  await board.page.keyboard.press('Enter');
  await expect(board.panel.getByLabel('Title')).toHaveValue('Pick a domain name');
});

test('text from cards is never treated as HTML', async ({ board }) => {
  await board.quickAdd('web: <img src=x onerror=alert(1)>');
  await expect(board.card('WEB-4')).toContainText('<img src=x onerror=alert(1)>');
});
