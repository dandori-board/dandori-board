import { run } from '../../src/cli.js';
import { expect, test } from '../fixtures.js';

test('an epic shows its steps, can be renamed and receives new cards', async ({ board, data }) => {
  for (const key of ['WEB-1', 'WEB-2', 'WEB-3']) run(['set', key, 'epic=first launch', '--data', data, '--no-sync']);
  await board.page.reload();
  await board.goTo('Epics');
  const epic = board.section('first launch');
  await expect(epic).toContainText('1 of 3 finished');
  await expect(epic.locator('.step').last()).toContainText('WEB-3');
  await epic.getByRole('button', { name: 'Rename' }).click();
  await board.page.getByRole('dialog').getByLabel('Epic name').fill('Launch');
  await board.page.keyboard.press('Enter');
  await board.section('Launch').getByRole('button', { name: 'New card' }).click();
  await board.page.getByRole('textbox', { name: 'New card' }).fill('Announce it');
  await board.page.keyboard.press('Enter');
  await expect(board.card('WEB-4')).toContainText('Launch');
  expect(JSON.parse(run(['list', '--epic', 'Launch', '--json', '--data', data]))).toHaveLength(3);
});

test('a board without epics explains what they are', async ({ board, data }) => {
  for (const { key } of JSON.parse(run(['list', '--json', '--data', data]))) run(['set', key, 'epic=', '--data', data, '--no-sync']);
  run(['set', 'WEB-1', 'epic=', '--data', data, '--no-sync']);
  await board.page.reload();
  await board.goTo('Epics');
  await expect(board.page.getByText('No epics yet')).toBeVisible();
});
